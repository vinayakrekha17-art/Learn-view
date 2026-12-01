import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import UserFeedback from "../../models/UserFeedback.js";

const router = Router();
router.use(requireAuth);

// POST /api/v1/feedback - Records user helpful/not helpful feedback or reported incorrect answers
router.post("/", async (req, res) => {
  try {
    const { interactionType, targetId, isHelpful, comment, reportedIncorrect, metadata } = req.body || {};
    if (!interactionType || typeof isHelpful !== "boolean") {
      return res.status(400).json({ error: "interactionType and isHelpful (boolean) are required" });
    }

    const feedback = await UserFeedback.create({
      userId: req.userId,
      interactionType,
      targetId: targetId || null,
      isHelpful,
      comment: comment ? comment.trim() : "",
      reportedIncorrect: !!reportedIncorrect,
      metadata: metadata || {},
    });

    res.status(201).json({ success: true, feedback });
  } catch (err) {
    console.error("POST /feedback error:", err);
    res.status(400).json({ error: err.message || "Failed to save user feedback" });
  }
});

export default router;
