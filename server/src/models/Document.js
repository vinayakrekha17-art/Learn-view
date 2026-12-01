import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    originalName: { type: String, required: true, trim: true },
    filename: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true, default: "application/pdf" },
    pageCount: { type: Number, default: 0 },
    chunkCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["processing", "ready", "error"],
      default: "ready",
      index: true,
    },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

documentSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.Document || mongoose.model("Document", documentSchema);
