import { Router } from "express";
import mongoose from "mongoose";
import { optionalAuth } from "../middleware/auth.js";
import Subject from "../models/Subject.js";
import StudySession from "../models/StudySession.js";
import { localStore } from "../lib/localStore.js";

const router = Router();
router.use(optionalAuth);

const DEFAULT_SUBJECTS = [
  { name: "Mathematics", color: "#3b82f6" },
  { name: "Computer Science", color: "#6366f1" },
  { name: "Physics", color: "#8b5cf6" },
  { name: "Chemistry", color: "#06b6d4" },
  { name: "General Study", color: "#22c55e" },
];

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

router.get("/", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const filter = getUserFilter(req);
      const subjects = await Subject.find(filter).sort({ name: 1 });
      return res.json(subjects);
    }

    const subjects = localStore.getSubjects(req.userId);
    res.json(subjects);
  } catch (err) {
    console.error("Error fetching subjects:", err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ error: "Subject name is required" });

    const color = req.body.color || "#6366f1";
    const weeklyTarget = Number(req.body.weeklyTarget) || (req.body.targetDailyMinutes ? Math.round((Number(req.body.targetDailyMinutes) * 7) / 60) : 5);
    const targetDailyMinutes = Number(req.body.targetDailyMinutes) || Math.round((weeklyTarget * 60) / 7);

    if (mongoose.connection.readyState === 1) {
      const userFilter = getUserFilter(req);
      const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const existing = await Subject.findOne({
        ...userFilter,
        name: { $regex: new RegExp(`^${escapedName}$`, "i") },
      });

      if (existing) {
        return res.status(400).json({ error: "A subject with this name already exists" });
      }

      const subject = new Subject({
        userId: req.userId || null,
        name,
        color,
        weeklyTarget,
        targetDailyMinutes,
      });

      await subject.save();
      return res.status(201).json(subject);
    }

    const subject = localStore.createSubject({
      userId: req.userId || null,
      name,
      color,
      weeklyTarget,
      targetDailyMinutes,
    });
    res.status(201).json(subject);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/:id", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const subject = await Subject.findById(req.params.id);
      if (!subject) return res.status(404).json({ error: "Subject not found" });

      const oldName = subject.name;
      const newName = String(req.body.name || "").trim();
      if (newName) {
        const userFilter = getUserFilter(req);
        const escapedNew = newName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const duplicate = await Subject.findOne({
          _id: { $ne: req.params.id },
          ...userFilter,
          name: { $regex: new RegExp(`^${escapedNew}$`, "i") },
        });
        if (duplicate) {
          return res.status(400).json({ error: "Another subject already has this name" });
        }
        subject.name = newName;
      }
      if (req.body.color) subject.color = req.body.color;
      if (req.body.weeklyTarget !== undefined) {
        subject.weeklyTarget = Number(req.body.weeklyTarget) || 5;
        subject.targetDailyMinutes = Math.round((subject.weeklyTarget * 60) / 7);
      } else if (req.body.targetDailyMinutes !== undefined) {
        subject.targetDailyMinutes = Number(req.body.targetDailyMinutes);
        subject.weeklyTarget = Math.round((subject.targetDailyMinutes * 7) / 60);
      }

      await subject.save();

      if (newName && oldName !== newName) {
        await StudySession.updateMany(
          { subject: oldName, ...(req.userId ? { userId: req.userId } : {}) },
          { $set: { subject: newName } }
        );
      }

      return res.json(subject);
    }

    const updated = localStore.updateSubject(req.params.id, {
      name: req.body.name,
      color: req.body.color,
      weeklyTarget: req.body.weeklyTarget,
      targetDailyMinutes: req.body.targetDailyMinutes,
    });
    if (!updated) return res.status(404).json({ error: "Subject not found" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      const subject = await Subject.findByIdAndDelete(req.params.id);
      if (!subject) return res.status(404).json({ error: "Subject not found" });
      return res.json({ message: "Subject deleted", id: req.params.id, subject });
    }

    const removed = localStore.deleteSubject(req.params.id);
    if (!removed) return res.status(404).json({ error: "Subject not found" });
    res.json({ message: "Subject deleted", id: req.params.id, subject: removed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
