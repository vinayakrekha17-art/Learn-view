import { useState, useEffect, useCallback } from "react";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";
import { computeAnalytics } from "../analytics/analyticsEngine";
import SubjectManager from "../components/SubjectManager";
import SubjectAnalyticsCard from "../components/SubjectAnalyticsCard";
import { BookOpen, RefreshCw } from "lucide-react";

export default function Subjects() {
  const [subjects, setSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      // 1. Fetch genuine subjects from database
      const [subjectsRes, sessionsRes] = await Promise.allSettled([
        api.get("/api/subjects"),
        api.get("/api/study/history"),
      ]);

      let loadedSubjects = [];
      if (subjectsRes.status === "fulfilled" && Array.isArray(subjectsRes.value.data)) {
        loadedSubjects = subjectsRes.value.data.map((s) => ({
          id: s._id || s.id,
          name: s.name,
          color: s.color || "#6366f1",
          weeklyTarget: Number(s.weeklyTarget) || (s.targetDailyMinutes ? Math.round((s.targetDailyMinutes * 7) / 60) : 5),
          targetDailyMinutes: s.targetDailyMinutes || 60,
          code: s.code || "",
          description: s.description || "",
        }));
      } else {
        loadedSubjects = studySenseStore.getSubjects();
      }

      let loadedSessions = [];
      if (sessionsRes.status === "fulfilled" && Array.isArray(sessionsRes.value.data)) {
        loadedSessions = sessionsRes.value.data.map((sess) => ({
          id: sess._id || sess.id,
          subjectName: sess.subject,
          duration: Number(sess.duration || sess.activeDurationSeconds) || 0,
          date: sess.date ? new Date(sess.date).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
          notes: sess.notes || "",
        }));
      } else {
        loadedSessions = studySenseStore.getSessions();
      }

      setSubjects(loadedSubjects);
      setSessions(loadedSessions);

      // Compute genuine analytics
      const rawGoals = studySenseStore.getGoals();
      const rawSettings = studySenseStore.getSettings();
      const calculated = computeAnalytics(loadedSessions, loadedSubjects, rawGoals, rawSettings);
      setAnalytics(calculated);
    } catch (err) {
      console.error("Error loading subjects data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsub = studySenseStore.subscribe(loadData);
    return unsub;
  }, [loadData]);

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

      {/* Subject Management Form & List */}
      <SubjectManager subjects={subjects} onUpdate={loadData} />

      {/* Detailed Subject Performance & Analytics Breakdown */}
      {analytics && <SubjectAnalyticsCard subjects={analytics.subjects} />}
    </div>
  );
}
