import mongoose from "mongoose";

const studySessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    subject: { type: String, required: true, trim: true },
    topic: { type: String, default: "General Study", trim: true },
    taskId: { type: mongoose.Schema.Types.Mixed, default: null },
    duration: { type: Number, default: 0 }, // legacy duration in seconds
    activeDurationSeconds: { type: Number, default: 0 },
    plannedDurationMinutes: { type: Number, default: 30 },
    status: {
      type: String,
      enum: ["active", "paused", "completed", "abandoned"],
      default: "completed",
      index: true,
    },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
    pausedAt: { type: Date, default: null },
    elapsedSecondsBeforePause: { type: Number, default: 0 },
    notes: { type: String, default: "" },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

studySessionSchema.index({ userId: 1, date: -1 });
studySessionSchema.index({ userId: 1, status: 1 });

export default mongoose.models.StudySession || mongoose.model("StudySession", studySessionSchema);
