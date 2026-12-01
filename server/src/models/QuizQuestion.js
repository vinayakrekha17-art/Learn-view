import mongoose from "mongoose";

const quizQuestionSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true, trim: true, index: true },
    topic: { type: String, required: true, trim: true, index: true },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced", "easy", "medium", "hard"],
      default: "medium",
      index: true,
    },
    question: { type: String, required: true, trim: true },
    options: {
      type: [String],
      required: true,
      validate: [val => Array.isArray(val) && val.length >= 2, "At least 2 options required"],
    },
    correctIndex: { type: Number, required: true, min: 0 },
    explanation: { type: String, required: true, trim: true },
    sourceReference: { type: String, default: "" },
    verified: { type: Boolean, default: true, index: true },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

quizQuestionSchema.index({ subject: 1, topic: 1, verified: 1 });

export default mongoose.models.QuizQuestion || mongoose.model("QuizQuestion", quizQuestionSchema);
