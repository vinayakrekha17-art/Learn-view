import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.Mixed, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    subject: { type: String, default: "General", trim: true },
    topic: { type: String, default: "", trim: true },
    plannedDurationMinutes: { type: Number, default: 30 },
    dueDate: { type: Date, default: null },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["Not Started", "In Progress", "Completed", "Skipped"],
      default: "Not Started",
      index: true,
    },
    origin: {
      type: String,
      enum: ["student-created", "system-recommended", "spaced-repetition"],
      default: "student-created",
    },
    recommendationId: { type: mongoose.Schema.Types.Mixed, default: null },
    completedAt: { type: Date, default: null },
    rescheduledAt: { type: Date, default: null },
    skipReason: { type: String, default: "" },
  },
  { timestamps: true }
);

taskSchema.index({ userId: 1, status: 1, dueDate: 1 });

export default mongoose.models.Task || mongoose.model("Task", taskSchema);
