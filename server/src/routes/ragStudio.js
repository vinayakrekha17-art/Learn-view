import path from "node:path";
import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { requireAuth, isUserAdmin } from "../middleware/auth.js";
import { requireEntitlement } from "../middleware/entitlements.js";
import User from "../models/User.js";
import { localStore } from "../lib/localStore.js";
import { extractTextFromPdf } from "../lib/ragEngine.js";

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function getRagBaseUrl() {
  return (process.env.RAG_SERVICE_URL || "http://127.0.0.1:8001").replace(/\/+$/, "");
}

async function resolveUserHeaders(req) {
  let isAdmin = false;
  try {
    let user = null;
    if (mongoose.connection.readyState === 1) {
      user = await User.findById(req.userId).select({ email: 1, role: 1 }).lean();
    } else {
      user = localStore.getUserById(req.userId);
    }
    isAdmin = isUserAdmin(user);
  } catch {
    isAdmin = false;
  }
  return {
    "X-LearnView-User-Id": String(req.userId || ""),
    "X-LearnView-Is-Admin": isAdmin ? "true" : "false",
  };
}

async function forwardJson(req, res, targetPath, options = {}, timeoutMs = 60000, hooks = {}) {
  const userHeaders = await resolveUserHeaders(req);
  const url = `${getRagBaseUrl()}${targetPath}`;
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...userHeaders,
        ...(options.headers || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (response.ok && typeof hooks.onSuccess === "function") {
      await hooks.onSuccess().catch(() => {});
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = await response.json().catch(() => ({}));
      return res.status(response.status).json(data);
    }
    const text = await response.text().catch(() => "");
    return res.status(response.status).send(text);
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    return res.status(503).json({
      success: false,
      detail: isTimeout
        ? `RAG service timed out after ${Math.round(timeoutMs / 1000)}s.`
        : "RAG service is currently unavailable. Please ensure all LearnView services are running.",
    });
  }
}

router.get("/health", (req, res) => forwardJson(req, res, "/api/health", { method: "GET" }, 45000));

router.get("/docs", (req, res) => forwardJson(req, res, "/api/docs", { method: "GET" }, 45000));

router.post("/docs/reindex", (req, res) =>
  forwardJson(req, res, "/api/docs/reindex", { method: "POST" }, 90000)
);

router.post("/docs/upload", requireEntitlement("documentUploads"), upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ detail: "Please choose a .md, .txt, .docx, or .pdf file to upload." });
    }
    const originalName = req.file.originalname || "study_material.md";
    const ext = path.extname(originalName).toLowerCase();
    if (![".md", ".txt", ".docx", ".pdf"].includes(ext)) {
      return res.status(400).json({ detail: "Only .md, .txt, .docx, and .pdf study files are supported." });
    }

    const form = new FormData();
    form.append(
      "file",
      new Blob([req.file.buffer], { type: req.file.mimetype || "application/octet-stream" }),
      originalName
    );
    form.append("overwrite", req.body?.overwrite === "true" ? "true" : "false");

    if (ext === ".pdf") {
      let pdfInfo;
      try {
        pdfInfo = await extractTextFromPdf(req.file.buffer);
      } catch (err) {
        return res.status(400).json({ detail: `Invalid or unreadable PDF: ${err.message}` });
      }
      if (!pdfInfo?.pages?.length) {
        return res.status(400).json({
          detail: "No selectable text found in PDF. Please upload a text-based PDF.",
        });
      }
      const pageFormattedText = pdfInfo.pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join("\n\n");
      form.append("extractedText", pageFormattedText);
      form.append("originalFormat", "pdf");
      form.append("pageCount", String(pdfInfo.pageCount || pdfInfo.pages.length));
    } else {
      form.append("originalFormat", ext.slice(1));
    }

    return forwardJson(
      req,
      res,
      "/api/docs/upload",
      {
        method: "POST",
        body: form,
      },
      90000,
      { onSuccess: () => req.consumeEntitlement?.() }
    );
  } catch (err) {
    return res.status(500).json({ detail: err.message || "Document upload failed." });
  }
});

