import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import Task from "../../models/Task.js";

const router = Router();
router.use(requireAuth);

// GET /api/v1/tasks - Returns all tasks for student with search & filter support
router.get("/", async (req, res) => {
  try {
    const { status, subject, priority, origin, q } = req.query;
    const filter = { userId: req.userId };

    if (status && status !== "all") {
      filter.status = status;
    }
    if (subject && subject !== "all") {
      filter.subject = new RegExp(`^${subject.trim()}$`, "i");
    }
    if (priority && priority !== "all") {
      filter.priority = priority;
    }
    if (origin && origin !== "all") {
      filter.origin = origin;
    }
    if (q && q.trim()) {
      filter.$or = [
        { title: { $regex: q.trim(), $options: "i" } },
        { description: { $regex: q.trim(), $options: "i" } },
        { topic: { $regex: q.trim(), $options: "i" } },
      ];
    }

    const tasks = await Task.find(filter).sort({ priority: -1, dueDate: 1, createdAt: -1 });
    res.json({ tasks });
  } catch (err) {
    console.error("GET /tasks error:", err);
    res.status(500).json({ error: "Failed to load tasks" });
  }
});

// GET /api/v1/tasks/unfinished - Returns pending & overdue tasks to display when returning
router.get("/unfinished", async (req, res) => {
  try {
    const now = new Date();
    const tasks = await Task.find({
      userId: req.userId,
      status: { $in: ["Not Started", "In Progress"] },
    }).sort({ priority: -1, dueDate: 1 });

    const overdueCount = tasks.filter(t => t.dueDate && new Date(t.dueDate) < now).length;

    res.json({
      tasks,
      totalUnfinished: tasks.length,
      overdueCount,
    });
  } catch (err) {
    console.error("GET /tasks/unfinished error:", err);
    res.status(500).json({ error: "Failed to load unfinished tasks" });
  }
});

// POST /api/v1/tasks - Creates a new task
router.post("/", async (req, res) => {
  try {
    const { title, description, subject, topic, plannedDurationMinutes, dueDate, priority, origin } = req.body || {};
    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "Task title is required" });
    }

    const task = await Task.create({
      userId: req.userId,
      title: title.trim(),
      description: description ? description.trim() : "",
      subject: subject ? subject.trim() : "General",
      topic: topic ? topic.trim() : "",
      plannedDurationMinutes: Number(plannedDurationMinutes) || 30,
      dueDate: dueDate ? new Date(dueDate) : null,
      priority: ["low", "medium", "high"].includes(priority) ? priority : "medium",
      status: "Not Started",
      origin: origin === "system-recommended" ? "system-recommended" : "student-created",
    });

    res.status(201).json({ task });
  } catch (err) {
    console.error("POST /tasks error:", err);
    res.status(400).json({ error: err.message || "Failed to create task" });
  }
});

// PUT /api/v1/tasks/:id - Updates title, description, priority, dueDate, status, etc.
router.put("/:id", async (req, res) => {
  try {
    const { title, description, status, priority, dueDate, plannedDurationMinutes, subject, topic } = req.body || {};
    const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
    if (!task) return res.status(404).json({ error: "Task not found" });

    if (title && title.trim()) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (subject && subject.trim()) task.subject = subject.trim();
    if (topic !== undefined) task.topic = topic.trim();
    if (priority && ["low", "medium", "high"].includes(priority)) task.priority = priority;
    if (dueDate !== undefined) task.dueDate = dueDate ? new Date(dueDate) : null;
    if (plannedDurationMinutes) task.plannedDurationMinutes = Number(plannedDurationMinutes);

    if (status && ["Not Started", "In Progress", "Completed", "Skipped"].includes(status)) {
      task.status = status;
      if (status === "Completed") task.completedAt = new Date();
      else if (status !== "Completed") task.completedAt = null;
    }

    await task.save();
    res.json({ task });
  } catch (err) {
    console.error("PUT /tasks/:id error:", err);
    res.status(400).json({ error: err.message || "Failed to update task" });
  }
});

// PATCH /api/v1/tasks/:id/skip - Marks a task as skipped
router.patch("/:id/skip", async (req, res) => {
  try {
    const { reason = "" } = req.body || {};
    const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
    if (!task) return res.status(404).json({ error: "Task not found" });

    task.status = "Skipped";
    task.skipReason = reason;
    await task.save();

    res.json({ task, message: "Task skipped" });
  } catch (err) {
    console.error("PATCH /tasks/:id/skip error:", err);
    res.status(500).json({ error: "Failed to skip task" });
  }
});

// PATCH /api/v1/tasks/:id/reschedule - Reschedules a task to a new due date
router.patch("/:id/reschedule", async (req, res) => {
  try {
    const { newDueDate } = req.body || {};
    if (!newDueDate) {
      return res.status(400).json({ error: "newDueDate is required to reschedule" });
    }

    const task = await Task.findOne({ _id: req.params.id, userId: req.userId });
    if (!task) return res.status(404).json({ error: "Task not found" });

    task.dueDate = new Date(newDueDate);
    task.rescheduledAt = new Date();
    await task.save();

    res.json({ task, message: "Task rescheduled successfully" });
  } catch (err) {
    console.error("PATCH /tasks/:id/reschedule error:", err);
    res.status(500).json({ error: "Failed to reschedule task" });
  }
});

// DELETE /api/v1/tasks/:id - Deletes a task
router.delete("/:id", async (req, res) => {
  try {
    const result = await Task.deleteOne({ _id: req.params.id, userId: req.userId });
    if (result.deletedCount === 0) return res.status(404).json({ error: "Task not found" });
    res.json({ success: true, message: "Task deleted successfully" });
  } catch (err) {
    console.error("DELETE /tasks/:id error:", err);
    res.status(500).json({ error: "Failed to delete task" });
  }
});

export default router;
