import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../../middleware/auth.js";
import { requireEntitlement } from "../../middleware/entitlements.js";
import Document from "../../models/Document.js";
import DocumentChunk from "../../models/DocumentChunk.js";
import RAGChatSession from "../../models/RAGChatSession.js";
import ChatSession from "../../models/ChatSession.js";
import LearningResource from "../../models/LearningResource.js";
import UserFeedback from "../../models/UserFeedback.js";
import { localStore } from "../../lib/localStore.js";
import { completeAI } from "../../lib/ai.js";
import {
  retrieveRelevantChunks,
  generateRAGAnswer,
  checkApiKeyStatus,
} from "../../lib/ragEngine.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/chat/status - Returns configuration and document count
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
    console.error("GET /chat/status error:", err);
    res.status(500).json({ error: "Failed to get chat status" });
  }
});

// POST /api/v1/chat/query & POST /api/v1/chat - Source-grounded RAG Q&A or Direct Gemini Tutor
const handleChatQuery = async (req, res) => {
  try {
    const { question, message, sessionId = null, documentId = null } = req.body || {};
    const textQuery = (question || message || "").trim();
    if (!textQuery) {
      return res.status(400).json({ error: "Question or message is required" });
    }

    const trimmedQuestion = textQuery;

    // If NO documentId is selected, the student is asking a direct AI tutor question!
    if (!documentId) {
      let session = null;
      if (sessionId) {
        session = await RAGChatSession.findOne({ _id: sessionId, userId: req.userId });
        if (!session) {
          session = await ChatSession.findOne({ _id: sessionId, userId: req.userId });
        }
      }
      if (!session) {
        session = new RAGChatSession({
          userId: req.userId,
          title: trimmedQuestion.slice(0, 45) + (trimmedQuestion.length > 45 ? "..." : ""),
          messages: [],
        });
      }

      const history = (session.messages || [])
        .slice(-10)
        .map((m) => `${m.role === "assistant" ? "Assistant" : "Student"}: ${m.content}`)
        .join("\n");

      const prompt = history
        ? `Conversation history:\n${history}\n\nStudent question:\n${trimmedQuestion}`
        : trimmedQuestion;

      const aiReply = await completeAI({
        system:
          "You are an expert academic and technical AI study tutor powered by Google Gemini. Provide clear, accurate, in-depth, and well-structured educational answers. Use clean Markdown with headers (###), bullet points, bold emphasis, and formatted code blocks (with language identifiers like ```python, ```java, ```sql, etc.) for programming questions. Answer follow-up questions contextually using the conversation history. Avoid repeating the same answer unnecessarily, avoid generic filler, and never invent fake book citations.",
        user: prompt,
      });

      session.messages.push({
        role: "user",
        content: trimmedQuestion,
        ts: new Date(),
      });
      session.messages.push({
        role: "assistant",
        content: aiReply,
        citations: [],
        isGrounded: false,
        evidenceStatus: "general_knowledge",
        ts: new Date(),
      });

      if (mongoose.connection.readyState === 1) {
        await session.save();
      } else {
        localStore.saveRAGSession(session);
      }

      await req.consumeEntitlement?.();

      return res.json({
        sessionId: session._id,
        answer: aiReply,
        reply: aiReply,
        citations: [],
        isGrounded: false,
        evidenceStatus: "general_knowledge",
        relatedResources: [],
      });
    }

    // 1. Fetch authorized chunks for this student
    let chunks = [];
    let docNames = [];
    if (mongoose.connection.readyState === 1) {
      const filter = { userId: req.userId };
      if (documentId) {
        filter.documentId = documentId;
        const doc = await Document.findOne({ _id: documentId, userId: req.userId }).lean();
        if (doc?.originalName) docNames.push(doc.originalName);
      }
      chunks = await DocumentChunk.find(filter).lean();
    } else {
      chunks = localStore.getChunks(req.userId, documentId);
    }

    // 2. Retrieve top relevant chunks using semantic cosine similarity
    const retrieved = await retrieveRelevantChunks({
      question: trimmedQuestion,
      chunks,
      topK: 4,
      minSimilarity: 0.15,
      userId: req.userId,
    });

    // 3. Load or initialize session for conversation context
    let session = null;
    if (sessionId) {
      session = await RAGChatSession.findOne({ _id: sessionId, userId: req.userId });
      if (!session) {
        session = await ChatSession.findOne({ _id: sessionId, userId: req.userId });
      }
    }
    if (!session) {
      session = new RAGChatSession({
        userId: req.userId,
        title: trimmedQuestion.slice(0, 45) + (trimmedQuestion.length > 45 ? "..." : ""),
        messages: [],
      });
    }

    const convHistory = (session.messages || []).slice(-8);

    // 4. Generate grounded answer via configured LLM with conversation history
    const ragResult = await generateRAGAnswer({
      question: trimmedQuestion,
      retrievedChunks: retrieved,
      conversationHistory: convHistory,
      documentNames: docNames,
      userId: req.userId,
    });

    // 5. Find any related verified learning resources matching topic/subject keywords
    let relatedResources = [];
    try {
      const queryWords = trimmedQuestion.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      if (queryWords.length > 0) {
        relatedResources = await LearningResource.find({
          isVerified: true,
          $or: [
            { topic: { $regex: queryWords.join("|"), $options: "i" } },
            { subject: { $regex: queryWords.join("|"), $options: "i" } },
            { title: { $regex: queryWords.join("|"), $options: "i" } },
          ],
        })
          .limit(3)
          .lean();
      }
    } catch {
      // ignore
    }

    session.messages.push({
      role: "user",
      content: trimmedQuestion,
      ts: new Date(),
    });

    session.messages.push({
      role: "assistant",
      content: ragResult.answer,
      citations: ragResult.citations,
      isGrounded: ragResult.isGrounded,
      evidenceStatus: ragResult.evidenceStatus,
      ts: new Date(),
    });

    if (mongoose.connection.readyState === 1) {
      await session.save();
    } else {
      localStore.saveRAGSession(session);
    }

    await req.consumeEntitlement?.();

    res.json({
      sessionId: session._id,
      answer: ragResult.answer,
      reply: ragResult.answer,
      citations: ragResult.citations,
      isGrounded: ragResult.isGrounded,
      evidenceStatus: ragResult.evidenceStatus,
      requiresOCR: ragResult.requiresOCR || false,
      relatedResources: relatedResources.map(r => ({
        id: r._id,
        title: r.title,
        subject: r.subject,
        topic: r.topic,
        verifiedUrl: r.verifiedUrl,
        resourceType: r.resourceType,
        difficulty: r.difficulty,
      })),
    });
  } catch (err) {
    console.error("POST /chat/query error:", err);
    res.status(500).json({ error: err.message || "Failed to process question" });
  }
};

