import { Router } from "express";
import LearningResource from "../../models/LearningResource.js";

const router = Router();

// GET /api/v1/resources - Returns approved, verified learning resources
router.get("/", async (req, res) => {
  try {
    const { subject, topic, difficulty, type } = req.query;
    const filter = { isVerified: true };
    if (subject) filter.subject = new RegExp(`^${subject.trim()}$`, "i");
    if (topic) filter.topic = new RegExp(`^${topic.trim()}$`, "i");
    if (difficulty) filter.difficulty = difficulty;
    if (type) filter.resourceType = type;

    const resources = await LearningResource.find(filter).sort({ subject: 1, topic: 1 }).lean();
    res.json({ resources });
  } catch (err) {
    console.error("GET /resources error:", err);
    res.status(500).json({ error: "Failed to load learning resources" });
  }
});

export default router;
