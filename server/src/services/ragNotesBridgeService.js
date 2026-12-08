import path from "node:path";
import { extractTextFromPdf } from "../lib/ragEngine.js";

function getRagServiceUrl() {
  return (process.env.RAG_SERVICE_URL || "http://127.0.0.1:8001").replace(/\/+$/, "");
}

function mapDifficultyToRagLevel(difficulty = "intermediate") {
  const lower = String(difficulty || "").trim().toLowerCase();
  if (lower === "beginner") return "Beginner";
  if (lower === "advanced") return "Advanced";
  return "Intermediate";
}

function createBridgeError(message, statusCode = 502) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function fetchRagJson(endpoint, options = {}, timeoutMs = 10000) {
  const url = `${getRagServiceUrl()}${endpoint}`;
  let response;
  try {
    response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    throw createBridgeError(
      isTimeout
        ? `RAG service timed out after ${Math.round(timeoutMs / 1000)}s while processing the request.`
        : "RAG service is currently unavailable. Please ensure the LearnView RAG backend is running.",
      503
    );
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  } else {
    const rawText = await response.text().catch(() => "");
    data = rawText ? { detail: rawText } : null;
  }

  if (!response.ok) {
    const detail = data?.detail || data?.message || data?.error || `RAG backend returned HTTP ${response.status}`;
    throw createBridgeError(detail, response.status);
  }

  return data;
}

/**
 * Validates that generated RAG notes actually stay on the requested searched topic
 * rather than drifting into unrelated default topics (e.g. Java Inheritance, C Operators).
 */
