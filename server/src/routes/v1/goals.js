import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import StudyGoal from "../../models/StudyGoal.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/goals - Returns active study goal for user
router.get("/", async (req, res) => {
  try {
    let goal = await StudyGoal.findOne({ userId: req.userId, active: true }).lean();
    if (!goal) {
      // Create default goal
      goal = await StudyGoal.create({
        userId: req.userId,
        weeklyTargetHours: 20,
        dailyTargetMinutes: 120,
        primaryGoal: "Master core engineering topics and excel in assessments",
        reminderFrequency: "daily",
      });
    }
    res.json({ goal });
  } catch (err) {
    console.error("GET /goals error:", err);
    res.status(500).json({ error: "Failed to load study goals" });
  }
});

// PUT /api/v1/goals - Updates or creates study goal
router.put("/", async (req, res) => {
  try {
    const { weeklyTargetHours, dailyTargetMinutes, primaryGoal, reminderFrequency, targetCompletionDate } = req.body || {};

    const goal = await StudyGoal.findOneAndUpdate(
      { userId: req.userId, active: true },
      {
        ...(weeklyTargetHours ? { weeklyTargetHours: Number(weeklyTargetHours) } : {}),
        ...(dailyTargetMinutes ? { dailyTargetMinutes: Number(dailyTargetMinutes) } : {}),
        ...(primaryGoal ? { primaryGoal: primaryGoal.trim() } : {}),
        ...(reminderFrequency ? { reminderFrequency } : {}),
        ...(targetCompletionDate ? { targetCompletionDate: new Date(targetCompletionDate) } : {}),
      },
      { upsert: true, new: true }
    );

    res.json({ goal });
  } catch (err) {
    console.error("PUT /goals error:", err);
    res.status(400).json({ error: err.message || "Failed to update study goal" });
  }
});

export default router;
