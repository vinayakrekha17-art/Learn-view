import mongoose from "mongoose";

const usageRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    periodKey: {
      type: String,
      required: true,
    },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    aiNotes: { type: Number, default: 0, min: 0 },
    aiChat: { type: Number, default: 0, min: 0 },
    aiQuiz: { type: Number, default: 0, min: 0 },
    documentUploads: { type: Number, default: 0, min: 0 },
    processedKeys: { type: [String], default: [] },
  },
  { timestamps: true }
);

usageRecordSchema.index({ userId: 1, periodKey: 1 }, { unique: true });

export default mongoose.models.UsageRecord ||
  mongoose.model("UsageRecord", usageRecordSchema);
