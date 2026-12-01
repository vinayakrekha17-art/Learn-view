import mongoose from "mongoose";

const ragCitationSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.Mixed, default: null },
    documentName: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    snippet: { type: String, default: "" },
    isValid: { type: Boolean, default: true },
  },
  { _id: false }
);

const ragRetrievedChunkSchema = new mongoose.Schema(
  {
    chunkId: { type: mongoose.Schema.Types.Mixed, default: null },
    documentName: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    similarityScore: { type: Number, required: true },
    snippet: { type: String, required: true },
  },
  { _id: false }
);

const ragMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    citations: { type: [ragCitationSchema], default: [] },
    retrievedChunks: { type: [ragRetrievedChunkSchema], default: [] },
    abstained: { type: Boolean, default: false },
    abstentionReason: { type: String, default: null },
    engineUsed: { type: String, default: "gemini" },
    ts: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ragChatSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    title: { type: String, trim: true, default: "RAG Study Session" },
    documentIds: { type: [mongoose.Schema.Types.Mixed], default: [] },
    messages: { type: [ragMessageSchema], default: [] },
  },
  { timestamps: true }
);

ragChatSessionSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.models.RAGChatSession ||
  mongoose.model("RAGChatSession", ragChatSessionSchema);
