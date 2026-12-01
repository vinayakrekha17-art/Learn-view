import mongoose from "mongoose";

const documentChunkSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    documentId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    documentName: { type: String, required: true, trim: true },
    pageNumber: { type: Number, required: true },
    chunkIndex: { type: Number, required: true },
    text: { type: String, required: true },
    embedding: { type: [Number], default: [] },
    embeddingProvider: { type: String, default: "local" },
    tokenCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

documentChunkSchema.index({ userId: 1, documentId: 1, pageNumber: 1 });
documentChunkSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.DocumentChunk ||
  mongoose.model("DocumentChunk", documentChunkSchema);
