import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import Document from "../models/Document.js";
import DocumentChunk from "../models/DocumentChunk.js";
import RAGChatSession from "../models/RAGChatSession.js";
import { localStore } from "../lib/localStore.js";
import {
  validatePermittedPdf,
  extractTextFromPdf,
  chunkPages,
  generateEmbedding,
  retrieveRelevantChunks,
  generateRAGAnswer,
  checkApiKeyStatus,
} from "../lib/ragEngine.js";

const router = Router();
router.use(requireAuth);

// Multer memory storage for PDF processing
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max PDF
  },
  fileFilter: (_req, file, cb) => {
    try {
      validatePermittedPdf(file);
      cb(null, true);
    } catch (err) {
      cb(err);
    }
  },
});

/**
 * 1. GET /api/rag/status
 * Returns current API key configuration status honestly and document count for user.
 */
router.get("/status", async (req, res) => {
  try {
    const apiKeyStatus = checkApiKeyStatus();
    let documentCount = 0;

    if (mongoose.connection.readyState === 1) {
      documentCount = await Document.countDocuments({ userId: req.userId });
    } else {
      documentCount = localStore.getDocuments(req.userId).length;
    }

    res.json({
      apiKeyStatus,
      documentCount,
      userId: req.userId,
    });
  } catch (err) {
    console.error("RAG status error:", err);
    res.status(500).json({ error: "Failed to load RAG status" });
  }
});

/**
 * 2. POST /api/rag/upload
 * Permitted PDF text extraction, page-aware chunking, embeddings, and MongoDB persistence.
 * Enforces document ownership.
 */
router.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No PDF file uploaded" });
    }

    // Validate permitted PDF material
    validatePermittedPdf(req.file);

    const originalName = req.file.originalname || "Course_Material.pdf";
    const fileSize = req.file.size;
    const filename = `${Date.now()}_${originalName.replace(/\s+/g, "_")}`;

    // Extract page-aware text
    const { pageCount, pages } = await extractTextFromPdf(req.file.buffer);

    if (!pages || pages.length === 0) {
      return res.status(400).json({
        error: "Unable to extract readable text from the uploaded PDF. Please ensure the document is not an image-only scan.",
      });
    }

    // 1. Create Document record in MongoDB (enforcing ownership by req.userId)
    let savedDoc = null;
    if (mongoose.connection.readyState === 1) {
      savedDoc = await Document.create({
        userId: req.userId,
        originalName,
        filename,
        fileSize,
        mimeType: "application/pdf",
        pageCount,
        chunkCount: 0,
        status: "processing",
      });
    } else {
      savedDoc = localStore.saveDocument({
        userId: req.userId,
        originalName,
        filename,
        fileSize,
        mimeType: "application/pdf",
        pageCount,
        chunkCount: 0,
      });
    }

    const docId = savedDoc._id || savedDoc.id;

    // 2. Perform page-aware chunking
    const rawChunks = chunkPages(pages, {
      chunkSize: 500,
      chunkOverlap: 100,
      documentId: docId,
      documentName: originalName,
      userId: req.userId,
    });

    // 3. Generate embeddings for each chunk
    const enrichedChunks = [];
    for (const chunk of rawChunks) {
      const { vector, provider } = await generateEmbedding(chunk.text);
      enrichedChunks.push({
        ...chunk,
        embedding: vector,
        embeddingProvider: provider,
      });
    }

    // 4. Persist chunks in MongoDB (enforcing ownership)
    if (mongoose.connection.readyState === 1) {
      if (enrichedChunks.length > 0) {
        await DocumentChunk.insertMany(enrichedChunks);
      }
      savedDoc.chunkCount = enrichedChunks.length;
      savedDoc.status = "ready";
      await savedDoc.save();
    } else {
      localStore.saveDocumentChunks(enrichedChunks);
      savedDoc.chunkCount = enrichedChunks.length;
      savedDoc.status = "ready";
    }

    res.status(201).json({
      document: savedDoc,
      pageCount,
      chunkCount: enrichedChunks.length,
      message: `Successfully processed "${originalName}" into ${enrichedChunks.length} page-aware semantic chunks.`,
    });
  } catch (err) {
    console.error("PDF upload error:", err);
    res.status(400).json({ error: err.message || "Failed to process PDF material" });
  }
});