export function validateNotesTopicAlignment(ragData, exactTopic) {
  const cleanTopic = String(exactTopic || "").trim();
  if (!ragData || !cleanTopic) return { ok: true };

  const bodyPieces = [ragData.overview || ""];
  for (const b of (ragData.blocks || []).slice(0, 6)) {
    if (b?.text) bodyPieces.push(b.text);
    if (b?.formalDefinition) bodyPieces.push(b.formalDefinition);
  }
  const bodyLower = bodyPieces.join(" ").toLowerCase();
  const topicLower = cleanTopic.toLowerCase();

  const stopwords = new Set([
    "what", "are", "the", "and", "for", "with", "from", "into", "about", "how",
    "why", "define", "explain", "introduction", "basics", "overview", "algorithm",
    "system", "suite", "concepts", "in", "of", "to", "on", "vs", "or", "a", "an",
  ]);
  const tokens = topicLower
    .split(/[\s,–\-:|/()]+/)
    .map((t) => t.replace(/^[^a-z0-9+#]+|[^a-z0-9+#]+$/g, ""))
    .filter((t) => t.length >= 2 && !stopwords.has(t));

  // Cross-domain drift check: detect unrelated default subjects when not requested
  if (
    !/\b(java|inheritance|oop|object|class|extends|superclass|subclass)\b/i.test(topicLower) &&
    (/\bextends keyword\b/i.test(bodyLower) || /\bjava inheritance\b/i.test(bodyLower)) &&
    !tokens.some((tok) => bodyLower.includes(tok.length >= 5 ? tok.slice(0, 5) : tok))
  ) {
    return { ok: false, reason: "Detected unrelated Java Inheritance drift" };
  }

  if (
    !/\b(operator|operand|modulus|type casting|c programming)\b/i.test(topicLower) &&
    /\bmodulus\s*\(%\)\s*operates only on integers\b/i.test(bodyLower) &&
    !tokens.some((tok) => bodyLower.includes(tok.length >= 5 ? tok.slice(0, 5) : tok))
  ) {
    return { ok: false, reason: "Detected unrelated C Operators handbook drift" };
  }

  return { ok: true };
}

/**
 * Converts a structured SmartNotesPayload from the existing RAG backend
 * into rich, clean Markdown + LaTeX compatible with LearnView's Notes renderer and PDF exporter.
 */
export function ragPayloadToMarkdown(ragNote, exactTopic = "") {
  if (!ragNote || typeof ragNote !== "object") return "";

  const lines = [];
  const title = String(exactTopic || ragNote.title || ragNote.topic || "Study Notes").trim();
  lines.push(`# ${title}`);
  lines.push("");

  if (ragNote.overview) {
    lines.push(String(ragNote.overview).trim());
    lines.push("");
  }

  const blocks = Array.isArray(ragNote.blocks) ? ragNote.blocks : [];
  for (const block of blocks) {
    if (!block || !block.type) continue;

    switch (block.type) {
      case "heading": {
        const lvl = Number(block.level) === 3 ? "###" : "##";
        if (block.text) {
          lines.push(`${lvl} ${block.text.trim()}`);
          lines.push("");
        }
        break;
      }

      case "definition": {
        const headingTitle = block.title ? `Definition — ${block.title}` : "Formal Definition";
        lines.push(`### ${headingTitle}`);
        if (block.formalDefinition) {
          lines.push(`> **Formal Definition:** ${block.formalDefinition.trim()}`);
          lines.push("");
        }
        if (block.text) {
          lines.push(block.text.trim());
          lines.push("");
        }
        if (Array.isArray(block.items) && block.items.length > 0) {
          lines.push(`**Key Terms:** ${block.items.map((k) => `\`${k}\``).join(", ")}`);
          lines.push("");
        }
        break;
      }

      case "paragraph": {
        if (block.text) {
          lines.push(block.text.trim());
          lines.push("");
        }
        break;
      }

      case "bullets": {
        if (block.title) {
          lines.push(`**${block.title}**`);
        }
        if (Array.isArray(block.items)) {
          for (const item of block.items) {
            if (item) lines.push(`- ${String(item).trim()}`);
          }
          lines.push("");
        }
        break;
      }

      case "numbered": {
        if (block.title) {
          lines.push(`**${block.title}**`);
        }
        if (Array.isArray(block.items)) {
          block.items.forEach((item, idx) => {
            if (item) lines.push(`${idx + 1}. ${String(item).trim()}`);
          });
          lines.push("");
        }
        break;
      }

      case "code": {
        const lang = block.language ? String(block.language).trim() : "";
        if (block.title) {
          lines.push(`**${block.title}**`);
        }
        if (block.text) {
          lines.push("```" + lang);
          lines.push(String(block.text).trimEnd());
          lines.push("```");
          lines.push("");
        }
        if (block.expectedOutput) {
          lines.push("**Expected Output:**");
          lines.push("```text");
          lines.push(String(block.expectedOutput).trim());
          lines.push("```");
          lines.push("");
        }
        if (block.caption) {
          lines.push(`*${block.caption.trim()}*`);
          lines.push("");
        }
        break;
      }

      case "callout": {
        const variantLabel = String(block.variant || "note").toUpperCase();
        const titlePrefix = block.title ? `${block.title}` : variantLabel;
        if (block.text) {
          lines.push(`> **${titlePrefix}:** ${block.text.trim()}`);
        } else {
          lines.push(`> **${titlePrefix}**`);
        }
        if (Array.isArray(block.items) && block.items.length > 0) {
          for (const item of block.items) {
            lines.push(`> - ${String(item).trim()}`);
          }
        }
        lines.push("");
        break;
      }

      case "table": {
        const headers = Array.isArray(block.headers) ? block.headers : [];
        const rows = Array.isArray(block.rows) ? block.rows : [];
        if (block.title) {
          lines.push(`**${block.title}**`);
          lines.push("");
        }
        if (headers.length > 0) {
          const sanitizeCell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ").trim();
          lines.push(`| ${headers.map(sanitizeCell).join(" | ")} |`);
          lines.push(`| ${headers.map(() => "---").join(" | ")} |`);
          for (const row of rows) {
            const cells = Array.isArray(row) ? row : [];
            const padded = headers.map((_, idx) => sanitizeCell(cells[idx] ?? ""));
            lines.push(`| ${padded.join(" | ")} |`);
          }
          lines.push("");
        }
        break;
      }

      case "diagram": {
        if (block.title) {
          lines.push(`### Diagram: ${block.title}`);
        }
        if (block.mermaid) {
          lines.push("```mermaid");
          lines.push(String(block.mermaid).trim());
          lines.push("```");
          lines.push("");
        }
        if (block.explanation) {
          lines.push(block.explanation.trim());
          lines.push("");
        } else if (block.caption) {
          lines.push(`*${block.caption.trim()}*`);
          lines.push("");
        }
        break;
      }

      default:
        break;
    }
  }

  // Quick Revision section
  const rev = ragNote.quickRevision;
  if (rev && typeof rev === "object") {
    const hasRev =
      rev.summary ||
      (Array.isArray(rev.keyPoints) && rev.keyPoints.length > 0) ||
      (Array.isArray(rev.formulasOrSyntax) && rev.formulasOrSyntax.length > 0) ||
      (Array.isArray(rev.keywords) && rev.keywords.length > 0);

    if (hasRev) {
      lines.push("## Quick Revision");
      if (rev.summary) {
        lines.push(rev.summary.trim());
        lines.push("");
      }
      if (Array.isArray(rev.formulasOrSyntax) && rev.formulasOrSyntax.length > 0) {
        lines.push("### Key Formulas & Complexity / Syntax");
        for (const f of rev.formulasOrSyntax) {
          lines.push(`- ${String(f).trim()}`);
        }
        lines.push("");
      }
      if (Array.isArray(rev.keyPoints) && rev.keyPoints.length > 0) {
        lines.push("### High-Yield Revision Points");
        for (const pt of rev.keyPoints) {
          lines.push(`- ${String(pt).trim()}`);
        }
        lines.push("");
      }
      if (Array.isArray(rev.keywords) && rev.keywords.length > 0) {
        lines.push(`**Essential Keywords:** ${rev.keywords.map((k) => `\`${k}\``).join(", ")}`);
        lines.push("");
      }
    }
  }

  // Exam Points section
  const exam = ragNote.examPoints;
  if (exam && typeof exam === "object") {
    const hasExam =
      (Array.isArray(exam.importantDefinitions) && exam.importantDefinitions.length > 0) ||
      (Array.isArray(exam.keyTechnicalPoints) && exam.keyTechnicalPoints.length > 0) ||
      (Array.isArray(exam.importantDifferences) && exam.importantDifferences.length > 0) ||
      (Array.isArray(exam.frequentlyAskedQuestions) && exam.frequentlyAskedQuestions.length > 0);

    if (hasExam) {
      lines.push("## Exam Preparation Highlights");
      if (Array.isArray(exam.importantDefinitions) && exam.importantDefinitions.length > 0) {
        lines.push("### Key Definitions");
        for (const d of exam.importantDefinitions) {
          lines.push(`- ${String(d).trim()}`);
        }
        lines.push("");
      }
      if (Array.isArray(exam.keyTechnicalPoints) && exam.keyTechnicalPoints.length > 0) {
        lines.push("### Technical Takeaways");
        for (const t of exam.keyTechnicalPoints) {
          lines.push(`- ${String(t).trim()}`);
        }
        lines.push("");
      }
      if (Array.isArray(exam.importantDifferences) && exam.importantDifferences.length > 0) {
        lines.push("### Important Comparisons");
        for (const diff of exam.importantDifferences) {
          lines.push(`- ${String(diff).trim()}`);
        }
        lines.push("");
      }
      if (Array.isArray(exam.frequentlyAskedQuestions) && exam.frequentlyAskedQuestions.length > 0) {
        lines.push("### Review Questions");
        exam.frequentlyAskedQuestions.forEach((q, idx) => {
          lines.push(`${idx + 1}. ${String(q).trim()}`);
        });
        lines.push("");
      }
    }
  }

  // Practice Questions section
  const pq = Array.isArray(ragNote.practiceQuestions) ? ragNote.practiceQuestions : [];
  if (pq.length > 0) {
    lines.push("## Practice Questions & Solutions");
    pq.slice(0, 10).forEach((item, idx) => {
      if (!item?.question) return;
      lines.push(`${idx + 1}. **(${item.category || "concept"}) ${item.question.trim()}**`);
      if (item.answer) {
        lines.push(`   - **Answer:** ${item.answer.trim()}`);
      }
      if (item.explanation) {
        lines.push(`   - **Explanation:** ${item.explanation.trim()}`);
      }
    });
    lines.push("");
  }

  if (ragNote.conclusion) {
    lines.push("## Summary");
    lines.push(String(ragNote.conclusion).trim());
    lines.push("");
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export class RagNotesBridgeService {
  static async getHealth() {
    return fetchRagJson("/health", { method: "GET" }, 45000);
  }

  static async retrieveContext({ topic, query = "", k = 6 }) {
    const cleanTopic = String(topic || "").trim();
    if (!cleanTopic) {
      throw createBridgeError("Topic is required for RAG context retrieval.", 400);
    }
    return fetchRagJson(
      "/api/rag/retrieve",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: cleanTopic,
          query: String(query || cleanTopic).trim(),
          k,
        }),
      },
      45000
    );
  }

  static async listDocuments() {
    return fetchRagJson("/api/docs", { method: "GET" }, 10000);
  }

  static async reindexDocuments() {
    return fetchRagJson("/api/docs/reindex", { method: "POST" }, 90000);
  }

  static async deleteDocument(docName) {
    return fetchRagJson(`/api/docs/${encodeURIComponent(docName)}`, { method: "DELETE" }, 45000);
  }

  static async uploadDocument({ buffer, originalName, mimetype = "", overwrite = false }) {
    if (!buffer || buffer.length === 0) {
      throw createBridgeError("Uploaded file is empty.", 400);
    }

    const ext = path.extname(originalName || "").toLowerCase();
    const allowed = new Set([".pdf", ".docx", ".txt", ".md"]);
    if (!allowed.has(ext)) {
      throw createBridgeError("Unsupported format. Allowed formats: PDF, DOCX, TXT, Markdown (.md).", 400);
    }

    const form = new FormData();
    form.append("file", new Blob([buffer], { type: mimetype || "application/octet-stream" }), originalName);
    form.append("overwrite", overwrite ? "true" : "false");

    if (ext === ".pdf") {
      let pdfInfo;
      try {
        pdfInfo = await extractTextFromPdf(buffer);
      } catch (err) {
        throw createBridgeError(`Invalid or unreadable PDF file: ${err.message}`, 400);
      }

      if (!pdfInfo?.pages?.length) {
        throw createBridgeError(
          "No selectable text could be extracted from this PDF. Please upload a text-based PDF.",
          400
        );
      }

      const pageFormattedText = pdfInfo.pages
        .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
        .join("\n\n");

      form.append("extractedText", pageFormattedText);
      form.append("originalFormat", "pdf");
      form.append("pageCount", String(pdfInfo.pageCount || pdfInfo.pages.length));
    } else {
      form.append("originalFormat", ext.slice(1));
    }

    return fetchRagJson(
      "/api/docs/upload",
      {
        method: "POST",
        body: form,
      },
      90000
    );
  }

  static async generateNotes({
    topic,
    subject = "General",
    difficulty = "intermediate",
    depth = "standard",
    strictRag = false,
    unit = "",
  }) {
    const cleanTopic = String(topic || "").trim();
    if (cleanTopic.length < 2) {
      throw createBridgeError("Please enter a valid academic topic (at least 2 characters).", 400);
    }

    const level = mapDifficultyToRagLevel(difficulty);
    const validDepth = depth === "comprehensive" ? "comprehensive" : "standard";
    const cleanSubject = String(subject || "General").trim() || "General";

    const callRagGenerate = async (unitInstruction = "") => {
      const response = await fetchRagJson(
        "/api/notes/generate",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: cleanTopic,
            subject: cleanSubject,
            unit: unitInstruction || String(unit || "").trim(),
            level,
            depth: validDepth,
            strictRag: Boolean(strictRag),
            includeDiagrams: true,
            includeImages: false,
          }),
        },
        120000
      );
      return response?.data || null;
    };

    let ragData = await callRagGenerate();
    if (!ragData) {
      throw createBridgeError("RAG backend returned an empty notes payload.", 502);
    }

    const topicCheck = validateNotesTopicAlignment(ragData, cleanTopic);
    if (!topicCheck.ok) {
      const retryData = await callRagGenerate(
        `CRITICAL: Generate notes EXCLUSIVELY about "${cleanTopic}". Do NOT drift into unrelated topics.`
      );
      if (retryData) {
        const retryCheck = validateNotesTopicAlignment(retryData, cleanTopic);
        if (!retryCheck.ok) {
          throw createBridgeError(
            `Generated notes did not match the requested topic "${cleanTopic}" (${retryCheck.reason}).`,
            502
          );
        }
        ragData = retryData;
      }
    }

    const markdown = ragPayloadToMarkdown(ragData, cleanTopic);
    if (!markdown) {
      throw createBridgeError("Failed to format RAG-generated notes into Markdown.", 502);
    }

    return {
      notes: markdown,
      ragMetadata: {
        ragCoverage: ragData.ragCoverage || "insufficient",
        ragBackend: ragData.ragBackend || "",
        ragNotice: ragData.ragNotice || "",
        modelUsed: ragData.modelUsed || "",
        sources: Array.isArray(ragData.sources) ? ragData.sources : [],
        retrievedChunks: Array.isArray(ragData.retrievedChunks) ? ragData.retrievedChunks : [],
        wordCount: ragData.wordCount || 0,
        estimatedPages: ragData.estimatedPages || 1,
        strictRag: Boolean(ragData.strictRag),
      },
    };
  }
}
