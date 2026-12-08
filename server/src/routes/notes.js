import { Router } from "express";
import mongoose from "mongoose";
import multer from "multer";
import User from "../models/User.js";
import { requireAuth, requireAdmin, isUserAdmin } from "../middleware/auth.js";
import { requireEntitlement } from "../middleware/entitlements.js";
import { localStore } from "../lib/localStore.js";
import { RagNotesBridgeService } from "../services/ragNotesBridgeService.js";
import Note from "../models/Note.js";

const router = Router();
router.use(requireAuth);

const kbUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

// ============================================================================
// KNOWLEDGE BASE MANAGEMENT ROUTES (Admin-protected writes, authenticated read)
// ============================================================================

// POST /api/notes/rag/retrieve - Retrieve relevant KB chunks for a topic
router.post("/rag/retrieve", async (req, res) => {
  try {
    const { topic, query, k = 6 } = req.body || {};
    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return res.status(400).json({ error: "Please enter a topic for retrieval." });
    }
    const result = await RagNotesBridgeService.retrieveContext({
      topic: topic.trim(),
      query: query ? String(query).trim() : undefined,
      k,
    });
    res.json(result);
  } catch (err) {
    res.status(err.statusCode || 502).json({
      error: err.message || "RAG context retrieval failed.",
    });
  }
});

// GET /api/notes/kb/status - RAG engine status & indexed knowledge sources
router.get("/kb/status", async (req, res) => {
  try {
    let user = null;
    if (mongoose.connection.readyState === 1) {
      user = await User.findById(req.userId).select({ email: 1, role: 1 }).lean();
    } else {
      user = localStore.getUserById(req.userId);
    }

    const isAdmin = isUserAdmin(user);
    try {
      const health = await RagNotesBridgeService.getHealth();
      return res.json({
        available: true,
        isAdmin,
        ragBackend: health.ragBackend || "tfidf-fallback",
        indexedChunks: health.indexedChunks || 0,
        documents: Array.isArray(health.documents) ? health.documents : [],
        textModels: health.textModels || [],
        geminiConfigured: Boolean(health.geminiConfigured),
      });
    } catch (err) {
      return res.json({
        available: false,
        isAdmin,
        error: err.message || "RAG service is currently unavailable.",
        documents: [],
        indexedChunks: 0,
      });
    }
  } catch (err) {
    console.error("KB status error:", err);
    res.status(500).json({ error: "Failed to inspect RAG knowledge base status" });
  }
});

// POST /api/notes/kb/upload - Admin only: ingest PDF, DOCX, TXT, or Markdown
router.post("/kb/upload", requireAdmin, kbUpload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Please attach a PDF, DOCX, TXT, or Markdown file." });
    }
    const overwrite = String(req.body?.overwrite || "").toLowerCase() === "true";
    const result = await RagNotesBridgeService.uploadDocument({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      overwrite,
    });
    res.status(201).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    res.status(status).json({ error: err.message || "Failed to ingest knowledge document." });
  }
});

// POST /api/notes/kb/reindex - Admin only: rebuild RAG index
router.post("/kb/reindex", requireAdmin, async (_req, res) => {
  try {
    const result = await RagNotesBridgeService.reindexDocuments();
    res.json(result);
  } catch (err) {
    res.status(err.statusCode || 502).json({ error: err.message || "Failed to reindex knowledge base." });
  }
});

// DELETE /api/notes/kb/:filename - Admin only: safely delete document & reindex
router.delete("/kb/:filename", requireAdmin, async (req, res) => {
  try {
    const result = await RagNotesBridgeService.deleteDocument(req.params.filename);
    res.json(result);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message || "Failed to remove knowledge source." });
  }
});

