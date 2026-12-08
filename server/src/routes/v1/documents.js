import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { requireAuth } from "../../middleware/auth.js";
import { requireEntitlement } from "../../middleware/entitlements.js";
import Document from "../../models/Document.js";
import DocumentChunk from "../../models/DocumentChunk.js";
import { localStore } from "../../lib/localStore.js";
import {
  validatePermittedPdf,
  extractTextFromPdf,
  chunkPages,
  generateEmbedding,
} from "../../lib/ragEngine.js";

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB max
  fileFilter: (_req, file, cb) => {
    try {
      validatePermittedPdf(file);
      cb(null, true);
    } catch (err) {
      cb(err);
    }
  },
});

// GET /api/v1/documents - List uploaded documents for user
router.get("/", async (req, res) => {
  try {
    let docs = [];
    if (mongoose.connection.readyState === 1) {
      docs = await Document.find({ userId: req.userId }).sort({ createdAt: -1 }).lean();
    } else {
      docs = localStore.getDocuments(req.userId);
    }
    res.json({ documents: docs });
  } catch (err) {
    console.error("GET /documents error:", err);
    res.status(500).json({ error: "Failed to list documents" });
  }
});

// POST /api/v1/documents/upload - Ingest PDF, extract text, chunk, embed
router.post("/upload", requireEntitlement("documentUploads"), upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No PDF file provided" });
    }

    const { originalname, size, mimetype, buffer } = req.file;

    // 1. Text extraction
    const extractionResult = await extractTextFromPdf(buffer);
    const { pages, totalPages, isScannedLikely } = extractionResult;

    if (isScannedLikely && (!pages || pages.length === 0)) {
      return res.status(422).json({
        error: "Document contains no extractable digital text. Scanned document OCR is not supported. Please upload a searchable PDF.",
      });
    }

    // 2. Meaningful Chunking
    const chunks = chunkPages(pages, { maxWords: 250, overlapWords: 40 });
    if (!chunks.length) {
      return res.status(422).json({ error: "No valid text content found to index" });
    }

    // 3. Document record creation
    const docId = new mongoose.Types.ObjectId();
    const docData = {
      _id: docId,
      userId: req.userId,
      originalName: originalname,
      filename: `${Date.now()}_${originalname.replace(/\s+/g, "_")}`,
      fileSize: size,
      mimeType: mimetype,
      pageCount: totalPages,
      chunkCount: chunks.length,
      status: "ready",
    };

    if (mongoose.connection.readyState === 1) {
      await Document.create(docData);
    } else {
      localStore.saveDocument(docData);
    }

    // 4. Generate embeddings and save chunks
    const chunkDocs = [];
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const embedding = await generateEmbedding(c.text);
      chunkDocs.push({
        _id: new mongoose.Types.ObjectId(),
        userId: req.userId,
        documentId: docId,
        documentName: originalname,
        pageNumber: c.pageNumber,
        chunkIndex: i,
        text: c.text,
        embedding,
        wordCount: c.wordCount,
      });
    }

    if (mongoose.connection.readyState === 1) {
      await DocumentChunk.insertMany(chunkDocs);
    } else {
      localStore.saveChunks(chunkDocs);
    }

    await req.consumeEntitlement?.();

    res.status(201).json({
      success: true,
      document: docData,
      chunksIndexed: chunkDocs.length,
      pagesIndexed: totalPages,
    });
  } catch (err) {
    console.error("POST /documents/upload error:", err);
    res.status(500).json({ error: err.message || "Failed to process and index PDF" });
  }
});

// DELETE /api/v1/documents/:id - Deletes document and all its chunks
router.delete("/:id", async (req, res) => {
  try {
    const docId = req.params.id;
    if (mongoose.connection.readyState === 1) {
      await Document.deleteOne({ _id: docId, userId: req.userId });
      await DocumentChunk.deleteMany({ documentId: docId, userId: req.userId });
    } else {
      localStore.deleteDocument(docId, req.userId);
    }
    res.json({ success: true, message: "Document and vector chunks deleted" });
  } catch (err) {
    console.error("DELETE /documents/:id error:", err);
    res.status(500).json({ error: "Failed to delete document" });
  }
});

export default router;
