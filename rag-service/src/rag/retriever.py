from __future__ import annotations

import hashlib
import json
import math
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

import numpy as np
import requests


@dataclass(frozen=True)
class RetrievedChunk:
    """A single document chunk returned by the RAG retriever."""

    source: str
    chunk_index: int
    text: str
    score: float
    page: int | None = None


def _extract_docx_text(path: Path) -> str:
    """Extract paragraph text cleanly from a .docx file using stdlib zipfile + XML."""
    paragraphs: list[str] = []
    with zipfile.ZipFile(path, "r") as zf:
        if "word/document.xml" not in zf.namelist():
            return ""
        xml_bytes = zf.read("word/document.xml")
    root = ET.fromstring(xml_bytes)
    ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
    for para in root.iter(f"{ns}p"):
        texts = [node.text for node in para.iter(f"{ns}t") if node.text]
        line = "".join(texts).strip()
        if line:
            paragraphs.append(line)
    return "\n\n".join(paragraphs)


def _extract_page_number(chunk_text: str) -> int | None:
    match = re.search(r"\[Page\s+(\d+)\]", chunk_text, re.IGNORECASE)
    if not match:
        match = re.search(r"\bPage\s+(\d+)\b", chunk_text)
    if match:
        try:
            return int(match.group(1))
        except ValueError:
            return None
    return None


def _chunk_text(text: str, max_chars: int = 1000, overlap: int = 150) -> list[str]:
    """Split text into paragraph-aware chunks bounded by max_chars."""
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []

    for para in paragraphs:
        if len(para) <= max_chars:
            chunks.append(para)
            continue

        lines = [ln.rstrip() for ln in para.splitlines() if ln.strip()]
        current: list[str] = []
        current_len = 0

        for line in lines:
            line_len = len(line) + 1
            if current and current_len + line_len > max_chars:
                chunk_str = "\n".join(current).strip()
                if chunk_str:
                    chunks.append(chunk_str)

                # Keep trailing lines for overlap
                overlap_lines: list[str] = []
                overlap_len = 0
                for prev in reversed(current):
                    if overlap_len + len(prev) + 1 > overlap:
                        break
                    overlap_lines.insert(0, prev)
                    overlap_len += len(prev) + 1
                current = overlap_lines
                current_len = overlap_len

            current.append(line)
            current_len += line_len

        if current:
            chunk_str = "\n".join(current).strip()
            if chunk_str:
                chunks.append(chunk_str)

    return chunks


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-zA-Z0-9_]+", text.lower())


_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "how",
    "in", "into", "is", "it", "of", "on", "or", "that", "the", "this", "to",
    "unit", "using", "what", "when", "where", "which", "why", "with",
}


