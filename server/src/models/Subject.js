import mongoose from "mongoose";

const subjectSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, index: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, default: "#6366f1" },
    weeklyTarget: { type: Number, default: 5 },
    targetDailyMinutes: { type: Number, default: 60 },
  },
  { timestamps: true }
);

subjectSchema.index({ userId: 1, name: 1 });

export default mongoose.models.Subject || mongoose.model("Subject", subjectSchema);
