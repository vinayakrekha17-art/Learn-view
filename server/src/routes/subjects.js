import { Router } from "express";
import mongoose from "mongoose";
import { optionalAuth } from "../middleware/auth.js";
import Subject from "../models/Subject.js";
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
  return null;
}

function normalizeSubjectDoc(s) {
  const obj = typeof s.toObject === "function" ? s.toObject() : s;
  const weeklyTarget =
    obj.weeklyTarget != null && Number(obj.weeklyTarget) > 0
      ? Number(obj.weeklyTarget)
      : obj.targetDailyMinutes
      ? Math.max(1, Math.round((Number(obj.targetDailyMinutes) * 7) / 60))
      : 5;
  return {
    ...obj,
    weeklyTarget,
  };
}

router.get("/", async (req, res) => {
  try {
    if (!req.userId) {
      return res.json([]);
    }

    if (mongoose.connection.readyState === 1) {
      const filter = getUserFilter(req);
      const subjects = await Subject.find(filter).sort({ name: 1 });
      return res.json(subjects.map(normalizeSubjectDoc));
    }

    const subjects = localStore.getSubjects(req.userId);
    res.json(subjects.map(normalizeSubjectDoc));
  } catch (err) {
    console.error("Error fetching subjects:", err);
    res.status(500).json({ error: err.message });
  }
});

router.post("/", async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const name = String(req.body.name || "").trim();
    if (!name) return res.status(400).json({ error: "Subject name is required" });

    const color = req.body.color || "#6366f1";
    const hasWeeklyTarget = req.body.weeklyTarget !== undefined && req.body.weeklyTarget !== "";
    const parsedWeeklyTarget = hasWeeklyTarget
      ? Number(req.body.weeklyTarget)
      : req.body.targetDailyMinutes
      ? Math.max(1, Math.round((Number(req.body.targetDailyMinutes) * 7) / 60))
      : 5;

    if (!Number.isFinite(parsedWeeklyTarget) || parsedWeeklyTarget < 1 || parsedWeeklyTarget > 100) {
      return res.status(400).json({ error: "Weekly target must be between 1 and 100 hours" });
    }

    const targetDailyMinutes =
      req.body.targetDailyMinutes !== undefined && Number(req.body.targetDailyMinutes) > 0
        ? Math.round(Number(req.body.targetDailyMinutes))
        : Math.max(1, Math.round((parsedWeeklyTarget * 60) / 7));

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
        userId: req.userId,
        name,
        color,
        weeklyTarget: parsedWeeklyTarget,
        targetDailyMinutes,
      });

      await subject.save();
      return res.status(201).json(normalizeSubjectDoc(subject));
    }

    const existingLocal = localStore.getSubjects(req.userId).find(
      (s) => s.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (existingLocal) {
      return res.status(400).json({ error: "A subject with this name already exists" });
    }

    const subject = localStore.createSubject({
      userId: req.userId,
      name,
      color,
      weeklyTarget: parsedWeeklyTarget,
      targetDailyMinutes,
    });
    res.status(201).json(normalizeSubjectDoc(subject));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/:id", async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: "Authentication required" });
    }

    if (mongoose.connection.readyState === 1) {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ error: "Subject not found" });
      }
      const userFilter = getUserFilter(req);
      const subject = await Subject.findOne({ _id: req.params.id, ...userFilter });
      if (!subject) return res.status(404).json({ error: "Subject not found" });

      const oldName = subject.name;
      const newName = req.body.name !== undefined ? String(req.body.name || "").trim() : "";
      if (req.body.name !== undefined && !newName) {
        return res.status(400).json({ error: "Subject name cannot be empty" });
      }
      if (newName) {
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
        const wt = Number(req.body.weeklyTarget);
        if (!Number.isFinite(wt) || wt < 1 || wt > 100) {
          return res.status(400).json({ error: "Weekly target must be between 1 and 100 hours" });
        }
        subject.weeklyTarget = wt;
        subject.targetDailyMinutes = Math.max(1, Math.round((wt * 60) / 7));
      } else if (req.body.targetDailyMinutes !== undefined) {
        subject.targetDailyMinutes = Number(req.body.targetDailyMinutes);
        subject.weeklyTarget = Math.max(1, Math.round((subject.targetDailyMinutes * 7) / 60));
      }

      await subject.save();

      if (newName && oldName !== newName) {
        await StudySession.updateMany(
          { subject: oldName, ...userFilter },
          { $set: { subject: newName } }
        );
      }

      return res.json(normalizeSubjectDoc(subject));
    }

    if (req.body.name !== undefined) {
      const cleanName = String(req.body.name || "").trim();
      if (!cleanName) {
        return res.status(400).json({ error: "Subject name cannot be empty" });
      }
      const dup = localStore.getSubjects(req.userId).find(
        (s) => (s.id || s._id) !== req.params.id && s.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (dup) {
        return res.status(400).json({ error: "Another subject already has this name" });
      }
    }

    const updated = localStore.updateSubject(
      req.params.id,
      {
        name: req.body.name,
        color: req.body.color,
        weeklyTarget: req.body.weeklyTarget,
        targetDailyMinutes: req.body.targetDailyMinutes,
      },
      req.userId
    );
    if (!updated) return res.status(404).json({ error: "Subject not found" });
    res.json(normalizeSubjectDoc(updated));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ error: "Authentication required" });
    }

    if (mongoose.connection.readyState === 1) {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({ error: "Subject not found" });
      }
      const userFilter = getUserFilter(req);
      const subject = await Subject.findOneAndDelete({ _id: req.params.id, ...userFilter });
      if (!subject) return res.status(404).json({ error: "Subject not found" });
      return res.json({ message: "Subject deleted", id: req.params.id, subject });
    }

    const removed = localStore.deleteSubject(req.params.id, req.userId);
    if (!removed) return res.status(404).json({ error: "Subject not found" });
    res.json({ message: "Subject deleted", id: req.params.id, subject: removed });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
