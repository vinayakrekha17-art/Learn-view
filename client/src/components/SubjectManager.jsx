import { useState } from "react";
import api from "../api/client";
import { BookOpen, Edit2, Trash2, AlertCircle } from "lucide-react";

function normalizeSubject(s, fallback = {}) {
  const weeklyTarget =
    s?.weeklyTarget != null && Number(s.weeklyTarget) > 0
      ? Number(s.weeklyTarget)
      : s?.targetDailyMinutes
      ? Math.max(1, Math.round((Number(s.targetDailyMinutes) * 7) / 60))
      : Number(fallback.weeklyTarget) || 5;
  return {
    id: s?._id || s?.id || fallback.id,
    _id: s?._id || s?.id || fallback.id,
    name: s?.name || fallback.name,
    color: s?.color || fallback.color || "#6366f1",
    weeklyTarget,
    targetDailyMinutes: s?.targetDailyMinutes || Math.max(1, Math.round((weeklyTarget * 60) / 7)),
    code: s?.code || "",
    description: s?.description || "",
  };
}

export default function SubjectManager({
  subjects = [],
  onUpdate,
  onSubjectAdded,
  onSubjectUpdated,
  onSubjectDeleted,
}) {
  const [newSubject, setNewSubject] = useState("");
  const [newColor, setNewColor] = useState("#6366f1");
  const [newTarget, setNewTarget] = useState(5);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("#6366f1");
  const [editTarget, setEditTarget] = useState(5);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const addSubject = async (e) => {
    e?.preventDefault();
    const trimmed = newSubject.trim();
    if (!trimmed) {
      setError("Please enter a subject name.");
      return;
    }

    const parsedTarget = Number(newTarget);
    if (!Number.isFinite(parsedTarget) || parsedTarget < 1 || parsedTarget > 100) {
      setError("Weekly target must be between 1 and 100 hours.");
      return;
    }

    const duplicate = subjects.some(
      (s) => s.name?.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setError(`"${trimmed}" is already in your subjects list.`);
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const { data } = await api.post("/api/subjects", {
        name: trimmed,
        color: newColor,
        weeklyTarget: parsedTarget,
      });

      const created = normalizeSubject(data, {
        name: trimmed,
        color: newColor,
        weeklyTarget: parsedTarget,
      });

      setNewSubject("");
      setNewTarget(5);
      if (onSubjectAdded) {
        onSubjectAdded(created);
      } else {
        onUpdate?.();
      }
    } catch (err) {
      console.error("Failed to add subject:", err);
      setError(err.response?.data?.error || "Failed to add subject. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (sub) => {
    setEditingId(sub.id || sub._id);
    setEditName(sub.name);
    setEditColor(sub.color || "#6366f1");
    setEditTarget(sub.weeklyTarget || 5);
    setError("");
  };

  const saveEdit = async (id) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      setError("Subject name cannot be empty.");
      return;
    }

    const parsedTarget = Number(editTarget);
    if (!Number.isFinite(parsedTarget) || parsedTarget < 1 || parsedTarget > 100) {
      setError("Weekly target must be between 1 and 100 hours.");
      return;
    }

    const duplicate = subjects.some(
      (s) => (s.id || s._id) !== id && s.name?.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setError(`Another subject named "${trimmed}" already exists.`);
      return;
    }

    setError("");

    try {
      const { data } = await api.put(`/api/subjects/${id}`, {
        name: trimmed,
        color: editColor,
        weeklyTarget: parsedTarget,
      });

      const updated = normalizeSubject(data, {
        id,
        name: trimmed,
        color: editColor,
        weeklyTarget: parsedTarget,
      });

      setEditingId(null);
      if (onSubjectUpdated) {
        onSubjectUpdated(updated);
      } else {
        onUpdate?.();
      }
    } catch (err) {
      console.error("Failed to update subject:", err);
      setError(err.response?.data?.error || "Failed to update subject.");
    }
  };

  const deleteSubject = async (id, name) => {
    if (!window.confirm(`Delete "${name}"? This won't delete past study logs.`)) return;

    setError("");
    try {
      await api.delete(`/api/subjects/${id}`);
      if (onSubjectDeleted) {
        onSubjectDeleted(id);
      } else {
        onUpdate?.();
      }
    } catch (err) {
      console.error("Failed to delete subject:", err);
      setError(err.response?.data?.error || "Failed to delete subject.");
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Course Management
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Your Subjects & Targets</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Define subject colors and weekly target study hours to calibrate your analytics.
          </p>
        </div>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          {subjects.length} {subjects.length === 1 ? "Subject" : "Subjects"} Active
        </span>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-xs font-medium text-red-600 dark:text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Add New Subject Form */}
      <form onSubmit={addSubject} className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-4">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Subject Name</label>
          <input
            type="text"
            placeholder="e.g. Algorithms & Data Structures"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="w-28">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Target (hrs/wk)</label>
          <input
            type="number"
            min="1"
            max="40"
            value={newTarget}
            onChange={(e) => setNewTarget(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Color</label>
          <div className="mt-1 flex items-center gap-1.5">
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="h-9 w-10 cursor-pointer rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent p-0.5"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-xs font-bold text-white transition active:scale-95 shadow-sm"
        >
          {submitting ? "Adding..." : "+ Add Subject"}
        </button>
      </form>

      {/* Subject List Cards */}
      {subjects.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 p-8 text-center">
          <BookOpen className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No subjects added yet</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Enter a subject name, set your weekly target hours, and click Add Subject to start organizing your courses.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((sub) => {
            const subId = sub.id || sub._id;
            const isEditing = editingId === subId;

            if (isEditing) {
              return (
                <div
                  key={subId}
                  className="rounded-2xl border border-indigo-500 bg-indigo-50/30 dark:bg-slate-900 p-4 shadow-md"
                >
                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Subject Name</label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                    </div>

                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Weekly Target (h)</label>
                        <input
                          type="number"
                          min="1"
                          max="40"
                          value={editTarget}
                          onChange={(e) => setEditTarget(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Color</label>
                        <input
                          type="color"
                          value={editColor}
                          onChange={(e) => setEditColor(e.target.value)}
                          className="mt-1 h-8 w-10 rounded border border-slate-200 dark:border-slate-700 bg-transparent p-0.5 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(subId)}
                        className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-500 shadow-xs"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={subId}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 transition hover:border-indigo-300 dark:hover:border-indigo-800 shadow-2xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0 shadow-xs"
                        style={{ backgroundColor: sub.color || "#6366f1" }}
                      />
                      <h3 className="font-bold text-slate-900 dark:text-white truncate text-sm" title={sub.name}>
                        {sub.name}
                      </h3>
                    </div>
                    <span className="shrink-0 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {sub.weeklyTarget || 5}h / wk
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-slate-200/60 dark:border-slate-800/80 pt-2.5">
                  <button
                    type="button"
                    onClick={() => startEdit(sub)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 transition hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSubject(subId, sub.name)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
