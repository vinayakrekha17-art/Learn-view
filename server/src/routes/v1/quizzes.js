import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireEntitlement } from "../../middleware/entitlements.js";
import { QuizService } from "../../services/quizService.js";
import { RecommendationService } from "../../services/recommendationService.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/quizzes/search-suggestions - Instant autocomplete suggestions for quiz search bar
router.get("/search-suggestions", async (req, res) => {
  try {
    const { q = "" } = req.query;
    const suggestions = await QuizService.getSearchSuggestions(q, req.userId);
    res.json({ suggestions });
  } catch (err) {
    console.error("GET /quizzes/search-suggestions error:", err);
    res.status(500).json({ error: "Failed to load suggestions" });
  }
});

// GET /api/v1/quizzes - Delivers verified questions for subject, topic, or search query
router.get("/", requireEntitlement("aiQuiz"), async (req, res) => {
  try {
    const { subject, topic, difficulty, count, search, q, documentId } = req.query;
    const searchQuery = search || q;

    if (!topic && !subject && !searchQuery) {
      return res.status(400).json({ error: "Search query, subject, or topic is required to take a quiz" });
    }

    if (searchQuery) {
      const result = await QuizService.searchAndGenerateQuiz({
        userId: req.userId,
        query: searchQuery,
        subject,
        topic,
        difficulty,
        count,
        documentId,
      });

      await req.consumeEntitlement?.();

      return res.json({
        subject: result.subject,
        topic: result.topic,
        difficulty: result.difficulty,
        count: result.count,
        materialStatus: result.materialStatus,
        adaptiveReason: result.adaptiveReason,
        questions: result.questions,
        _token: Buffer.from(JSON.stringify(result._serverMeta)).toString("base64"),
      });
    }

    const { questions, _serverMeta, adaptiveReason } = await QuizService.getQuizQuestions({
      userId: req.userId,
      subject,
      topic,
      difficulty,
      count,
    });

    await req.consumeEntitlement?.();

    res.json({
      subject: subject || "General",
      topic: topic || "Curriculum Quiz",
      count: questions.length,
      questions,
      adaptiveReason,
      _token: Buffer.from(JSON.stringify(_serverMeta)).toString("base64"),
    });
  } catch (err) {
    console.error("GET /quizzes error:", err);
    res.status(500).json({ error: err.message || "Failed to retrieve quiz questions" });
  }
});

// POST /api/v1/quizzes/search-generate - Search-based quiz generation via POST
router.post("/search-generate", requireEntitlement("aiQuiz"), async (req, res) => {
  try {
    const { query, subject, topic, difficulty, count, documentId } = req.body || {};
    if (!query && !topic && !subject) {
      return res.status(400).json({ error: "Search query, subject, or topic is required" });
    }

    const result = await QuizService.searchAndGenerateQuiz({
      userId: req.userId,
      query,
      subject,
      topic,
      difficulty,
      count,
      documentId,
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
      _token: Buffer.from(JSON.stringify(result._serverMeta)).toString("base64"),
    });
  } catch (err) {
    console.error("POST /quizzes/search-generate error:", err);
    res.status(500).json({ error: err.message || "Failed to generate search quiz" });
  }
});

// GET /api/v1/quizzes/history - Past quiz attempts
router.get("/history", async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const history = await QuizService.getQuizHistory(req.userId, { limit });
    res.json({ history });
  } catch (err) {
    console.error("GET /quizzes/history error:", err);
    res.status(500).json({ error: "Failed to load quiz history" });
  }
});

// GET /api/v1/quizzes/compare/:topic - Before and after comparison for a topic
router.get("/compare/:topic", async (req, res) => {
  try {
    const comparison = await RecommendationService.getBeforeAndAfterComparison(req.userId, req.params.topic);
    res.json(comparison);
  } catch (err) {
    console.error("GET /quizzes/compare/:topic error:", err);
    res.status(500).json({ error: "Failed to load quiz comparison" });
  }
});

// POST /api/v1/quizzes/submit - Scores attempt, saves attempt history, returns breakdown and explanations
router.post("/submit", async (req, res) => {
  try {
    const { topic, subject, difficulty, quizMode, durationSec, answers, _token } = req.body || {};

    const result = await QuizService.submitQuizAttempt(req.userId, {
      topic,
      subject,
      difficulty,
      quizMode,
      durationSec,
      answers,
      _token,
    });

    res.status(201).json({
      ...result,
      score: {
        accuracy: result.accuracy,
        correct: result.correct,
        incorrect: result.incorrect,
        unanswered: result.unanswered,
        total: result.total,
        score: result.score,
      },
      correct: result.correct,
      incorrect: result.incorrect,
      unanswered: result.unanswered,
      total: result.total,
      scoreNum: result.score,
      accuracy: result.accuracy,
      breakdown: result.details,
      weakTopicStatus: {
        isWeak: !result.passed,
      },
    });
  } catch (err) {
    console.error("POST /quizzes/submit error:", err);
    res.status(400).json({ error: err.message || "Failed to submit quiz attempt" });
  }
});

export default router;
