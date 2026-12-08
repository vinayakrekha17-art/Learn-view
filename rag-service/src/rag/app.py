from __future__ import annotations

import asyncio
import hashlib
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .diagram_service import regenerate_mermaid_diagram, validate_mermaid
from .gemini_client import resolve_text_models
from .image_service import GENERATED_DIR, generate_educational_image
from .notes_service import enrich_notes_with_visuals, generate_structured_notes, regenerate_single_section
from .retriever import RagRetriever
from .schemas import GenerateNotesRequest, RagRetrieveRequest, RegenerateSectionRequest, UpdateNoteRequest
from .storage import delete_image_file, delete_note, get_note, list_notes, save_note

# Load LearnView's shared server/.env as the single source of truth for GEMINI_API_KEY.
_LEARNVIEW_SERVER_ENV = Path(__file__).resolve().parents[3] / "server" / ".env"
if _LEARNVIEW_SERVER_ENV.is_file():
    try:
        load_dotenv(_LEARNVIEW_SERVER_ENV, override=False)
    except OSError:
        pass

# Allow optional non-secret local RAG settings (OLLAMA_URL, OLLAMA_EMBED_MODEL, etc.)
# without overriding LearnView's shared GEMINI_API_KEY.
_LOCAL_RAG_ENV = Path(__file__).resolve().parents[2] / ".env"
if _LOCAL_RAG_ENV.is_file():
    try:
        load_dotenv(_LOCAL_RAG_ENV, override=False)
    except OSError:
        pass

os.environ.setdefault("GEMINI_TEXT_MODEL", "gemini-3.5-flash-lite")
os.environ.setdefault("OLLAMA_URL", "http://127.0.0.1:11434")
os.environ.setdefault("OLLAMA_EMBED_MODEL", "nomic-embed-text")

STATIC_DIR = Path("static")
DOCS_DIR = Path("docs")

GENERATED_DIR.mkdir(parents=True, exist_ok=True)
STATIC_DIR.mkdir(parents=True, exist_ok=True)
DOCS_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Smart Notes RAG Studio", version="1.0.0")
retriever = RagRetriever(docs_dir=DOCS_DIR)

app.mount("/generated", StaticFiles(directory="generated"), name="generated")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class RegenerateVisualRequest(BaseModel):
    blockIndex: int
    prompt: str | None = None


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    index_file = STATIC_DIR / "index.html"
    if not index_file.is_file():
        raise HTTPException(status_code=404, detail="Frontend UI not found.")
    return FileResponse(index_file)


@app.get("/health")
@app.get("/api/health")
def health(x_learnview_user_id: str | None = Header(default=None)) -> dict[str, Any]:
    retriever.ensure_indexed()
    models = resolve_text_models()
    visible_docs = retriever.list_documents(owner_id=x_learnview_user_id)
    visible_chunks = sum(int(d.get("chunks") or 0) for d in visible_docs) if x_learnview_user_id else len(retriever.chunks)
    return {
        "status": "ok",
        "geminiConfigured": bool((os.getenv("GEMINI_API_KEY") or "").strip()),
        "textModel": os.getenv("GEMINI_TEXT_MODEL") or (models[0] if models else "gemini-3.5-flash-lite"),
        "textModels": models,
        "imageModel": os.getenv("GEMINI_IMAGE_MODEL") or "gemini-nano-banana-2.1",
        "embedModel": retriever.embed_model,
        "ollamaUrl": retriever.ollama_url,
        "ragBackend": retriever.backend_mode,
        "indexedChunks": visible_chunks,
        "documents": visible_docs,
    }