/**
 * 3. GET /api/rag/documents
 * Lists user's permitted documents. Enforces document ownership.
 */
router.get("/documents", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const documents = await Document.find({ userId: req.userId }).sort({ createdAt: -1 });
      return res.json({ documents });
    }

    const documents = localStore.getDocuments(req.userId);
    res.json({ documents });
  } catch (err) {
    console.error("Get documents error:", err);
    res.status(500).json({ error: "Failed to load documents" });
  }
});

/**
 * 4. DELETE /api/rag/documents/:id
 * Deletes document and all associated chunks. Enforces document ownership.
 */
router.delete("/documents/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState === 1) {
      // Find document strictly ensuring userId matches
      const doc = await Document.findOne({ _id: id, userId: req.userId });
      if (!doc) {
        return res.status(404).json({ error: "Document not found or access denied" });
      }

      await Document.deleteOne({ _id: id, userId: req.userId });
      await DocumentChunk.deleteMany({ documentId: id, userId: req.userId });

      return res.json({ ok: true, deletedId: id });
    }

    const ok = localStore.deleteDocument(id, req.userId);
    if (!ok) {
      return res.status(404).json({ error: "Document not found or access denied" });
    }
    res.json({ ok: true, deletedId: id });
  } catch (err) {
    console.error("Delete document error:", err);
    res.status(500).json({ error: "Failed to delete document" });
  }
});

/**
 * 5. POST /api/rag/query
 * Semantic retrieval, LLM grounded answering, source citation validation,
 * access isolation enforcement, and honest abstention when evidence is insufficient.
 */
router.post("/query", async (req, res) => {
  try {
    const {
      query,
      sessionId = null,
      documentIds = [],
      topK = 4,
      minSimilarity = 0.12,
    } = req.body || {};

    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({ error: "query is required" });
    }

    const cleanQuery = query.trim();

    // 1. Fetch available chunks STRICTLY FOR req.userId (Enforcing access isolation)
    const chunkFilter = { userId: req.userId };
    if (Array.isArray(documentIds) && documentIds.length > 0) {
      chunkFilter.documentId = { $in: documentIds };
    }

    let userChunks = [];
    let userDocs = [];

    if (mongoose.connection.readyState === 1) {
      userChunks = await DocumentChunk.find(chunkFilter);
      userDocs = await Document.find({ userId: req.userId }).select({ originalName: 1 });
    } else {
      userChunks = localStore.getDocumentChunks(req.userId);
      userDocs = localStore.getDocuments(req.userId);
    }

    const docNames = userDocs.map((d) => d.originalName);

    // 2. Perform semantic retrieval
    const retrievedChunks = await retrieveRelevantChunks({
      query: cleanQuery,
      chunks: userChunks,
      topK: Number(topK) || 4,
      minSimilarity: Number(minSimilarity) || 0.12,
    });

    // 3. Generate grounded RAG answer or abstain honestly
    const ragResult = await generateRAGAnswer({
      query: cleanQuery,
      retrievedChunks,
      documentNames: docNames,
      userId: req.userId,
    });

    // 4. Persist in RAGChatSession
    let currentSession = null;
    const userMsg = { role: "user", content: cleanQuery, ts: new Date() };
    const botMsg = {
      role: "assistant",
      content: ragResult.content,
      citations: ragResult.validatedCitations,
      retrievedChunks: ragResult.retrievedChunks.map((c) => ({
        chunkId: c.chunkId,
        documentName: c.documentName,
        pageNumber: c.pageNumber,
        similarityScore: c.similarityScore,
        snippet: c.snippet,
      })),
      abstained: ragResult.abstained,
      abstentionReason: ragResult.abstentionReason,
      engineUsed: ragResult.engineUsed,
      fromGeneralKnowledge: ragResult.fromGeneralKnowledge || false,
      ts: new Date(),
    };

    if (mongoose.connection.readyState === 1) {
      if (sessionId) {
        currentSession = await RAGChatSession.findOne({ _id: sessionId, userId: req.userId });
      }
      if (!currentSession) {
        currentSession = await RAGChatSession.create({
          userId: req.userId,
          title: cleanQuery.slice(0, 40) + (cleanQuery.length > 40 ? "…" : ""),
          documentIds: userDocs.map((d) => d._id),
          messages: [userMsg, botMsg],
        });
      } else {
        currentSession.messages.push(userMsg, botMsg);
        await currentSession.save();
      }
    } else {
      if (sessionId) {
        currentSession = localStore.getRAGSession(sessionId, req.userId);
      }
      if (!currentSession) {
        currentSession = localStore.saveRAGSession({
          userId: req.userId,
          title: cleanQuery.slice(0, 40) + (cleanQuery.length > 40 ? "…" : ""),
          documentIds: userDocs.map((d) => d.id),
        });
      }
      localStore.addRAGMessage(currentSession._id || currentSession.id, userMsg);
      localStore.addRAGMessage(currentSession._id || currentSession.id, botMsg);
    }

    res.json({
      answer: ragResult.content,
      citations: ragResult.citations,
      validatedCitations: ragResult.validatedCitations,
      isValidAllCitations: ragResult.isValidAllCitations,
      retrievedChunks: ragResult.retrievedChunks,
      abstained: ragResult.abstained,
      abstentionReason: ragResult.abstentionReason,
      engineUsed: ragResult.engineUsed,
      apiKeyStatus: ragResult.apiKeyStatus,
      fromGeneralKnowledge: ragResult.fromGeneralKnowledge || false,
      sessionId: currentSession._id || currentSession.id,
    });
  } catch (err) {
    console.error("RAG query error:", err);
    res.status(500).json({ error: err.message || "Failed to process RAG query" });
  }
});

