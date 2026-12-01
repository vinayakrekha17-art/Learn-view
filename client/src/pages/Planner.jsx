import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import {
  CalendarCheck,
  Plus,
  Clock,
  AlertCircle,
  CheckCircle2,
  Play,
  Trash2,
  Filter,
  Calendar,
  X,
  Search,
  Edit2,
  RotateCcw,
  SkipForward,
  AlertTriangle,
} from "lucide-react";

export default function Planner() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [unfinishedMeta, setUnfinishedMeta] = useState({ totalUnfinished: 0, overdueCount: 0 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [filter, setFilter] = useState("all"); // 'all' | 'pending' | 'completed' | 'skipped'
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [reschedulingTask, setReschedulingTask] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState("");

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState("Java");
  const [topic, setTopic] = useState("");
  const [priority, setPriority] = useState("medium");
  const [duration, setDuration] = useState(45);
  const [dueDate, setDueDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadTasks = async () => {
    try {
      setLoading(true);
      const [tasksRes, unfinishedRes] = await Promise.all([
        api.get("/api/v1/tasks"),
        api.get("/api/v1/tasks/unfinished").catch(() => ({ data: { totalUnfinished: 0, overdueCount: 0 } })),
      ]);
      setTasks(tasksRes.data.tasks || []);
      setUnfinishedMeta(unfinishedRes.data || { totalUnfinished: 0, overdueCount: 0 });
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setSubmitting(true);
      setError("");
      await api.post("/api/v1/tasks", {
        title: title.trim(),
        description: description.trim(),
        subject,
        topic: topic.trim(),
        priority,
        plannedDurationMinutes: Number(duration),
        dueDate: dueDate || null,
        origin: "student-created",
      });

      setTitle("");
      setDescription("");
      setTopic("");
      setDueDate("");
      setShowCreateModal(false);
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Failed to create task");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateTask = async (e) => {
    e.preventDefault();
    if (!editingTask || !editingTask.title.trim()) return;

    try {
      setSubmitting(true);
      setError("");
      await api.put(`/api/v1/tasks/${editingTask._id}`, {
        title: editingTask.title.trim(),
        description: editingTask.description,
        subject: editingTask.subject,
        topic: editingTask.topic,
        priority: editingTask.priority,
        plannedDurationMinutes: Number(editingTask.plannedDurationMinutes),
        dueDate: editingTask.dueDate || null,
        status: editingTask.status,
      });

      setEditingTask(null);
      await loadTasks();
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Failed to update task");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (task) => {
    const nextStatus =
      task.status === "Completed"
        ? "Not Started"
        : task.status === "In Progress"
        ? "Completed"
        : "In Progress";

    try {
      await api.put(`/api/v1/tasks/${task._id}`, { status: nextStatus });
      await loadTasks();
    } catch {
      // ignore
    }
  };

  const handleSkipTask = async (task) => {
    try {
      await api.patch(`/api/v1/tasks/${task._id}/skip`, { reason: "Postponed by student" });
      await loadTasks();
    } catch {
      // ignore
    }
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!reschedulingTask || !rescheduleDate) return;

    try {
      setSubmitting(true);
      await api.patch(`/api/v1/tasks/${reschedulingTask._id}/reschedule`, {
        newDueDate: rescheduleDate,
      });
      setReschedulingTask(null);
      setRescheduleDate("");
      await loadTasks();
    } catch (err) {
      alert("Failed to reschedule task: " + (err.response?.data?.error || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm("Are you sure you want to delete this study task?")) return;
    try {
      await api.delete(`/api/v1/tasks/${taskId}`);
      await loadTasks();
    } catch {
      // ignore
    }
  };

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    if (filter === "pending" && (t.status === "Completed" || t.status === "Skipped")) return false;
    if (filter === "completed" && t.status !== "Completed") return false;
    if (filter === "skipped" && t.status !== "Skipped") return false;

    if (subjectFilter !== "all" && t.subject?.toLowerCase() !== subjectFilter.toLowerCase()) return false;
    if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = t.title?.toLowerCase().includes(q);
      const matchTopic = t.topic?.toLowerCase().includes(q);
      const matchDesc = t.description?.toLowerCase().includes(q);
      if (!matchTitle && !matchTopic && !matchDesc) return false;
    }

    return true;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200/90 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <CalendarCheck className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Productivity & Planning
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Study Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Organize coursework, schedule targeted revision blocks, and track completed tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold shadow-xs transition active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Study Task</span>
        </button>
      </div>

      {/* Unfinished Tasks Alert Banner (when returning) */}
      {unfinishedMeta.totalUnfinished > 0 && (
        <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-950 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-indigo-600 text-white shrink-0 mt-0.5">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                You have {unfinishedMeta.totalUnfinished} unfinished study tasks
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {unfinishedMeta.overdueCount > 0 ? (
                  <span className="text-red-600 dark:text-red-400 font-bold">
                    ⚠️ {unfinishedMeta.overdueCount} task{unfinishedMeta.overdueCount > 1 ? "s are" : " is"} overdue.{" "}
                  </span>
                ) : null}
                Pick up where you left off or launch a timed study session.
              </p>
            </div>
          </div>

          <button
            onClick={() => setFilter("pending")}
            className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 text-xs font-bold hover:bg-indigo-50 transition shrink-0"
          >
            View Pending Tasks →
          </button>
        </div>
      )}

      {/* Search & Filters Card */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 sm:p-5 shadow-xs space-y-4">
        {/* Row 1: Search & Status Tabs */}
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks by title, topic, or description..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500 font-medium"
            />
          </div>

          {/* Status Tabs */}
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-medium shrink-0">
            {[
              { id: "all", label: `All (${tasks.length})` },
              { id: "pending", label: `Pending (${tasks.filter((t) => t.status !== "Completed" && t.status !== "Skipped").length})` },
              { id: "completed", label: `Done (${tasks.filter((t) => t.status === "Completed").length})` },
              { id: "skipped", label: `Skipped (${tasks.filter((t) => t.status === "Skipped").length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg transition text-xs ${
                  filter === tab.id
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Row 2: Secondary Dropdown Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Subject Filter
            </label>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
            >
              <option value="all">All Subjects</option>
              <option value="Java">Java</option>
              <option value="DBMS">DBMS</option>
              <option value="Python">Python</option>
              <option value="General">General</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Priority Filter
            </label>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
          </div>

          <div className="col-span-2 flex items-end justify-end">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Showing {filteredTasks.length} task{filteredTasks.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading planner tasks…</div>
        ) : filteredTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
            <CalendarCheck className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-300">
              No tasks found
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {filter === "all"
                ? "You haven't added any study tasks yet."
                : `No tasks matching current filter combination.`}
            </p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-semibold hover:bg-indigo-100"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Task</span>
            </button>
          </div>
        ) : (
          filteredTasks.map((t) => {
            const isCompleted = t.status === "Completed";
            const isInProgress = t.status === "In Progress";
            const isSkipped = t.status === "Skipped";
            const isOverdue = t.dueDate && new Date(t.dueDate) < new Date() && !isCompleted && !isSkipped;

            return (
              <div
                key={t._id}
                className={`group rounded-2xl border transition p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isCompleted
                    ? "bg-slate-50/50 dark:bg-slate-900/30 border-slate-200 dark:border-slate-800/80 opacity-75"
                    : isSkipped
                    ? "bg-slate-50/30 dark:bg-slate-900/20 border-slate-200 dark:border-slate-800/60 opacity-60"
                    : "bg-white dark:bg-[#1E293B] border-slate-200/90 dark:border-slate-800 shadow-xs hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                {/* Left: Checkbox & Info */}
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(t)}
                    title={isCompleted ? "Mark incomplete" : "Mark completed"}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition shrink-0 ${
                      isCompleted
                        ? "bg-teal-600 border-teal-600 text-white"
                        : isInProgress
                        ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-amber-600"
                        : "border-slate-300 dark:border-slate-600 hover:border-indigo-500"
                    }`}
                  >
                    {isCompleted && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {!isCompleted && isInProgress && <span className="w-2 h-2 rounded-full bg-amber-500" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          isCompleted
                            ? "line-through text-slate-400 dark:text-slate-500"
                            : isSkipped
                            ? "italic text-slate-400 dark:text-slate-500"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {t.title}
                      </span>

                      {/* Priority Tag */}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          t.priority === "high"
                            ? "bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50"
                            : t.priority === "medium"
                            ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/50"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {t.priority}
                      </span>

                      {/* Subject Pill */}
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#243B80]/10 dark:bg-indigo-950/60 text-[#243B80] dark:text-[#818CF8]">
                        {t.subject}
                      </span>

                      {/* Origin Pill */}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.origin === "spaced-repetition"
                          ? "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                          : t.origin === "system-recommended"
                          ? "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-800"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}>
                        {t.origin === "spaced-repetition" ? "Spaced Repetition" : t.origin === "system-recommended" ? "System Recommendation" : "Self-planned"}
                      </span>

                      {/* Status Tag */}
                      {isSkipped && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-500">
                          Skipped
                        </span>
                      )}
                      {isInProgress && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
                          In Progress
                        </span>
                      )}
                    </div>

                    {t.description && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {t.description}
                      </p>
                    )}

                    {/* Metadata line */}
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      {t.topic && (
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Topic: {t.topic}
                        </span>
                      )}
                      <span className="flex items-center gap-1 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{t.plannedDurationMinutes || 30} mins</span>
                      </span>

                      {t.dueDate && (
                        <span
                          className={`flex items-center gap-1 font-mono text-[11px] ${
                            isOverdue
                              ? "text-red-600 dark:text-red-400 font-bold"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {isOverdue ? "Overdue: " : "Due: "}
                            {new Date(t.dueDate).toLocaleDateString()}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  {!isCompleted && !isSkipped && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/timer?taskId=${t._id}&subject=${encodeURIComponent(
                            t.subject || "Java"
                          )}&topic=${encodeURIComponent(t.topic || "Core")}&duration=${t.plannedDurationMinutes || 45}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold transition shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Start Session</span>
                    </button>
                  )}

                  {/* Edit button */}
                  <button
                    type="button"
                    onClick={() => setEditingTask(t)}
                    title="Edit task details"
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>

                  {/* Reschedule button */}
                  {!isCompleted && (
                    <button
                      type="button"
                      onClick={() => {
                        setReschedulingTask(t);
                        setRescheduleDate(t.dueDate ? t.dueDate.slice(0, 10) : "");
                      }}
                      title="Reschedule due date"
                      className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}

                  {/* Skip button */}
                  {!isCompleted && !isSkipped && (
                    <button
                      type="button"
                      onClick={() => handleSkipTask(t)}
                      title="Skip this task"
                      className="p-2 rounded-xl text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  )}

                  {/* Delete button */}
                  <button
                    type="button"
                    onClick={() => handleDeleteTask(t._id)}
                    title="Delete task"
                    className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* CREATE TASK MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-7 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Create New Study Task
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="mt-4 space-y-4">
              {error && (
                <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-600">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Task Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Master Exception Handling Fundamentals"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Study Objective
                </label>
                <textarea
                  rows="2"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Review checked vs unchecked exceptions and try-catch blocks..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="Java">Java</option>
                    <option value="DBMS">DBMS</option>
                    <option value="Python">Python</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Topic
                  </label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Polymorphism"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Duration (mins)
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="180"
                    step="5"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold transition shadow-xs disabled:opacity-60"
                >
                  {submitting ? "Saving…" : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT TASK MODAL */}
      {editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-7 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Edit Study Task
              </h2>
              <button
                type="button"
                onClick={() => setEditingTask(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editingTask.title}
                  onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows="2"
                  value={editingTask.description || ""}
                  onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Subject
                  </label>
                  <select
                    value={editingTask.subject}
                    onChange={(e) => setEditingTask({ ...editingTask, subject: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="Java">Java</option>
                    <option value="DBMS">DBMS</option>
                    <option value="Python">Python</option>
                    <option value="General">General</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={editingTask.priority}
                    onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={editingTask.status}
                    onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Skipped">Skipped</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Planned Mins
                  </label>
                  <input
                    type="number"
                    value={editingTask.plannedDurationMinutes || 30}
                    onChange={(e) => setEditingTask({ ...editingTask, plannedDurationMinutes: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold transition shadow-xs disabled:opacity-60"
                >
                  {submitting ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {reschedulingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Reschedule Study Task
              </h2>
              <button
                type="button"
                onClick={() => setReschedulingTask(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Choose a new target completion date for:{" "}
                <strong className="text-slate-900 dark:text-white">{reschedulingTask.title}</strong>
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  New Due Date
                </label>
                <input
                  type="date"
                  required
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReschedulingTask(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] text-white text-xs font-bold transition"
                >
                  {submitting ? "Rescheduling…" : "Set New Date"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
