import { Router } from "express";
import Subject from "../../models/Subject.js";
import Topic from "../../models/Topic.js";
import { requireAuth } from "../../middleware/auth.js";

const router = Router();

// GET /api/v1/subjects - Returns subjects with topic lists
router.get("/", async (_req, res) => {
  try {
    const subjects = await Subject.find({}).lean();
    const topics = await Topic.find({}).lean();

    const result = subjects.map(s => {
      const subTopics = topics.filter(t => t.subjectName === s.name || String(t.subjectId) === String(s._id));
      return {
        id: s._id,
        name: s.name,
        color: s.color,
        targetDailyMinutes: s.targetDailyMinutes,
        topics: subTopics.map(t => ({ id: t._id, name: t.name, slug: t.slug, description: t.description })),
      };
    });

    res.json({ subjects: result });
  } catch (err) {
    console.error("GET /subjects error:", err);
    res.status(500).json({ error: "Failed to load subjects" });
  }
});

// POST /api/v1/subjects - Adds a new subject
router.post("/", requireAuth, async (req, res) => {
  try {
    const { name, color = "#6366f1", targetDailyMinutes = 60 } = req.body || {};
    if (!name || typeof name !== "string") {
      return res.status(400).json({ error: "Subject name is required" });
    }

    const subject = await Subject.findOneAndUpdate(
      { name: name.trim() },
      { color, targetDailyMinutes: Number(targetDailyMinutes) || 60 },
      { upsert: true, new: true }
    );

    res.status(201).json({ subject });
  } catch (err) {
    console.error("POST /subjects error:", err);
    res.status(400).json({ error: err.message || "Failed to create subject" });
  }
});

export default router;