// GET /api/notes - list notes with optional search, noteType, videoId filter
router.get("/", async (req, res) => {
  try {
    const { q, noteType, videoId, subject, difficulty } = req.query;
    const filter = { userId: req.userId };

    if (noteType) {
      filter.noteType = String(noteType);
    }
    if (videoId) {
      filter.videoId = String(videoId);
    }
    if (subject && subject !== "All") {
      filter.subject = String(subject);
    }
    if (difficulty && difficulty !== "All") {
      filter.difficulty = String(difficulty);
    }
    if (q && typeof q === "string" && q.trim()) {
      const term = q.trim();
      filter.$or = [
        { topic: { $regex: term, $options: "i" } },
        { content: { $regex: term, $options: "i" } },
        { videoTitle: { $regex: term, $options: "i" } },
        { tags: { $in: [new RegExp(term, "i")] } },
      ];
    }

    const notes = await Note.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100);

    res.json({ notes });
  } catch (e) {
    console.error("Error fetching notes:", e);
    res.status(500).json({ error: "Failed to load notes" });
  }
});

// GET /api/notes/:id - get specific note
router.get("/:id", async (req, res) => {
  try {
    const note = await Note.findOne({ _id: req.params.id, userId: req.userId });
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.json({ note });
  } catch (e) {
    console.error("Error fetching note:", e);
    res.status(500).json({ error: "Failed to load note" });
  }
});

// POST /api/notes - create or upsert note (e.g. for personal video notes)
router.post("/", async (req, res) => {
  try {
    const {
      topic,
      content,
      subject = "General",
      difficulty = "intermediate",
      summary = "",
      noteType = "ai_generated",
      videoId = null,
      videoTitle = "",
      diagramData = null,
      tags = [],
      ragCoverage = "",
      ragBackend = "",
      ragNotice = "",
      modelUsed = "",
      sources = [],
      retrievedChunks = [],
    } = req.body || {};

    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return res.status(400).json({ error: "Topic title is required" });
    }

    // Upsert behavior if it's a personal video note with a videoId
    if (noteType === "personal_video" && videoId) {
      const existing = await Note.findOne({ userId: req.userId, videoId: String(videoId) });
      if (existing) {
        existing.topic = topic.trim();
        existing.content = content || "";
        existing.videoTitle = videoTitle || existing.videoTitle;
        if (diagramData !== undefined) existing.diagramData = diagramData;
        if (summary) existing.summary = summary;
        if (subject) existing.subject = subject;
        if (difficulty) existing.difficulty = difficulty;
        if (tags && Array.isArray(tags)) existing.tags = tags;
        await existing.save();
        return res.json({ note: existing, upserted: true });
      }
    }

    const newNote = await Note.create({
      userId: req.userId,
      topic: topic.trim(),
      content: content || "",
      subject: subject || "General",
      difficulty: ["beginner", "intermediate", "advanced"].includes(difficulty)
        ? difficulty
        : "intermediate",
      summary: summary || "",
      noteType: noteType === "personal_video" ? "personal_video" : "ai_generated",
      videoId: videoId ? String(videoId) : null,
      videoTitle: videoTitle || "",
      diagramData: diagramData || null,
      tags: Array.isArray(tags) ? tags : [],
      ragCoverage: ragCoverage || "",
      ragBackend: ragBackend || "",
      ragNotice: ragNotice || "",
      modelUsed: modelUsed || "",
      sources: Array.isArray(sources) ? sources : [],
      retrievedChunks: Array.isArray(retrievedChunks) ? retrievedChunks : [],
    });

    res.status(201).json({ note: newNote });
  } catch (e) {
    console.error("Error saving note:", e);
    res.status(500).json({ error: e.message || "Failed to save note" });
  }
});

