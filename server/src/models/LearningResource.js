import mongoose from "mongoose";

const learningResourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true, index: true },
    topic: { type: String, required: true, trim: true, index: true },
    resourceType: {
      type: String,
      enum: ["documentation", "cheatsheet", "practice_lab", "article", "video", "tutorial"],
      default: "documentation",
    },
    verifiedUrl: { type: String, default: "" },
    description: { type: String, required: true, trim: true },
    isVerified: { type: Boolean, default: true, index: true },
    estimatedDurationMinutes: { type: Number, default: 20 },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "intermediate",
    },
  },
  { timestamps: true }
);

learningResourceSchema.index({ subject: 1, topic: 1, isVerified: 1 });

export default mongoose.models.LearningResource || mongoose.model("LearningResource", learningResourceSchema);
