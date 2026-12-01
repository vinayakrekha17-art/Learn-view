import mongoose from "mongoose";

const userFeedbackSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    interactionType: {
      type: String,
      enum: ["chat", "quiz", "recommendation", "resource"],
      required: true,
    },
    targetId: { type: String, default: null },
    isHelpful: { type: Boolean, required: true },
    comment: { type: String, default: "", trim: true },
    reportedIncorrect: { type: Boolean, default: false },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

userFeedbackSchema.index({ userId: 1, interactionType: 1 });

export default mongoose.models.UserFeedback || mongoose.model("UserFeedback", userFeedbackSchema);
