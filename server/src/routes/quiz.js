import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import { requireEntitlement } from "../middleware/entitlements.js";
import { completeAI } from "../lib/ai.js";
import QuizAttempt from "../models/QuizAttempt.js";
import { generateFallbackVerifiedQuiz } from "../lib/quizVerification.js";
import { localStore } from "../lib/localStore.js";
import { QuizService } from "../services/quizService.js";

const router = Router();
router.use(requireAuth);

router.post("/generate", requireEntitlement("aiQuiz"), async (req, res) => {
  try {
    const { topic, count = 5, subject = "", difficulty = "medium", query = "" } = req.body || {};
    const effectiveQuery = String(query || topic || "").trim();
    if (!effectiveQuery) {
      return res.status(400).json({ error: "topic or query required" });
    }

    const result = await QuizService.searchAndGenerateQuiz({
      userId: req.userId,
      query: effectiveQuery,
      subject,
      topic,
      difficulty,
      count,
    });

    await req.consumeEntitlement?.();

    res.json({
      subject: result.subject,
      topic: result.topic,
      difficulty: result.difficulty,
      count: result.count,
      materialStatus: result.materialStatus,
      adaptiveReason: result.adaptiveReason,
      questions: result.questions,
      _token: result._token,
    });
  } catch (e) {
    console.error("Quiz generate error:", e);
    res.status(502).json({
      error: e.message || "Unable to generate quiz questions for this topic right now. Please try again.",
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
    await req.consumeEntitlement?.();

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