/**
 * 6. GET /api/rag/sessions
 * Lists user's RAG chat sessions.
 */
router.get("/sessions", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const sessions = await RAGChatSession.find({ userId: req.userId })
        .sort({ updatedAt: -1 })
        .select({ title: 1, updatedAt: 1, createdAt: 1, "messages.length": 1 });
      return res.json({ sessions });
    }

    const sessions = localStore.getRAGSessions(req.userId);
    res.json({ sessions });
  } catch (err) {
    console.error("Get RAG sessions error:", err);
    res.status(500).json({ error: "Failed to load sessions" });
  }
});

/**
 * 7. GET /api/rag/sessions/:id
 * Retrieves full session details with messages, citations, and chunks.
 */
router.get("/sessions/:id", async (req, res) => {
  try {
    const { id } = req.params;
    let session = null;

    if (mongoose.connection.readyState === 1) {
      session = await RAGChatSession.findOne({ _id: id, userId: req.userId });
    } else {
      session = localStore.getRAGSession(id, req.userId);
    }

    if (!session) {
      return res.status(404).json({ error: "Session not found" });
    }

    res.json({ session });
  } catch (err) {
    console.error("Get single RAG session error:", err);
    res.status(500).json({ error: "Failed to load session details" });
  }
});

/**
 * 8. DELETE /api/rag/sessions/:id
 */
router.delete("/sessions/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState === 1) {
      const deleted = await RAGChatSession.findOneAndDelete({ _id: id, userId: req.userId });
      if (!deleted) return res.status(404).json({ error: "Session not found" });
      return res.json({ ok: true, deletedId: id });
    }

    const ok = localStore.deleteRAGSession(id, req.userId);
    if (!ok) return res.status(404).json({ error: "Session not found" });
    res.json({ ok: true, deletedId: id });
  } catch (err) {
    console.error("Delete RAG session error:", err);
    res.status(500).json({ error: "Failed to delete session" });
  }
});

export default router;
