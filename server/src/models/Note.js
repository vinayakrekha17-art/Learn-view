import mongoose from "mongoose";

const noteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    topic: { type: String, required: true, trim: true },
    subject: { type: String, default: "General", trim: true },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "intermediate",
    },
    content: { type: String, required: true },
    summary: { type: String, default: "" },
    noteType: {
      type: String,
      enum: ["ai_generated", "personal_video"],
      default: "ai_generated",
      index: true,
    },
    videoId: { type: String, default: null, index: true },
    videoTitle: { type: String, default: "" },
    diagramData: { type: mongoose.Schema.Types.Mixed, default: null },
    tags: [{ type: String, trim: true }],
    bookmarked: { type: Boolean, default: false },
    ragCoverage: { type: String, default: "" },
    ragBackend: { type: String, default: "" },
    ragNotice: { type: String, default: "" },
    modelUsed: { type: String, default: "" },
    sources: [{ type: String, trim: true }],
    retrievedChunks: [
      {
        source: { type: String, default: "" },
        chunkIndex: { type: Number, default: 0 },
        page: { type: Number, default: null },
        score: { type: Number, default: 0 },
        excerpt: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true }
);

noteSchema.index({ userId: 1, updatedAt: -1 });
noteSchema.index({ userId: 1, videoId: 1 });
noteSchema.index({ userId: 1, topic: "text", content: "text" });

export default mongoose.models.Note || mongoose.model("Note", noteSchema);

