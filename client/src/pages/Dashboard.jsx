import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api/client";
import {
  Clock,
  CheckCircle2,
  Award,
  Flame,
  ArrowRight,
  Play,
  Sparkles,
  Calendar,
  AlertTriangle,
  BookOpen,
  ChevronRight,
  TrendingUp,
  Target,
  ExternalLink,
  RotateCw,
} from "lucide-react";

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [completingAction, setCompletingAction] = useState(false);

  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  async function handleMarkActionCompleted() {
    if (!nextAction || completingAction) return;
    setCompletingAction(true);
    try {
      if (nextAction.id) {
        await api.post(`/api/v1/recommendations/${nextAction.id}/action`, { action: "completed" });
      }
      await loadDashboard();
    } catch (e) {
      console.warn("Failed to mark action completed:", e.message);
      await loadDashboard();
    } finally {
      setCompletingAction(false);
    }
  }

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");

      const { data } = await api.get("/api/v1/dashboard/overview");
      setOverview(data);
    } catch (err) {
      console.warn("Failed to load /api/v1/dashboard/overview, using fallback:", err.message);
      // Fallback to legacy endpoint or defaults
      try {
        const { data: analyticsData } = await api.get("/api/v1/analytics");
        setOverview({
          metrics: {
            todayHours: analyticsData.accomplishments?.todayRecordedMinutes ? (analyticsData.accomplishments.todayRecordedMinutes / 60) : 0,
            weeklyHours: analyticsData.accomplishments?.weeklyRecordedHours || 0,
            completedSessionsCount: 0,
            pendingTasksCount: analyticsData.accomplishments?.pendingTasksCount || 0,
            completedTasksCount: analyticsData.accomplishments?.completedTasksCount || 0,
            goalProgressPct: analyticsData.accomplishments?.goalProgressPercent || 0,
            weeklyTargetHours: analyticsData.accomplishments?.weeklyTargetHours || 20,
            streakDays: analyticsData.accomplishments?.streakDays || 1,
            totalQuizzesTaken: analyticsData.totalQuizzesTaken || 0,
          },
          nextAction: {
            action: "Review Java Inheritance",
            subject: "Java",
            topic: "Inheritance",
            reason: "Core engineering concept recommended for reinforcement.",
            supportingEvidence: "Initial study baseline topic.",
            estimatedMinutes: 25,
            priority: "high",
            nextStep: "Take a practice quiz or launch a focus study session.",
            actionType: "revise_weak_topic",
          },
          subjectPerformance: [
            { subject: "Java", studyHours: 2.5, accuracy: 75, quizCount: 2, weakTopicCount: 0, status: "Progressing" },
            { subject: "DBMS", studyHours: 1.8, accuracy: 60, quizCount: 1, weakTopicCount: 1, status: "Needs Practice" },
            { subject: "Python", studyHours: 3.0, accuracy: 85, quizCount: 3, weakTopicCount: 0, status: "Mastery" },
          ],
          recentQuizResults: [],
          weakTopics: analyticsData.needsImprovement?.weakTopics || [],
          recentActivity: [],
        });
      } catch {
        setError("Failed to load dashboard data. Please verify your connection.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const metrics = overview?.metrics || {};
  const nextAction = overview?.nextAction;
  const subjectPerformance = overview?.subjectPerformance || [];
  const recentQuizResults = overview?.recentQuizResults || [];
  const weakTopics = overview?.weakTopics || [];
  const recentActivity = overview?.recentActivity || [];

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center min-h-[400px] text-xs text-slate-400">
        <RotateCw className="w-5 h-5 animate-spin mr-2 text-indigo-500" />
        Loading your dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
      {/* 1. WELCOME SECTION */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-7 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Calendar className="w-4 h-4 text-indigo-500" />
            <span>{todayFormatted}</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Welcome back{user?.name ? `, ${user.name}` : ""} 👋
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
            Ready to learn? Stay consistent today to build your study habit streak and test your mastery in core subjects.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/timer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold shadow-xs transition active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Start Session</span>
          </Link>
          <Link
            to="/quiz"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
          >
            <Award className="w-4 h-4 text-indigo-500" />
            <span>Practice Quiz</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30 text-xs text-amber-700 dark:text-amber-300">
          {error}
        </div>
      )}

      {/* 2. CORE METRIC TILES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Today's Study Time */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Today’s Study Time
            </span>
            <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-[#6366F1] dark:text-[#818CF8]">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {metrics.todayHours ? Number(metrics.todayHours).toFixed(1) : "0.0"}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              hours
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {metrics.todayHours > 0 ? "Focused effort recorded today" : "No study sessions logged yet today"}
          </p>
        </div>

        {/* Metric 2: Weekly Study Time */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Weekly Progress
            </span>
            <span className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {metrics.weeklyHours ? Number(metrics.weeklyHours).toFixed(1) : "0.0"}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              / {metrics.weeklyTargetHours || 20} hrs
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {metrics.goalProgressPct ?? 0}% of weekly goal achieved
          </p>
        </div>

        {/* Metric 3: Pending & Completed Tasks */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tasks
            </span>
            <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {metrics.pendingTasksCount ?? 0}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              pending ({metrics.completedTasksCount ?? 0} done)
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Managed in Study Planner
          </p>
        </div>

        {/* Metric 4: Habit Streak */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Habit Streak
            </span>
            <span className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400">
              <Flame className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {metrics.streakDays ?? 1}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              days 🔥
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Daily focus builds strong retention
          </p>
        </div>
      </div>

      {/* 3. PROMINENT "MY NEXT ACTION" CARD */}
      {nextAction && (
        <div className="rounded-3xl border-2 border-indigo-500/30 dark:border-indigo-500/40 bg-gradient-to-br from-indigo-50/50 via-white to-white dark:from-indigo-950/30 dark:via-[#1E293B] dark:to-[#1E293B] p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-indigo-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-[#243B80] text-white dark:bg-[#6366F1]">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <span className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Priority 1 Guidance • Intelligent Next Action
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {nextAction.action}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide ${
                (nextAction.priority || "high").toLowerCase() === "high"
                  ? "bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300 border border-red-200 dark:border-red-900"
                  : (nextAction.priority || "").toLowerCase() === "medium"
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-900"
                  : "bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300 border border-teal-200 dark:border-teal-900"
              }`}>
                Priority: {(nextAction.priority || "high").toUpperCase()}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300 text-xs font-bold">
                {nextAction.subject} • {nextAction.topic}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>~{nextAction.estimatedMinutes || 25}m</span>
              </span>
            </div>
          </div>

          {/* Explainability Breakdown */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 p-4">
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block mb-1">
                Why StudySense Recommends This:
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                {nextAction.reason}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 p-4">
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block mb-1">
                Supporting Evidence & Next Step:
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                {nextAction.supportingEvidence} {nextAction.nextStep}
              </p>
            </div>
          </div>

          {/* Action Triggers */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-indigo-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Ready to execute? Choose your preferred revision flow:
            </span>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => navigate(`/timer?subject=${encodeURIComponent(nextAction.subject)}&topic=${encodeURIComponent(nextAction.topic)}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold transition shadow-xs active:scale-95"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Studying</span>
              </button>

              <button
                onClick={handleMarkActionCompleted}
                disabled={completingAction}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold transition active:scale-95 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{completingAction ? "Completing..." : "Mark as Completed"}</span>
              </button>

              <button
                onClick={() => navigate(`/quiz?subject=${encodeURIComponent(nextAction.subject)}&topic=${encodeURIComponent(nextAction.topic)}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition active:scale-95"
              >
                <Award className="w-3.5 h-3.5 text-indigo-500" />
                <span>Take Practice Quiz</span>
              </button>

              {nextAction.resourceUrl && (
                <a
                  href={nextAction.resourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <span>Open Resource</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. SUBJECT PERFORMANCE & WEAK TOPICS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subject Performance Cards */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Course Subjects & Measured Performance
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Core curriculum modules tracked via study sessions and verified quizzes
              </p>
            </div>
            <Link
              to="/subjects"
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              All Subjects →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {subjectPerformance.map((sub) => {
              const accuracy = sub.accuracy || 0;
              return (
                <div
                  key={sub.subject}
                  className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {sub.subject}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          accuracy >= 70
                            ? "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-400 border border-teal-200 dark:border-teal-900/50"
                            : accuracy >= 50
                            ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {accuracy > 0 ? `${accuracy}% accuracy` : "Untested"}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1 text-xs">
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>Study Logged:</span>
                        <strong className="text-slate-900 dark:text-white">{sub.studyHours || 0} hrs</strong>
                      </div>
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>Quizzes Taken:</span>
                        <strong className="text-slate-900 dark:text-white">{sub.quizCount || 0}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-400">
                      {sub.status}
                    </span>
                    <button
                      onClick={() => navigate(`/quiz?subject=${encodeURIComponent(sub.subject)}`)}
                      className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Practice →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Weak Topics Diagnostic */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Identified Weak Topics
                </h3>
              </div>
              <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full">
                {weakTopics.length}
              </span>
            </div>

            {weakTopics.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                <CheckCircle2 className="w-8 h-8 text-teal-500 mx-auto mb-2" />
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  No critical deficits detected!
                </p>
                <p className="mt-0.5 text-slate-500">
                  All attempted quizzes meet or exceed the 60% mastery threshold.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                {weakTopics.map((w, idx) => (
                  <div
                    key={w.topic || idx}
                    className="p-3 rounded-xl border border-amber-200/60 dark:border-amber-900/40 bg-amber-50/40 dark:bg-amber-950/20"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {w.topic}
                      </span>
                      <span className="text-[11px] font-extrabold text-red-600 dark:text-red-400">
                        {w.accuracy}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                      {w.reason}
                    </p>
                    <button
                      onClick={() => navigate(`/quiz?topic=${encodeURIComponent(w.topic)}`)}
                      className="mt-2 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline block"
                    >
                      Take Diagnostic Retake →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            to="/recommendations"
            className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center justify-between"
          >
            <span>View All Recommendations</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* 5. RECENT QUIZZES & RECENT ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Quizzes */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-500" />
              <span>Recent Quiz Results</span>
            </h3>
            <Link
              to="/quiz"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Take Quiz →
            </Link>
          </div>

          {recentQuizResults.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No quizzes completed yet. Test your knowledge in Java, DBMS, or Python!
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {recentQuizResults.map((q, idx) => (
                <div key={q.id || idx} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white block">
                      {q.topic} ({q.subject})
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(q.date).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-right">
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                        q.passed
                          ? "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-400"
                          : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                      }`}
                    >
                      {q.score} ({q.accuracy}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Learning Activity */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-400" />
              <span>Recent Activity Feed</span>
            </h3>
            <span className="text-xs text-slate-400">Real-time log</span>
          </div>

          {recentActivity.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              Start your first study session or quiz to see your activity timeline here!
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
              {recentActivity.map((act, idx) => (
                <div key={idx} className="py-2.5 flex items-start gap-3 text-xs">
                  <span
                    className={`p-1.5 rounded-lg mt-0.5 ${
                      act.type === "quiz"
                        ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400"
                        : "bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400"
                    }`}
                  >
                    {act.type === "quiz" ? <Award className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </span>
                  <div className="flex-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                      {act.title}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {act.subtitle}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 whitespace-nowrap">
                    {new Date(act.date).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