class RagRetriever:
    """Reusable RAG retriever matching rag.py (Ollama nomic-embed-text) with TF-IDF fallback."""

    def __init__(
        self,
        docs_dir: str | Path = "docs",
        ollama_url: str | None = None,
        embed_model: str | None = None,
    ) -> None:
        self.docs_dir = Path(docs_dir)
        self.ollama_url = (ollama_url or os.getenv("OLLAMA_URL") or "http://127.0.0.1:11434").rstrip("/")
        self.embed_model = embed_model or os.getenv("OLLAMA_EMBED_MODEL") or "nomic-embed-text"

        self.chunks: list[dict] = []
        self.chunk_vectors: np.ndarray | None = None
        self.backend_mode: str = "uninitialized"
        self._vocab: dict[str, int] = {}
        self._idf: np.ndarray | None = None
        self._tfidf_matrix: np.ndarray | None = None

    def _embed_ollama(self, texts: Sequence[str], batch_size: int = 32) -> np.ndarray:
        req_kwargs: dict = {}
        if "127.0.0.1" in self.ollama_url or "localhost" in self.ollama_url:
            req_kwargs["proxies"] = {"http": None, "https": None}

        # Fast pre-check so environments without Ollama fall back to TF-IDF in <= 1.5s
        ping = requests.get(f"{self.ollama_url}/api/tags", timeout=1.5, **req_kwargs)
        ping.raise_for_status()

        vectors: list[list[float]] = []
        for start in range(0, len(texts), batch_size):
            batch = list(texts[start : start + batch_size])
            resp = requests.post(
                f"{self.ollama_url}/api/embed",
                json={"model": self.embed_model, "input": batch},
                timeout=30,
                **req_kwargs,
            )
            resp.raise_for_status()
            data = resp.json()
            vectors.extend(data["embeddings"])
        return np.array(vectors, dtype=np.float32)

    def _build_tfidf(self, texts: Sequence[str]) -> None:
        tokenized = [_tokenize(t) for t in texts]
        df: Counter[str] = Counter()
        for tokens in tokenized:
            df.update(set(tokens))

        self._vocab = {term: idx for idx, term in enumerate(sorted(df.keys()))}
        num_docs = max(len(texts), 1)
        self._idf = np.array(
            [math.log((1.0 + num_docs) / (1.0 + df[term])) + 1.0 for term in sorted(df.keys())],
            dtype=np.float32,
        )

        matrix = np.zeros((len(texts), len(self._vocab)), dtype=np.float32)
        for row_idx, tokens in enumerate(tokenized):
            counts = Counter(tokens)
            total = max(len(tokens), 1)
            for term, count in counts.items():
                col_idx = self._vocab.get(term)
                if col_idx is not None:
                    matrix[row_idx, col_idx] = (count / total) * self._idf[col_idx]

        norms = np.linalg.norm(matrix, axis=1, keepdims=True)
        norms[norms == 0] = 1.0
        self._tfidf_matrix = matrix / norms

    def _tfidf_query_vector(self, query: str) -> np.ndarray:
        vec = np.zeros(len(self._vocab), dtype=np.float32)
        if not self._vocab or self._idf is None:
            return vec
        tokens = _tokenize(query)
        counts = Counter(tokens)
        total = max(len(tokens), 1)
        for term, count in counts.items():
            idx = self._vocab.get(term)
            if idx is not None:
                vec[idx] = (count / total) * self._idf[idx]
        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        return vec

    def _load_metadata(self) -> dict[str, dict]:
        meta_path = self.docs_dir / ".kb_metadata.json"
        if not meta_path.is_file():
            return {}
        try:
            data = json.loads(meta_path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def index_documents(self) -> int:
        """Load all .md, .txt, and .docx files from docs_dir and build retrieval vectors."""
        self.docs_dir.mkdir(parents=True, exist_ok=True)
        supported = {".md", ".txt", ".docx"}
        files = sorted(
            [p for p in self.docs_dir.iterdir() if p.is_file() and p.suffix.lower() in supported]
        )
        metadata = self._load_metadata()

        loaded: list[dict] = []
        for path in files:
            ext = path.suffix.lower()
            if ext == ".docx":
                try:
                    content = _extract_docx_text(path)
                except Exception:
                    content = ""
            else:
                content = path.read_text(encoding="utf-8", errors="replace")

            file_meta = metadata.get(path.name, {}) if isinstance(metadata.get(path.name), dict) else {}
            display_source = file_meta.get("originalName") or path.name
            owner_id = file_meta.get("ownerId") or None
            for idx, chunk in enumerate(_chunk_text(content)):
                loaded.append(
                    {
                        "source": display_source,
                        "storageName": path.name,
                        "ownerId": owner_id,
                        "chunk_index": idx,
                        "page": _extract_page_number(chunk),
                        "text": chunk,
                    }
                )

        self.chunks = loaded
        if not self.chunks:
            self.chunk_vectors = None
            self._tfidf_matrix = None
            self.backend_mode = "empty"
            return 0

        texts = [c["text"] for c in self.chunks]
        self._build_tfidf(texts)

        try:
            self.chunk_vectors = self._embed_ollama(texts)
            self.backend_mode = "ollama"
        except Exception:
            self.chunk_vectors = None
            self.backend_mode = "tfidf-fallback"

        return len(self.chunks)

    def ensure_indexed(self) -> None:
        if self.backend_mode == "uninitialized":
            self.index_documents()

    def retrieve(self, query: str, k: int = 5, owner_id: str | None = None) -> list[RetrievedChunk]:
        """Return top-k distinct relevant chunks for query, enforcing per-user document isolation."""
        self.ensure_indexed()
        if not self.chunks:
            return []

        scores: np.ndarray | None = None
        if self.backend_mode == "ollama" and self.chunk_vectors is not None:
            try:
                q_vec = self._embed_ollama([query])[0]
                denom = np.linalg.norm(self.chunk_vectors, axis=1) * np.linalg.norm(q_vec)
                denom = np.where(denom == 0, 1e-12, denom)
                scores = (self.chunk_vectors @ q_vec) / denom
            except Exception:
                scores = None

        if scores is None:
            if self._tfidf_matrix is None:
                return []
            q_vec = self._tfidf_query_vector(query)
            scores = self._tfidf_matrix @ q_vec

        ranked_indices = np.argsort(scores)[::-1]
        results: list[RetrievedChunk] = []
        seen_texts: set[str] = set()
        for i in ranked_indices:
            chunk_owner = self.chunks[i].get("ownerId")
            if owner_id is not None and chunk_owner and chunk_owner != owner_id:
                continue
            text_norm = " ".join(self.chunks[i]["text"].split()).lower()
            if text_norm in seen_texts:
                continue
            seen_texts.add(text_norm)
            results.append(
                RetrievedChunk(
                    source=self.chunks[i]["source"],
                    chunk_index=self.chunks[i]["chunk_index"],
                    text=self.chunks[i]["text"],
                    score=float(scores[i]),
                    page=self.chunks[i].get("page"),
                )
            )
            if len(results) >= k:
                break
        return results

    def assess_coverage(self, query: str, retrieved: list[RetrievedChunk]) -> str:
        """Estimate whether retrieved chunks strongly cover the topic."""
        if not retrieved:
            return "insufficient"

        q_tokens = {t for t in _tokenize(query) if len(t) > 1 and t not in _STOPWORDS}
        if not q_tokens:
            return "partial"

        best_chunk_overlap = max(
            len(q_tokens & set(_tokenize(c.text))) / max(len(q_tokens), 1)
            for c in retrieved
        )
        combined_text = " ".join(c.text for c in retrieved)
        doc_tokens = set(_tokenize(combined_text))
        overlap_ratio = len(q_tokens & doc_tokens) / max(len(q_tokens), 1)
        top_score = retrieved[0].score

        # Multi-word topics must match substantially inside at least one single chunk,
        # not just coincidentally across unrelated chunks.
        if len(q_tokens) >= 2 and best_chunk_overlap < 0.6:
            return "insufficient"

        if self.backend_mode == "ollama":
            if top_score >= 0.60 and best_chunk_overlap >= 0.5 and overlap_ratio >= 0.4:
                return "strong"
            if top_score >= 0.45 and best_chunk_overlap >= 0.5 and overlap_ratio >= 0.25:
                return "partial"
            return "insufficient"

        # TF-IDF fallback scores are smaller in magnitude
        if top_score >= 0.22 and best_chunk_overlap >= 0.6 and overlap_ratio >= 0.6:
            return "strong"
        if top_score >= 0.12 and best_chunk_overlap >= 0.6 and overlap_ratio >= 0.6:
            return "partial"
        return "insufficient"

    def filter_relevant_chunks(self, topic: str, retrieved: list[RetrievedChunk], coverage: str) -> list[RetrievedChunk]:
        """Prevent irrelevant retrieval results from polluting unrelated topic notes."""
        if not retrieved or coverage == "insufficient":
            return []

        topic_tokens = {t for t in _tokenize(topic) if len(t) > 1 and t not in _STOPWORDS}
        min_score = 0.30 if self.backend_mode == "ollama" else 0.08
        if len(topic_tokens) >= 3:
            min_hits = max(2, math.ceil(len(topic_tokens) * 0.5))
        elif len(topic_tokens) == 2:
            min_hits = 2
        else:
            min_hits = 1

        filtered: list[RetrievedChunk] = []
        for chunk in retrieved:
            if chunk.score < min_score:
                continue
            if topic_tokens:
                chunk_tokens = set(_tokenize(chunk.text))
                if len(topic_tokens & chunk_tokens) < min_hits:
                    continue
            filtered.append(chunk)
        return filtered

    def list_documents(self, owner_id: str | None = None) -> list[dict]:
        self.ensure_indexed()
        counts: Counter[str] = Counter(c.get("storageName") or c["source"] for c in self.chunks)
        metadata = self._load_metadata()
        docs = []
        supported = {".md", ".txt", ".docx"}
        for path in sorted(self.docs_dir.iterdir()):
            if path.is_file() and path.suffix.lower() in supported:
                file_meta = metadata.get(path.name, {}) if isinstance(metadata.get(path.name), dict) else {}
                doc_owner = file_meta.get("ownerId") or None
                if owner_id is not None and doc_owner and doc_owner != owner_id:
                    continue
                docs.append(
                    {
                        "name": path.name,
                        "displayName": file_meta.get("originalName") or path.name,
                        "format": file_meta.get("format") or path.suffix.lstrip(".").lower(),
                        "sizeBytes": file_meta.get("sizeBytes") or path.stat().st_size,
                        "chunks": counts.get(path.name, 0),
                        "pageCount": file_meta.get("pageCount") or None,
                        "sha256": file_meta.get("sha256") or "",
                        "updatedAt": file_meta.get("updatedAt") or "",
                        "ownedByUser": bool(owner_id and doc_owner == owner_id),
                        "shared": not bool(doc_owner),
                    }
                )
        return docs
