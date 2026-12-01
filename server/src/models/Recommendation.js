import mongoose from "mongoose";

const recommendationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    ruleId: { type: String, default: "RULE_STUDYSENSE" },
    ruleName: { type: String, default: "StudySense Guideline" },
    actionType: { type: String, default: "study_guidance" },
    title: { type: String, default: "" },
    subjectId: { type: String, default: null },
    subjectName: { type: String, default: "" },
    subject: { type: String, default: "" },
    topic: { type: String, required: true, trim: true },
    priorityTier: { type: Number, default: 3 },
    priority: {
      type: String,
      enum: ["high", "medium", "low"],
      default: "medium",
    },
    recommendation: { type: String, default: "" },
    reason: { type: String, required: true },
    evidence: { type: String, default: "" },
    supportingEvidence: { type: String, default: "" },
    recommendedDuration: { type: Number, default: 30 }, // in minutes
    estimatedDurationMinutes: { type: Number, default: 30 },
    completionCriteria: { type: String, default: "" },
    suggestedResourceId: { type: mongoose.Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ["pending", "accepted", "completed", "dismissed"],
      default: "pending",
      index: true,
    },
    quizAttemptId: { type: mongoose.Schema.Types.Mixed, default: null, index: true },
    revisionTaskId: { type: mongoose.Schema.Types.Mixed, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: false }
);

recommendationSchema.index({ userId: 1, createdAt: -1 });
recommendationSchema.index({ userId: 1, topic: 1 });

export default mongoose.models.Recommendation ||
  mongoose.model("Recommendation", recommendationSchema);
