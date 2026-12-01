import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import { completeAI } from "../lib/ai.js";
import QuizAttempt from "../models/QuizAttempt.js";
import { generateFallbackVerifiedQuiz } from "../lib/quizVerification.js";
import { localStore } from "../lib/localStore.js";
import { QuizService } from "../services/quizService.js";

const router = Router();
router.use(requireAuth);

router.post("/generate", async (req, res) => {
  try {
    const { topic, count = 5, subject = "General", difficulty = "medium", query = "" } = req.body || {};
    const effectiveTopic = topic || query;
    if (!effectiveTopic || typeof effectiveTopic !== "string") {
      return res.status(400).json({ error: "topic or query required" });
    }

    const result = await QuizService.searchAndGenerateQuiz({
      userId: req.userId,
      query: query || topic,
      subject,
      topic: effectiveTopic,
      difficulty,
      count,
    });

    res.json({
      subject: result.subject,
      topic: result.topic,
      difficulty: result.difficulty,
      count: result.count,
      materialStatus: result.materialStatus,
      questions: result.questions,
      _token: result._token,
    });
  } catch (e) {
    console.error("Quiz generate error:", e);
    const fallback = generateFallbackVerifiedQuiz(req.body?.topic || req.body?.query || "General Study", 5);
    const serverMeta = fallback.map((q, idx) => ({
      id: `q_fb_${Date.now()}_${idx}`,
      question: q.question,
      options: q.options,
      correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
      correctAnswer: q.options ? q.options[q.correctIndex || 0] : null,
      explanation: q.explanation || "Core academic curriculum verification.",
      difficulty: "medium",
    }));
    const clientSafe = fallback.map((q, idx) => ({
      id: serverMeta[idx].id,
      question: q.question,
      options: q.options,
    }));
    res.json({
      subject: req.body?.subject || "General",
      topic: req.body?.topic || req.body?.query || "General Study",
      difficulty: req.body?.difficulty || "medium",
      count: fallback.length,
      questions: clientSafe,
      _token: Buffer.from(JSON.stringify(serverMeta)).toString("base64"),
    });
  }
});

router.get("/attempts", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const attempts = await QuizAttempt.find({ userId: req.userId })
        .sort({ createdAt: -1 })
        .limit(50);
      return res.json({ attempts });
    }

    const attempts = localStore.getQuizAttempts(req.userId);
    res.json({ attempts });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load attempts" });
  }
});

const handleAttemptSubmit = async (req, res) => {
  try {
    const result = await QuizService.submitQuizAttempt(req.userId, req.body || {});
    res.status(200).json({
      attempt: result,
      score: {
        accuracy: result.accuracy,
        correct: result.correct,
        total: result.total,
        score: result.score,
        incorrect: result.incorrect,
        unanswered: result.unanswered,
      },
      scoreNum: result.score,
      correct: result.correct,
      incorrect: result.incorrect,
      unanswered: result.unanswered,
      total: result.total,
      percentage: result.accuracy,
      scorePercent: result.accuracy,
      accuracy: result.accuracy,
      isWeak: !result.passed,
      breakdown: result.details,
      weakTopicStatus: {
        isWeak: !result.passed,
      },
    });
  } catch (e) {
    console.error("Quiz attempt submission error:", e);
    res.status(400).json({ error: e.message || "Failed to save attempt" });
  }
};

router.post("/attempts", handleAttemptSubmit);
router.post("/submit", handleAttemptSubmit);

export default router;
