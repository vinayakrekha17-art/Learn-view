import mongoose from "mongoose";

const revisionTaskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    topic: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    estimatedMinutes: { type: Number, default: 30 },
    status: {
      type: String,
      enum: ["pending", "in-progress", "completed"],
      default: "pending",
      index: true,
    },
    sourceAttemptId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    recommendationId: { type: mongoose.Schema.Types.Mixed, default: null },
    missedConcepts: { type: [String], default: [] },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

revisionTaskSchema.index({ userId: 1, status: 1 });
revisionTaskSchema.index({ userId: 1, topic: 1 });

export default mongoose.models.RevisionTask ||
  mongoose.model("RevisionTask", revisionTaskSchema);