router.delete("/docs/:docName", (req, res) =>
  forwardJson(req, res, `/api/docs/${encodeURIComponent(req.params.docName)}`, { method: "DELETE" }, 45000)
);

router.get("/notes", (req, res) => forwardJson(req, res, "/api/notes", { method: "GET" }, 15000));

router.get("/notes/:noteId", (req, res) =>
  forwardJson(req, res, `/api/notes/${encodeURIComponent(req.params.noteId)}`, { method: "GET" }, 15000)
);

router.put("/notes/:noteId", (req, res) =>
  forwardJson(
    req,
    res,
    `/api/notes/${encodeURIComponent(req.params.noteId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body || {}),
    },
    30000
  )
);

router.delete("/notes/:noteId", (req, res) =>
  forwardJson(req, res, `/api/notes/${encodeURIComponent(req.params.noteId)}`, { method: "DELETE" }, 15000)
);

router.post("/notes/generate", requireEntitlement("aiNotes"), (req, res) =>
  forwardJson(
    req,
    res,
    "/api/notes/generate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body || {}),
    },
    180000,
    { onSuccess: () => req.consumeEntitlement?.() }
  )
);

router.post("/notes/generate-stream", requireEntitlement("aiNotes"), async (req, res) => {
  const userHeaders = await resolveUserHeaders(req);
  const controller = new AbortController();
  req.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const response = await fetch(`${getRagBaseUrl()}/api/notes/generate-stream`, {
      method: "POST",
      headers: {
        ...userHeaders,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(req.body || {}),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      const errJson = await response.json().catch(() => ({}));
      return res.status(response.status || 502).json({
        detail: errJson.detail || "Failed to start RAG notes stream.",
      });
    }

    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    let sawDoneEvent = false;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        const text = decoder.decode(value, { stream: true });
        if (text.includes("event: complete") || text.includes('"note"')) {
          sawDoneEvent = true;
        }
        res.write(Buffer.from(value));
      }
    }
    if (sawDoneEvent) {
      await req.consumeEntitlement?.().catch(() => {});
    }
    res.end();
  } catch (err) {
    if (controller.signal.aborted) return;
    if (!res.headersSent) {
      res.status(503).json({
        detail: "RAG streaming service is unavailable. Please ensure the LearnView RAG backend is running.",
      });
    } else {
      res.write(`event: error\ndata: ${JSON.stringify({ success: false, message: err.message })}\n\n`);
      res.end();
    }
  }
});

router.post("/notes/:noteId/regenerate-section", (req, res) =>
  forwardJson(
    req,
    res,
    `/api/notes/${encodeURIComponent(req.params.noteId)}/regenerate-section`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body || {}),
    },
    120000
  )
);

router.post("/notes/:noteId/regenerate-diagram", (req, res) =>
  forwardJson(
    req,
    res,
    `/api/notes/${encodeURIComponent(req.params.noteId)}/regenerate-diagram`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body || {}),
    },
    90000
  )
);

router.post("/notes/:noteId/regenerate-image", (req, res) =>
  forwardJson(
    req,
    res,
    `/api/notes/${encodeURIComponent(req.params.noteId)}/regenerate-image`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body || {}),
    },
    90000
  )
);

router.get("/generated/notes/:filename", async (req, res) => {
  const safeName = path.basename(req.params.filename || "");
  if (!safeName) return res.status(400).end();
  try {
    const response = await fetch(`${getRagBaseUrl()}/generated/notes/${encodeURIComponent(safeName)}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return res.status(response.status).end();
    const ct = response.headers.get("content-type");
    if (ct) res.setHeader("Content-Type", ct);
    const buf = Buffer.from(await response.arrayBuffer());
    return res.send(buf);
  } catch {
    return res.status(503).end();
  }
});

export default router;