router.post("/query", requireEntitlement("aiChat"), handleChatQuery);
router.post("/", requireEntitlement("aiChat"), handleChatQuery);

// POST /api/v1/chat/feedback - Helpful or Not Helpful rating
router.post("/feedback", async (req, res) => {
  try {
    const { sessionId, isHelpful, comment } = req.body || {};
    const feedback = await UserFeedback.create({
      userId: req.userId,
      interactionType: "chat",
      targetId: sessionId || null,
      isHelpful: !!isHelpful,
      comment: comment || "",
    });
    res.status(201).json({ success: true, feedback });
  } catch (err) {
    console.error("POST /chat/feedback error:", err);
    res.status(400).json({ error: "Failed to record feedback" });
  }
});

// POST /api/v1/chat/report - Report incorrect answer
router.post("/report", async (req, res) => {
  try {
    const { sessionId, query, answer, reportReason } = req.body || {};
    const feedback = await UserFeedback.create({
      userId: req.userId,
      interactionType: "chat",
      targetId: sessionId || null,
      isHelpful: false,
      reportedIncorrect: true,
      comment: reportReason || "Reported incorrect answer",
      metadata: { query, answer },
    });
    res.status(201).json({ success: true, message: "Report logged for review", feedbackId: feedback._id });
  } catch (err) {
    console.error("POST /chat/report error:", err);
    res.status(400).json({ error: "Failed to report response" });
  }
});

// GET /api/v1/chat/sessions - Get user chat sessions
router.get("/sessions", async (req, res) => {
  try {
    let sessions = [];
    if (mongoose.connection.readyState === 1) {
      sessions = await RAGChatSession.find({ userId: req.userId })
        .sort({ updatedAt: -1 })
        .select("title messages createdAt updatedAt")
        .lean();
    } else {
      sessions = localStore.getRAGSessions(req.userId);
    }
    res.json({ sessions });
  } catch (err) {
    console.error("GET /chat/sessions error:", err);
    res.status(500).json({ error: "Failed to load chat history" });
  }
});

// GET /api/v1/chat/sessions/:id - Get specific session
router.get("/sessions/:id", async (req, res) => {
  try {
    let session = null;
    if (mongoose.connection.readyState === 1) {
      session = await RAGChatSession.findOne({ _id: req.params.id, userId: req.userId }).lean();
      if (!session) {
        session = await ChatSession.findOne({ _id: req.params.id, userId: req.userId }).lean();
      }
    } else {
      session = localStore.getRAGSessions(req.userId).find((s) => s._id === req.params.id);
    }
    if (!session) return res.status(404).json({ error: "Not found" });
    res.json({ session });
  } catch (err) {
    console.error("GET /chat/sessions/:id error:", err);
    res.status(500).json({ error: "Failed to load chat session" });
  }
});

export default router;