@app.post("/api/rag/retrieve")
def retrieve_context(
    req: RagRetrieveRequest,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    exact_topic = req.topic.strip()
    retrieval_query = (req.query or exact_topic).strip()
    raw_chunks = retriever.retrieve(retrieval_query, k=req.k, owner_id=x_learnview_user_id)
    coverage = retriever.assess_coverage(exact_topic, raw_chunks)
    relevant_chunks = retriever.filter_relevant_chunks(exact_topic, raw_chunks, coverage)
    if not relevant_chunks:
        coverage = "insufficient"

    sources = []
    seen = set()
    serialized = []
    for ch in relevant_chunks:
        if ch.source not in seen:
            seen.add(ch.source)
            sources.append(ch.source)
        serialized.append(
            {
                "source": ch.source,
                "chunkIndex": ch.chunk_index,
                "page": ch.page,
                "score": round(float(ch.score), 4),
                "text": ch.text,
                "excerpt": ch.text[:280].strip(),
            }
        )

    return {
        "success": True,
        "topic": exact_topic,
        "retrievalStatus": coverage,
        "ragBackend": retriever.backend_mode,
        "embedModel": retriever.embed_model,
        "totalIndexedChunks": len(retriever.chunks),
        "sources": sources,
        "chunks": serialized,
    }


@app.get("/api/docs")
def get_documents(x_learnview_user_id: str | None = Header(default=None)) -> dict[str, Any]:
    retriever.ensure_indexed()
    visible_docs = retriever.list_documents(owner_id=x_learnview_user_id)
    visible_chunks = sum(int(d.get("chunks") or 0) for d in visible_docs) if x_learnview_user_id else len(retriever.chunks)
    return {
        "success": True,
        "ragBackend": retriever.backend_mode,
        "indexedChunks": visible_chunks,
        "documents": visible_docs,
    }


@app.post("/api/docs/reindex")
def reindex_documents(x_learnview_user_id: str | None = Header(default=None)) -> dict[str, Any]:
    count = retriever.index_documents()
    visible_docs = retriever.list_documents(owner_id=x_learnview_user_id)
    visible_chunks = sum(int(d.get("chunks") or 0) for d in visible_docs) if x_learnview_user_id else count
    return {
        "success": True,
        "ragBackend": retriever.backend_mode,
        "indexedChunks": visible_chunks,
        "documents": visible_docs,
    }


def _metadata_file() -> Path:
    return DOCS_DIR / ".kb_metadata.json"


def _load_kb_metadata() -> dict[str, dict[str, Any]]:
    meta_file = _metadata_file()
    if not meta_file.is_file():
        return {}
    try:
        data = json.loads(meta_file.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _save_kb_metadata(meta: dict[str, dict[str, Any]]) -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    _metadata_file().write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")


@app.post("/api/docs/upload")
async def upload_document(
    file: UploadFile = File(...),
    overwrite: bool = Form(False),
    extractedText: str | None = Form(None),
    originalFormat: str | None = Form(None),
    pageCount: int | None = Form(None),
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    raw_name = Path(file.filename or "study_material.md").name
    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", raw_name)
    suffix = Path(safe_name).suffix.lower()
    if suffix not in {".md", ".txt", ".docx", ".pdf"}:
        raise HTTPException(
            status_code=400,
            detail="Only .pdf, .docx, .md, and .txt study files are supported.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File exceeds 25 MB size limit.")

    content_hash = hashlib.sha256(raw_bytes).hexdigest()
    meta = _load_kb_metadata()

    # Namespace user-uploaded documents so two users uploading the same filename stay isolated
    user_prefix = ""
    if x_learnview_user_id:
        uid_hash = hashlib.sha256(x_learnview_user_id.encode("utf-8")).hexdigest()[:8]
        user_prefix = f"u_{uid_hash}_"

    storage_name = f"{user_prefix}{safe_name}"
    bytes_to_write = raw_bytes
    detected_format = (originalFormat or suffix.lstrip(".")).lower()

    if suffix == ".pdf":
        if not extractedText or not extractedText.strip():
            raise HTTPException(
                status_code=400,
                detail="PDF text extraction yielded empty content. Upload via LearnView or ensure PDF contains selectable text.",
            )
        storage_name = f"{user_prefix}{Path(safe_name).stem}.txt"
        bytes_to_write = extractedText.encode("utf-8")

    if not overwrite:
        for existing_name, info in meta.items():
            existing_owner = info.get("ownerId") or None
            if x_learnview_user_id and existing_owner not in (None, x_learnview_user_id):
                continue
            if info.get("sha256") == content_hash and (DOCS_DIR / existing_name).is_file():
                raise HTTPException(
                    status_code=409,
                    detail=f"Duplicate document: identical content already exists in knowledge base as '{info.get('originalName') or existing_name}'.",
                )
        if (DOCS_DIR / storage_name).is_file():
            existing_hash = hashlib.sha256((DOCS_DIR / storage_name).read_bytes()).hexdigest()
            if existing_hash == content_hash or (DOCS_DIR / storage_name).read_bytes() == bytes_to_write:
                raise HTTPException(
                    status_code=409,
                    detail=f"Duplicate document: '{raw_name}' is already indexed.",
                )

    target = DOCS_DIR / storage_name
    target.write_bytes(bytes_to_write)
    meta[storage_name] = {
        "originalName": raw_name,
        "format": detected_format,
        "sha256": content_hash,
        "sizeBytes": len(raw_bytes),
        "pageCount": pageCount if pageCount and pageCount > 0 else None,
        "ownerId": x_learnview_user_id or None,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
    }
    _save_kb_metadata(meta)

    count = retriever.index_documents()
    visible_docs = retriever.list_documents(owner_id=x_learnview_user_id)
    visible_chunks = sum(int(d.get("chunks") or 0) for d in visible_docs) if x_learnview_user_id else count

    return {
        "success": True,
        "filename": storage_name,
        "displayName": raw_name,
        "sha256": content_hash,
        "ragBackend": retriever.backend_mode,
        "indexedChunks": visible_chunks,
        "documents": visible_docs,
    }


@app.delete("/api/docs/{doc_name}")
def remove_document(
    doc_name: str,
    x_learnview_user_id: str | None = Header(default=None),
    x_learnview_is_admin: str | None = Header(default=None),
) -> dict[str, Any]:
    safe_name = Path(doc_name).name
    target = (DOCS_DIR / safe_name).resolve()
    base = DOCS_DIR.resolve()
    meta = _load_kb_metadata()

    if base not in target.parents:
        raise HTTPException(status_code=400, detail="Invalid document name.")

    if not target.is_file():
        matched = next(
            (
                k
                for k, v in meta.items()
                if v.get("originalName") == safe_name
                and (not x_learnview_user_id or v.get("ownerId") == x_learnview_user_id)
            ),
            None,
        )
        if matched and (DOCS_DIR / matched).is_file():
            target = (DOCS_DIR / matched).resolve()
            safe_name = matched
        else:
            raise HTTPException(status_code=404, detail="Knowledge base document not found.")

    if x_learnview_user_id and str(x_learnview_is_admin or "").lower() != "true":
        doc_owner = (meta.get(safe_name) or {}).get("ownerId")
        if doc_owner != x_learnview_user_id:
            raise HTTPException(status_code=403, detail="You can only delete documents you uploaded.")

    target.unlink(missing_ok=True)
    if safe_name in meta:
        meta.pop(safe_name, None)
        _save_kb_metadata(meta)

    count = retriever.index_documents()
    visible_docs = retriever.list_documents(owner_id=x_learnview_user_id)
    visible_chunks = sum(int(d.get("chunks") or 0) for d in visible_docs) if x_learnview_user_id else count
    return {
        "success": True,
        "deleted": safe_name,
        "ragBackend": retriever.backend_mode,
        "indexedChunks": visible_chunks,
        "documents": visible_docs,
    }


def _sse_event(event: str, payload: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


def _compute_stats(note_dict: dict[str, Any]) -> tuple[int, int]:
    words = len((note_dict.get("overview") or "").split()) + len((note_dict.get("conclusion") or "").split())
    words += sum(len(kp.split()) for kp in (note_dict.get("keyPoints") or []))
    visual_units = 0
    for block in note_dict.get("blocks") or []:
        btype = block.get("type")
        if btype in {"heading", "paragraph", "code", "definition", "callout"}:
            words += len((block.get("text") or "").split()) + len((block.get("formalDefinition") or "").split())
            words += len((block.get("expectedOutput") or "").split())
        if btype in {"bullets", "numbered", "definition", "callout"}:
            words += sum(len(item.split()) for item in (block.get("items") or []))
        elif btype == "table":
            words += sum(len(h.split()) for h in (block.get("headers") or []))
            for row in block.get("rows") or []:
                words += sum(len(cell.split()) for cell in row)
            visual_units += 1
        elif btype in {"diagram", "image"}:
            words += len((block.get("caption") or "").split()) + len((block.get("explanation") or "").split())
            visual_units += 1

    for q in note_dict.get("practiceQuestions") or []:
        words += len((q.get("question") or "").split()) + len((q.get("answer") or "").split()) + len((q.get("explanation") or "").split())

    est_pages = max(1, round(words / 300.0 + visual_units * 0.45))
    return words, est_pages


def _prepare_note_record(
    req: GenerateNotesRequest,
    chunks: list,
    coverage: str,
    enriched_notes: Any,
    owner_id: str | None = None,
) -> dict[str, Any]:
    sources = []
    seen = set()
    retrieved_chunks = []
    for ch in chunks:
        if ch.source not in seen:
            seen.add(ch.source)
            sources.append(ch.source)
        retrieved_chunks.append(
            {
                "source": ch.source,
                "chunkIndex": ch.chunk_index,
                "page": ch.page,
                "score": round(float(ch.score), 4),
                "excerpt": ch.text[:280].strip(),
            }
        )

    note_dict = enriched_notes.model_dump()
    word_count, est_pages = _compute_stats(note_dict)
    note_dict.update(
        {
            "topic": req.topic.strip(),
            "subject": req.subject.strip() or "General",
            "unit": req.unit.strip(),
            "level": req.level,
            "depth": req.depth,
            "strictRag": req.strictRag,
            "ragCoverage": coverage,
            "ragBackend": retriever.backend_mode,
            "sources": sources,
            "retrievedChunks": retrieved_chunks,
            "wordCount": word_count,
            "estimatedPages": est_pages,
        }
    )
    return save_note(note_dict, owner_id=owner_id)


def _resolve_difficulty_level(req: GenerateNotesRequest) -> str:
    if req.difficulty:
        low = req.difficulty.strip().lower()
        if low == "beginner":
            return "Beginner"
        if low == "advanced":
            return "Advanced"
        if low == "intermediate":
            return "Intermediate"
    return req.level


@app.post("/api/notes/generate")
def generate_notes(
    req: GenerateNotesRequest,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    exact_topic = req.topic.strip()
    effective_level = _resolve_difficulty_level(req)
    retrieval_query = f"{exact_topic} {req.unit.strip()}".strip() if req.unit.strip() else exact_topic
    raw_chunks = retriever.retrieve(retrieval_query, k=6, owner_id=x_learnview_user_id)
    coverage = retriever.assess_coverage(exact_topic, raw_chunks)
    chunks = retriever.filter_relevant_chunks(exact_topic, raw_chunks, coverage)
    if not chunks:
        coverage = "insufficient"

    if req.strictRag and not chunks:
        raise HTTPException(
            status_code=422,
            detail=f"No relevant study material for '{req.topic}' was found in docs/. Upload matching notes or disable Strict RAG mode.",
        )

    try:
        structured = generate_structured_notes(
            topic=exact_topic,
            subject=req.subject.strip() or "General",
            unit=req.unit.strip(),
            level=effective_level,
            chunks=chunks,
            coverage=coverage,
            depth=req.depth,
            strict_rag=req.strictRag,
            include_diagrams=req.includeDiagrams,
            include_images=req.includeImages,
            text_model=req.textModel,
        )
        enriched = enrich_notes_with_visuals(structured)
        saved = _prepare_note_record(req, chunks, coverage, enriched, owner_id=x_learnview_user_id)
        return {
            "success": True,
            "topic": exact_topic,
            "difficulty": effective_level.lower(),
            "retrievalStatus": coverage,
            "retrievedSources": saved.get("sources", []),
            "data": saved,
        }
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Unable to generate notes: {exc}") from exc


@app.post("/api/notes/generate-stream")
async def generate_notes_stream(
    req: GenerateNotesRequest,
    x_learnview_user_id: str | None = Header(default=None),
) -> StreamingResponse:
    async def event_stream():
        try:
            yield _sse_event(
                "progress",
                {"stage": "retrieving", "message": "Searching RAG knowledge base for relevant study material..."},
            )
            exact_topic = req.topic.strip()
            retrieval_query = f"{exact_topic} {req.unit.strip()}".strip() if req.unit.strip() else exact_topic
            raw_chunks = await asyncio.to_thread(retriever.retrieve, retrieval_query, 6, x_learnview_user_id)
            coverage = retriever.assess_coverage(exact_topic, raw_chunks)
            chunks = retriever.filter_relevant_chunks(exact_topic, raw_chunks, coverage)
            if not chunks:
                coverage = "insufficient"

            if req.strictRag and not chunks:
                raise RuntimeError(
                    f"No relevant study material for '{req.topic}' was found in docs/. Upload matching notes or disable Strict RAG mode."
                )

            rag_msg = (
                f"Retrieved {len(chunks)} relevant chunks ({coverage} coverage)."
                if chunks
                else "No matching local docs for this topic; using verified academic explanations without fake citations."
            )
            yield _sse_event(
                "progress",
                {
                    "stage": "generating_text",
                    "message": f"{rag_msg} Structuring notes...",
                },
            )

            loop = asyncio.get_running_loop()
            progress_queue: asyncio.Queue[str | None] = asyncio.Queue()

            def _emit_status(msg: str) -> None:
                loop.call_soon_threadsafe(progress_queue.put_nowait, msg)

            async def _run_text_generation():
                try:
                    return await asyncio.to_thread(
                        generate_structured_notes,
                        topic=req.topic.strip(),
                        subject=req.subject.strip() or "General",
                        unit=req.unit.strip(),
                        level=req.level,
                        chunks=chunks,
                        coverage=coverage,
                        depth=req.depth,
                        strict_rag=req.strictRag,
                        include_diagrams=req.includeDiagrams,
                        include_images=req.includeImages,
                        text_model=req.textModel,
                        on_progress=_emit_status,
                    )
                finally:
                    loop.call_soon_threadsafe(progress_queue.put_nowait, None)

            text_task = asyncio.create_task(_run_text_generation())
            while True:
                status_msg = await progress_queue.get()
                if status_msg is None:
                    break
                yield _sse_event(
                    "progress",
                    {"stage": "generating_text", "message": status_msg},
                )
            structured = await text_task

            diagram_count = sum(1 for b in structured.blocks if b.type == "diagram")
            image_count = sum(1 for b in structured.blocks if b.type == "image")
            model_note = f" via {structured.modelUsed}" if structured.modelUsed else ""
            yield _sse_event(
                "progress",
                {
                    "stage": "generating_visuals",
                    "message": f"Structured notes{model_note}. Validating {diagram_count} diagram(s) and generating {image_count} AI illustration(s)...",
                },
            )

            visual_queue: asyncio.Queue[str | None] = asyncio.Queue()

            def _emit_visual_status(msg: str) -> None:
                loop.call_soon_threadsafe(visual_queue.put_nowait, msg)

            async def _run_visuals():
                try:
                    return await asyncio.to_thread(
                        enrich_notes_with_visuals,
                        structured,
                        on_progress=_emit_visual_status,
                    )
                finally:
                    loop.call_soon_threadsafe(visual_queue.put_nowait, None)

            visual_task = asyncio.create_task(_run_visuals())
            while True:
                v_msg = await visual_queue.get()
                if v_msg is None:
                    break
                yield _sse_event("progress", {"stage": "generating_visuals", "message": v_msg})
            enriched = await visual_task
            saved = _prepare_note_record(req, chunks, coverage, enriched, owner_id=x_learnview_user_id)

            yield _sse_event("complete", {"success": True, "data": saved})
        except Exception as exc:
            yield _sse_event("error", {"success": False, "message": str(exc)})

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.get("/api/notes")
def get_all_notes(x_learnview_user_id: str | None = Header(default=None)) -> dict[str, Any]:
    return {"success": True, "data": list_notes(owner_id=x_learnview_user_id)}


@app.get("/api/notes/{note_id}")
def get_single_note(
    note_id: str,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    note = get_note(note_id, owner_id=x_learnview_user_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")
    return {"success": True, "data": note}


@app.put("/api/notes/{note_id}")
def update_note(
    note_id: str,
    req: UpdateNoteRequest,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    existing = get_note(note_id, owner_id=x_learnview_user_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Note not found.")

    if req.title is not None:
        existing["title"] = req.title
    if req.subject is not None:
        existing["subject"] = req.subject
    if req.unit is not None:
        existing["unit"] = req.unit
    if req.overview is not None:
        existing["overview"] = req.overview
    if req.examPoints is not None:
        existing["examPoints"] = req.examPoints.model_dump()
    if req.quickRevision is not None:
        existing["quickRevision"] = req.quickRevision.model_dump()
    if req.practiceQuestions is not None:
        existing["practiceQuestions"] = [q.model_dump() for q in req.practiceQuestions]
    if req.keyPoints is not None:
        existing["keyPoints"] = req.keyPoints
    if req.conclusion is not None:
        existing["conclusion"] = req.conclusion
    if req.blocks is not None:
        validated_blocks = []
        for b in req.blocks:
            block_dict = b.model_dump()
            if block_dict.get("type") == "diagram":
                try:
                    block_dict["mermaid"] = validate_mermaid(block_dict.get("mermaid") or "")
                    block_dict["visualStatus"] = "ready"
                    block_dict["visualError"] = None
                except Exception as exc:
                    block_dict["visualStatus"] = "failed"
                    block_dict["visualError"] = str(exc)
            validated_blocks.append(block_dict)
        existing["blocks"] = validated_blocks

    saved = save_note(existing, owner_id=x_learnview_user_id)
    return {"success": True, "data": saved}


@app.delete("/api/notes/{note_id}")
def remove_note(
    note_id: str,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    if not delete_note(note_id, owner_id=x_learnview_user_id):
        raise HTTPException(status_code=404, detail="Note not found.")
    return {"success": True}


@app.post("/api/notes/{note_id}/regenerate-image")
def regenerate_note_image(
    note_id: str,
    req: RegenerateVisualRequest,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    note = get_note(note_id, owner_id=x_learnview_user_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")

    blocks = note.get("blocks") or []
    if req.blockIndex < 0 or req.blockIndex >= len(blocks):
        raise HTTPException(status_code=400, detail="Invalid blockIndex.")

    block = blocks[req.blockIndex]
    if block.get("type") != "image":
        raise HTTPException(status_code=400, detail="Target block is not an image block.")

    prompt = (req.prompt or block.get("prompt") or block.get("title") or note.get("topic") or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="No image prompt available.")

    old_url = block.get("imageUrl")
    try:
        generated = generate_educational_image(prompt)
        block["prompt"] = prompt
        block["imageUrl"] = generated["imageUrl"]
        block["mimeType"] = generated["mimeType"]
        block["visualStatus"] = "ready"
        block["visualError"] = None
        if old_url and old_url != generated["imageUrl"]:
            delete_image_file(old_url)
    except Exception as exc:
        block["visualStatus"] = "failed"
        block["visualError"] = str(exc)

    blocks[req.blockIndex] = block
    note["blocks"] = blocks
    saved = save_note(note, owner_id=x_learnview_user_id)
    return {"success": True, "data": saved, "block": block}


@app.post("/api/notes/{note_id}/regenerate-diagram")
def regenerate_note_diagram(
    note_id: str,
    req: RegenerateVisualRequest,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    note = get_note(note_id, owner_id=x_learnview_user_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")

    blocks = note.get("blocks") or []
    if req.blockIndex < 0 or req.blockIndex >= len(blocks):
        raise HTTPException(status_code=400, detail="Invalid blockIndex.")

    block = blocks[req.blockIndex]
    if block.get("type") != "diagram":
        raise HTTPException(status_code=400, detail="Target block is not a diagram block.")

    chunks = retriever.retrieve(note.get("topic") or note.get("title") or "", k=4, owner_id=x_learnview_user_id)
    context = "\n\n".join(c.text for c in chunks)

    try:
        regen = regenerate_mermaid_diagram(
            topic=note.get("topic") or note.get("title") or "",
            title=block.get("title") or "Technical Diagram",
            explanation=block.get("explanation") or block.get("caption") or "",
            context=context,
            current_mermaid=block.get("mermaid"),
        )
        block["title"] = regen.title
        block["mermaid"] = regen.mermaid
        block["caption"] = regen.caption
        block["explanation"] = regen.explanation
        block["visualStatus"] = "ready"
        block["visualError"] = None
    except Exception as exc:
        block["visualStatus"] = "failed"
        block["visualError"] = str(exc)

    blocks[req.blockIndex] = block
    note["blocks"] = blocks
    saved = save_note(note, owner_id=x_learnview_user_id)
    return {"success": True, "data": saved, "block": block}


@app.post("/api/notes/{note_id}/regenerate-section")
def regenerate_note_section(
    note_id: str,
    req: RegenerateSectionRequest,
    x_learnview_user_id: str | None = Header(default=None),
) -> dict[str, Any]:
    note = get_note(note_id, owner_id=x_learnview_user_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found.")

    blocks = note.get("blocks") or []
    if req.sectionIndex < 0 or req.sectionIndex >= len(blocks):
        raise HTTPException(status_code=400, detail="Invalid sectionIndex.")

    start_block = blocks[req.sectionIndex]
    if start_block.get("type") != "heading" or (start_block.get("level") or 2) != 2:
        raise HTTPException(status_code=400, detail="sectionIndex must point to a level-2 section heading.")

    end_index = len(blocks)
    for idx in range(req.sectionIndex + 1, len(blocks)):
        b = blocks[idx]
        if b.get("type") == "heading" and (b.get("level") or 2) == 2:
            end_index = idx
            break

    section_slice = blocks[req.sectionIndex : end_index]
    topic = note.get("topic") or note.get("title") or ""
    raw_chunks = retriever.retrieve(f"{topic} {start_block.get('text') or ''}", k=4, owner_id=x_learnview_user_id)
    coverage = retriever.assess_coverage(topic, raw_chunks)
    relevant_chunks = retriever.filter_relevant_chunks(topic, raw_chunks, coverage)

    new_section_blocks = regenerate_single_section(
        topic=topic,
        subject=note.get("subject") or "General",
        unit=note.get("unit") or "",
        level=note.get("level") or "Beginner",
        section_title=start_block.get("text") or "Section",
        current_blocks=section_slice,
        chunks=relevant_chunks,
        coverage=coverage,
        strict_rag=bool(note.get("strictRag")),
        instruction=req.instruction,
        text_model=note.get("modelUsed"),
    )

    for old_b in section_slice:
        if old_b.get("type") == "image" and old_b.get("imageUrl"):
            delete_image_file(old_b["imageUrl"])

    note["blocks"] = blocks[: req.sectionIndex] + new_section_blocks + blocks[end_index:]
    word_count, est_pages = _compute_stats(note)
    note["wordCount"] = word_count
    note["estimatedPages"] = est_pages
    saved = save_note(note, owner_id=x_learnview_user_id)
    return {"success": True, "data": saved}
