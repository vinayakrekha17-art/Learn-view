import mongoose from "mongoose";

const topicSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    subjectName: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    order: { type: Number, default: 0 },
    difficultyLevels: {
      type: [String],
      enum: ["beginner", "intermediate", "advanced"],
      default: ["beginner", "intermediate", "advanced"],
    },
  },
  { timestamps: true }
);

topicSchema.index({ subjectName: 1, name: 1 }, { unique: true });

export default mongoose.models.Topic || mongoose.model("Topic", topicSchema);
