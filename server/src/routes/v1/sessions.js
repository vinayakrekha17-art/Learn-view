import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { StudyTrackingService } from "../../services/studyTrackingService.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/sessions/active - Recovers active or paused session after page reload
router.get("/active", async (req, res) => {
  try {
    const active = await StudyTrackingService.getActiveSession(req.userId);
    res.json({ session: active });
  } catch (err) {
    console.error("getActiveSession error:", err);
    res.status(500).json({ error: err.message || "Failed to retrieve active session" });
  }
});

// POST /api/v1/sessions/start - Starts a new study session
router.post("/start", async (req, res) => {
  try {
    const { subject, topic, taskId, plannedDurationMinutes } = req.body || {};
    const session = await StudyTrackingService.startSession(req.userId, {
      subject,
      topic,
      taskId,
      plannedDurationMinutes,
    });
    res.status(201).json({ session });
  } catch (err) {
    console.error("startSession error:", err);
    res.status(400).json({ error: err.message || "Failed to start study session" });
  }
});

// POST /api/v1/sessions/:id/pause - Pauses the session
router.post("/:id/pause", async (req, res) => {
  try {
    const session = await StudyTrackingService.pauseSession(req.userId, req.params.id);
    res.json({ session });
  } catch (err) {
    console.error("pauseSession error:", err);
    res.status(400).json({ error: err.message || "Failed to pause study session" });
  }
});

// POST /api/v1/sessions/:id/resume - Resumes a paused session
router.post("/:id/resume", async (req, res) => {
  try {
    const session = await StudyTrackingService.resumeSession(req.userId, req.params.id);
    res.json({ session });
  } catch (err) {
    console.error("resumeSession error:", err);
    res.status(400).json({ error: err.message || "Failed to resume study session" });
  }
});

// POST /api/v1/sessions/:id/finish - Finishes and records active study session
router.post("/:id/finish", async (req, res) => {
  try {
    const { notes, duration, elapsedSeconds } = req.body || {};
    const finalDuration = duration ?? elapsedSeconds;
    const session = await StudyTrackingService.finishSession(req.userId, req.params.id, {
      notes,
      duration: finalDuration,
    });
    res.json({ session });
  } catch (err) {
    console.error("finishSession error:", err);
    res.status(400).json({ error: err.message || "Failed to finish study session" });
  }
});

// GET /api/v1/sessions/history - Returns chronological session history
router.get("/history", async (req, res) => {
  try {
    const { limit, subject } = req.query;
    const history = await StudyTrackingService.getHistory(req.userId, { limit, subject });
    res.json({ sessions: history });
  } catch (err) {
    console.error("getHistory error:", err);
    res.status(500).json({ error: err.message || "Failed to load study history" });
  }
});

export default router;
