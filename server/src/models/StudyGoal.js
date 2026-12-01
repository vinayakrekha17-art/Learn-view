import mongoose from "mongoose";

const studyGoalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    weeklyTargetHours: { type: Number, default: 20, min: 1 },
    dailyTargetMinutes: { type: Number, default: 120, min: 10 },
    primaryGoal: { type: String, default: "Master core engineering topics and excel in assessments" },
    targetCompletionDate: { type: Date, default: null },
    reminderFrequency: {
      type: String,
      enum: ["none", "daily", "weekdays", "weekly"],
      default: "daily",
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

studyGoalSchema.index({ userId: 1, active: 1 });

export default mongoose.models.StudyGoal || mongoose.model("StudyGoal", studyGoalSchema);
