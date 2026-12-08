import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import { computeAnalytics } from "../analytics/analyticsEngine";
import SubjectManager from "../components/SubjectManager";
import SubjectAnalyticsCard from "../components/SubjectAnalyticsCard";
import { BookOpen, AlertCircle } from "lucide-react";

function mapServerSubject(s) {
  const weeklyTarget =
    s.weeklyTarget != null && Number(s.weeklyTarget) > 0
      ? Number(s.weeklyTarget)
      : s.targetDailyMinutes
      ? Math.max(1, Math.round((Number(s.targetDailyMinutes) * 7) / 60))
      : 5;
  return {
    id: s._id || s.id,
    _id: s._id || s.id,
    name: s.name,
    color: s.color || "#6366f1",
    weeklyTarget,
    targetDailyMinutes: s.targetDailyMinutes || Math.max(1, Math.round((weeklyTarget * 60) / 7)),
    code: s.code || "",
    description: s.description || "",
  };
}

export default function Subjects() {
  const [subjects, setSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const recomputeProgress = useCallback((nextSubjects, currentSessions) => {
    const calculated = computeAnalytics(currentSessions, nextSubjects, [], {});
    setAnalytics(calculated);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoadError("");
      // 1. Fetch genuine subjects and study history from database
      const [subjectsRes, sessionsRes] = await Promise.allSettled([
        api.get("/api/subjects"),
        api.get("/api/study/history", { params: { limit: 500 } }),
      ]);

      let loadedSubjects = [];
      if (subjectsRes.status === "fulfilled" && Array.isArray(subjectsRes.value.data)) {
        loadedSubjects = subjectsRes.value.data.map(mapServerSubject);
      } else {
        setLoadError("Unable to load your saved subjects from the server.");
      }

      let loadedSessions = [];
      if (sessionsRes.status === "fulfilled" && Array.isArray(sessionsRes.value.data)) {
        loadedSessions = sessionsRes.value.data
          .filter(
            (sess) =>
              sess.status !== "abandoned" &&
              sess.status !== "active" &&
              sess.status !== "paused"
          )
          .map((sess) => ({
            id: sess._id || sess.id,
            subjectName: sess.subject,
            duration: Number(sess.activeDurationSeconds || sess.duration) || 0,
            status: sess.status || "completed",
            date: sess.date || sess.createdAt,
            notes: sess.notes || "",
          }));
      }

      setSubjects(loadedSubjects);
      setSessions(loadedSessions);
      recomputeProgress(loadedSubjects, loadedSessions);
    } catch (err) {
      console.error("Error loading subjects data:", err);
      setLoadError("Failed to load subjects data.");
    } finally {
      setLoading(false);
    }
  }, [recomputeProgress]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubjectAdded = (created) => {
    setSubjects((prev) => {
      const exists = prev.some((s) => (s.id || s._id) === (created.id || created._id));
      const next = exists
        ? prev.map((s) => ((s.id || s._id) === (created.id || created._id) ? created : s))
        : [...prev, created].sort((a, b) => a.name.localeCompare(b.name));
      recomputeProgress(next, sessions);
      return next;
    });
  };

  const handleSubjectUpdated = (updated) => {
    setSubjects((prev) => {
      const next = prev
        .map((s) => ((s.id || s._id) === (updated.id || updated._id) ? updated : s))
        .sort((a, b) => a.name.localeCompare(b.name));
      recomputeProgress(next, sessions);
      return next;
    });
    // Refresh session history in case subject rename updated past study session names
    loadData();
  };

  const handleSubjectDeleted = (deletedId) => {
    setSubjects((prev) => {
      const next = prev.filter((s) => (s.id || s._id) !== deletedId);
      recomputeProgress(next, sessions);
      return next;
    });
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <BookOpen className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Curriculum Architecture
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Course & Subject Management
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure weekly target study hours for each course. The recommendation engine evaluates these targets to generate balance suggestions.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-3 text-xs font-medium text-red-600 dark:text-red-400">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Subject Management Form & List */}
      <SubjectManager
        subjects={subjects}
        onUpdate={loadData}
        onSubjectAdded={handleSubjectAdded}
        onSubjectUpdated={handleSubjectUpdated}
        onSubjectDeleted={handleSubjectDeleted}
      />

      {/* Detailed Subject Performance & Analytics Breakdown */}
      {loading && !analytics ? (
        <div className="p-6 text-center text-xs text-slate-400">Loading subjects...</div>
      ) : (
        <SubjectAnalyticsCard
          subjects={(analytics?.subjects || []).filter((sub) =>
            subjects.some((reg) => reg.name.trim().toLowerCase() === sub.name.trim().toLowerCase())
          )}
        />
      )}
    </div>
  );
}