// PUT /api/notes/:id - update existing note
router.put("/:id", async (req, res) => {
  try {
    const {
      topic,
      content,
      subject,
      difficulty,
      summary,
      diagramData,
      tags,
      bookmarked,
    } = req.body || {};

    const note = await Note.findOne({ _id: req.params.id, userId: req.userId });
    if (!note) return res.status(404).json({ error: "Note not found" });

    if (topic !== undefined) note.topic = String(topic).trim();
    if (content !== undefined) note.content = String(content);
    if (subject !== undefined) note.subject = String(subject).trim();
    if (difficulty !== undefined && ["beginner", "intermediate", "advanced"].includes(difficulty)) {
      note.difficulty = difficulty;
    }
    if (summary !== undefined) note.summary = String(summary);
    if (diagramData !== undefined) note.diagramData = diagramData;
    if (tags !== undefined && Array.isArray(tags)) note.tags = tags;
    if (bookmarked !== undefined) note.bookmarked = Boolean(bookmarked);

    await note.save();
    res.json({ note });
  } catch (e) {
    console.error("Error updating note:", e);
    res.status(500).json({ error: e.message || "Failed to update note" });
  }
});

// PATCH /api/notes/:id/bookmark - toggle bookmark
router.patch("/:id/bookmark", async (req, res) => {
  try {
    const { bookmarked } = req.body || {};
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: { bookmarked: Boolean(bookmarked) } },
      { new: true }
    );
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.json({ note });
  } catch (e) {
    console.error("Error updating bookmark:", e);
    res.status(500).json({ error: "Failed to update bookmark" });
  }
});

// DELETE /api/notes/:id - delete note
router.delete("/:id", async (req, res) => {
  try {
    const r = await Note.deleteOne({ _id: req.params.id, userId: req.userId });
    if (!r.deletedCount) return res.status(404).json({ error: "Note not found" });
    res.json({ ok: true, message: "Note deleted successfully" });
  } catch (e) {
    console.error("Error deleting note:", e);
    res.status(500).json({ error: "Failed to delete note" });
  }
});

// POST /api/notes/generate - AI Note Generation powered by the integrated RAG backend
router.post("/generate", requireEntitlement("aiNotes"), async (req, res) => {
  try {
    const {
      topic,
      subject = "General",
      difficulty = "intermediate",
      depth = "standard",
      strictRag = false,
      unit = "",
      save = false,
    } = req.body || {};

    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return res.status(400).json({ error: "Please enter a topic to generate notes." });
    }

    const cleanTopic = topic.trim();
    const cleanSubject = (subject || "General").trim();
    const cleanDiff = ["beginner", "intermediate", "advanced"].includes(difficulty)
      ? difficulty
      : "intermediate";

    const { notes: text, ragMetadata } = await RagNotesBridgeService.generateNotes({
      topic: cleanTopic,
      subject: cleanSubject,
      difficulty: cleanDiff,
      depth,
      strictRag: Boolean(strictRag),
      unit: typeof unit === "string" ? unit.trim() : "",
    });

    if (!text || !text.trim()) {
      return res.status(502).json({ error: "RAG pipeline returned empty notes content." });
    }

    let savedNote = null;
    if (save && mongoose.connection.readyState === 1) {
      savedNote = await Note.create({
        userId: req.userId,
        topic: cleanTopic,
        subject: cleanSubject,
        difficulty: cleanDiff,
        content: text,
        noteType: "ai_generated",
        summary: `RAG-grounded notes on ${cleanTopic} (${cleanDiff})`,
        ragCoverage: ragMetadata.ragCoverage,
        ragBackend: ragMetadata.ragBackend,
        ragNotice: ragMetadata.ragNotice,
        modelUsed: ragMetadata.modelUsed,
        sources: ragMetadata.sources,
        retrievedChunks: ragMetadata.retrievedChunks,
      });
    }

    await req.consumeEntitlement?.();

    res.json({
      notes: text,
      note: savedNote,
      topic: cleanTopic,
      subject: cleanSubject,
      difficulty: cleanDiff,
      ...ragMetadata,
    });
  } catch (e) {
    console.error("Error generating RAG notes:", e);
    const status = e.statusCode || 502;
    res.status(status).json({
      error: e.message || "Notes generation via RAG backend failed. Please verify the RAG service and try again.",
    });
  }
});

export default router;
