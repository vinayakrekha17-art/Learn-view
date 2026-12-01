import { Router } from "express";
import mongoose from "mongoose";
import { optionalAuth } from "../middleware/auth.js";
import StudySession from "../models/StudySession.js";
import { localStore } from "../lib/localStore.js";

const router = Router();
router.use(optionalAuth);

function getUserFilter(req) {
  if (req.userId) {
    const list = [{ userId: req.userId }, { userId: String(req.userId) }];
    if (mongoose.Types.ObjectId.isValid(req.userId)) {
      list.push({ userId: new mongoose.Types.ObjectId(req.userId) });
    }
    return { $or: list };
  }
  return { userId: null };
}

router.post("/save", async (req, res) => {
  try {
    const { subject, duration, date } = req.body || {};
    if (!subject || !duration || Number(duration) <= 0) {
      return res.status(400).json({ error: "Valid subject and duration are required" });
    }

    if (mongoose.connection.readyState === 1) {
      const session = new StudySession({
        userId: req.userId || null,
        subject: String(subject).trim(),
        duration: Math.round(Number(duration)),
        date: date ? new Date(date) : new Date(),
      });
      await session.save();
      return res.status(201).json(session);
    }

    // Fallback: LocalStore mode
    const session = localStore.saveStudySession({
      userId: req.userId || null,
      subject,
      duration,
      date,
    });
    res.status(201).json(session);
  } catch (err) {
    console.error("Error saving study session:", err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/history", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const filter = getUserFilter(req);
      const limit = Math.min(parseInt(req.query.limit) || 50, 100);
      const sessions = await StudySession.find(filter).sort({ date: -1 }).limit(limit);
      return res.json(sessions);
    }

    const sessions = localStore.getStudySessions(req.userId);
    res.json(sessions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const filter = { _id: req.params.id };
      if (req.userId) {
        filter.$or = [{ userId: req.userId }, { userId: null }, { userId: { $exists: false } }];
      }
      const result = await StudySession.findOneAndDelete(filter);
      if (!result) return res.status(404).json({ error: "Session not found" });
      return res.json({ message: "Session deleted", session: result });
    }

    const removed = localStore.deleteStudySession(req.params.id);
    if (!removed) return res.status(404).json({ error: "Session not found" });
    res.json({ message: "Session deleted", session: removed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
