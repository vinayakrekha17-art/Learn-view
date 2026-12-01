import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import QuizAttempt from "../../models/QuizAttempt.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/quiz-attempts - Historical attempts with pagination
router.get("/", async (req, res) => {
  try {
    const { limit = 50, topic, subject } = req.query;
    const filter = { userId: req.userId };
    if (topic) filter.topic = topic;
    if (subject) filter.subject = subject;

    const attempts = await QuizAttempt.find(filter)
      .sort({ createdAt: -1 })
      .limit(Number(limit) || 50)
      .lean();

    res.json({ attempts });
  } catch (err) {
    console.error("GET /quiz-attempts error:", err);
    res.status(500).json({ error: "Failed to load quiz attempts" });
  }
});

// GET /api/v1/quiz-attempts/stats - Topic-wise performance & accuracy
router.get("/stats", async (req, res) => {
  try {
    const attempts = await QuizAttempt.find({ userId: req.userId }).sort({ createdAt: 1 }).lean();

    const topicStats = {};
    for (const att of attempts) {
      const top = att.topic || "General";
      if (!topicStats[top]) {
        topicStats[top] = {
          topic: top,
          subject: att.subject || "General",
          attemptsCount: 0,
          totalQuestions: 0,
          totalCorrect: 0,
          latestAccuracy: 0,
          firstAccuracy: 0,
          scores: [],
        };
      }
      const acc = att.accuracy || (att.total > 0 ? Math.round((att.correct / att.total) * 100) : 0);
      if (topicStats[top].attemptsCount === 0) topicStats[top].firstAccuracy = acc;
      topicStats[top].latestAccuracy = acc;
      topicStats[top].attemptsCount += 1;
      topicStats[top].totalQuestions += (att.total || 0);
      topicStats[top].totalCorrect += (att.correct || 0);
      topicStats[top].scores.push({ date: att.createdAt, accuracy: acc });
    }

    const topicsArray = Object.values(topicStats).map(t => ({
      ...t,
      overallAccuracy: t.totalQuestions > 0 ? Math.round((t.totalCorrect / t.totalQuestions) * 100) : 0,
      delta: t.latestAccuracy - t.firstAccuracy,
    }));

    res.json({ topicStats: topicsArray });
  } catch (err) {
    console.error("GET /quiz-attempts/stats error:", err);
    res.status(500).json({ error: "Failed to load attempt stats" });
  }
});

export default router;
