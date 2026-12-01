import { Router } from "express";
import Topic from "../../models/Topic.js";
import Subject from "../../models/Subject.js";

const router = Router();

// GET /api/v1/topics - Lists topics, optionally filtered by subject
router.get("/", async (req, res) => {
  try {
    const { subject } = req.query;
    const filter = {};
    if (subject) {
      filter.subjectName = new RegExp(`^${subject.trim()}$`, "i");
    }

    const topics = await Topic.find(filter).sort({ order: 1, name: 1 }).lean();
    res.json({ topics });
  } catch (err) {
    console.error("GET /topics error:", err);
    res.status(500).json({ error: "Failed to load topics" });
  }
});

// GET /api/v1/subjects - Lists all subjects with topic counts
router.get("/subjects", async (req, res) => {
  try {
    const subjects = await Subject.find({}).lean();
    res.json({ subjects });
  } catch (err) {
    console.error("GET /subjects error:", err);
    res.status(500).json({ error: "Failed to load subjects" });
  }
});

export default router;
