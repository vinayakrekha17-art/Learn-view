import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { RecommendationService } from "../../services/recommendationService.js";
import Recommendation from "../../models/Recommendation.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/recommendations - Generates or retrieves explainable recommendations
router.get("/", async (req, res) => {
  try {
    const { availableMinutes, threshold } = req.query;
    const recs = await RecommendationService.generateRecommendations(req.userId, {
      availableMinutes: Number(availableMinutes) || 45,
      threshold: Number(threshold) || 60,
    });
    res.json({ recommendations: recs });
  } catch (err) {
    console.error("GET /recommendations error:", err);
    res.status(500).json({ error: err.message || "Failed to generate recommendations" });
  }
});

// GET /api/v1/recommendations/comparison - Before-and-after quiz comparison
router.get("/comparison", async (req, res) => {
  try {
    const { topic } = req.query;
    if (!topic) return res.status(400).json({ error: "Topic query param required" });
    const comparison = await RecommendationService.getBeforeAndAfterComparison(req.userId, topic);
    res.json(comparison);
  } catch (err) {
    console.error("GET /recommendations/comparison error:", err);
    res.status(500).json({ error: err.message || "Failed to compute before-and-after comparison" });
  }
});

// POST /api/v1/recommendations/:id/action - Complete, skip, or reschedule
router.post("/:id/action", async (req, res) => {
  try {
    const { action, skipReason, rescheduledFor } = req.body || {};
    const rec = await Recommendation.findOne({ _id: req.params.id, userId: req.userId });
    if (!rec) return res.status(404).json({ error: "Recommendation not found" });

    if (action === "completed") {
      rec.status = "completed";
      rec.completedAt = new Date();
    } else if (action === "skipped") {
      rec.status = "skipped";
      if (skipReason) rec.skipReason = skipReason;
    } else if (action === "rescheduled") {
      rec.status = "rescheduled";
      if (rescheduledFor) rec.rescheduledFor = new Date(rescheduledFor);
    } else {
      return res.status(400).json({ error: "Invalid action. Use 'completed', 'skipped', or 'rescheduled'." });
    }

    await rec.save();
    res.json({ success: true, recommendation: rec });
  } catch (err) {
    console.error("POST /recommendations/:id/action error:", err);
    res.status(400).json({ error: err.message || "Failed to update recommendation" });
  }
});

export default router;
