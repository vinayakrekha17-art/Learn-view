import mongoose from "mongoose";

const quizAnswerSchema = new mongoose.Schema(
  {
    questionId: { type: String, default: "" },
    question: { type: String, required: true },
    questionType: { type: String, default: "single" }, // "single" | "multi" | "true_false"
    options: { type: [String], required: true },
    correctIndex: { type: Number, default: 0 },
    correctAnswer: { type: mongoose.Schema.Types.Mixed, default: null },
    selectedIndex: { type: mongoose.Schema.Types.Mixed, default: null },
    selectedAnswer: { type: mongoose.Schema.Types.Mixed, default: null },
    isCorrect: { type: Boolean, default: false },
    isUnanswered: { type: Boolean, default: false },
    explanation: { type: String, default: "" },
  },
  { _id: false, strict: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, ref: "User", required: true, index: true },
    topic: { type: String, required: true, trim: true },
    subject: { type: String, default: "General", trim: true },
    difficulty: { type: String, default: "medium", trim: true },
    quizMode: { type: String, default: "practice", trim: true }, // "practice" | "exam"
    total: { type: Number, required: true },
    correct: { type: Number, required: true },
    incorrect: { type: Number, default: 0 },
    unanswered: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    scorePercent: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
    isWeak: { type: Boolean, default: false },
    durationSec: { type: Number, default: null },
    recommendationId: { type: mongoose.Schema.Types.Mixed, default: null },
    revisionTaskId: { type: mongoose.Schema.Types.Mixed, default: null },
    answers: { type: [quizAnswerSchema], default: [] },
  },
  { timestamps: true, strict: false }
);

quizAttemptSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.QuizAttempt || mongoose.model("QuizAttempt", quizAttemptSchema);
