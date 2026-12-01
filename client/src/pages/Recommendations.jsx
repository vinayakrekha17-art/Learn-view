import { useState, useEffect } from "react";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";
import { computeAnalytics } from "../analytics/analyticsEngine";
import { generateRecommendations } from "../recommendations/recommendationEngine";
import RecommendationItem from "../components/RecommendationItem";
import { Compass, Sparkles, Filter, CheckCircle2, Clock } from "lucide-react";

export default function Recommendations() {
  const [recommendations, setRecommendations] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    let recs = [];

    // 1. Fetch from v1 backend API
    try {
      const { data } = await api.get("/api/v1/recommendations");
      if (data.recommendations && data.recommendations.length > 0) {
        recs = data.recommendations.map((r) => ({
          ...r,
          id: r._id || r.id,
          recommendation: r.title || r.recommendation,
          ruleName: r.type ? r.type.replace(/_/g, " ") : "StudySense Guideline",
        }));
      }
    } catch {
      // ignore
    }

    // 2. Client-side rule engine fallback
    if (recs.length === 0) {
      const rawSessions = studySenseStore.getSessions();
      const rawSubjects = studySenseStore.getSubjects();
      const rawGoals = studySenseStore.getGoals();
      const rawSettings = studySenseStore.getSettings();

      const analytics = computeAnalytics(rawSessions, rawSubjects, rawGoals, rawSettings);
      const computedRecs = generateRecommendations(analytics);

      const storedRecs = studySenseStore.getRecommendations();
      recs = computedRecs.map((r) => {
        const match = storedRecs.find((sr) => sr.id === r.id);
        return match ? { ...r, status: match.status } : r;
      });
      studySenseStore.saveRecommendations(recs);
    }

    setRecommendations(recs);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    const unsub = studySenseStore.subscribe(loadData);
    return unsub;
  }, []);

  const filtered = recommendations.filter((r) => {
    if (filter === "all") return true;
    if (filter === "today") return r.priority === "high" || r.status === "pending";
    if (filter === "weak") return r.ruleId?.includes("WEAK") || r.actionType === "weak_topic_remediation";
    if (filter === "pending") return r.status === "pending" || r.status === "accepted";
    if (filter === "completed") return r.status === "completed";
    return true;
  });

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Compass className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Actionable Guidance Engine
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Study Recommendations
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            5-tier explainable guidance engine: urgent tasks, weak-topic remediation, time-fitted micro-sessions, follow-up quizzes, and advancement.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: "all", label: `All Recommendations (${recommendations.length})` },
          { id: "today", label: "Recommended for Today" },
          { id: "weak", label: "Topics Needing Revision" },
          { id: "pending", label: "Pending Revision Tasks" },
          { id: "completed", label: "Completed" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
              filter === tab.id
                ? "bg-[#243B80] dark:bg-[#6366F1] text-white shadow-2xs"
                : "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Recommendations Feed */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Formulating explainable recommendations from recent study data…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
            <Compass className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-300">
              No recommendations in this section
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Your study plan is up to date. Complete study sessions and quizzes to trigger fresh guidance.
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <RecommendationItem
              key={item.id}
              item={item}
              onStatusChange={loadData}
            />
          ))
        )}
      </div>

      {/* Transparent Rules Specification Box */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-7 shadow-xs space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-500" />
          <span>Rule Engine Transparency & 5 Priorities</span>
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          StudySense rejects "black box" heuristics. Every recommendation is deterministically triggered by verifiable formal conditions:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="font-bold text-red-600 dark:text-red-400 block mb-1">
              Priority 1: Overdue & Urgent Deadlines
            </span>
            <p className="text-slate-600 dark:text-slate-400">
              Immediately surfaces coursework and tasks due today or overdue with high urgency.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="font-bold text-amber-600 dark:text-amber-400 block mb-1">
              Priority 2: Persistent Weak Topics
            </span>
            <p className="text-slate-600 dark:text-slate-400">
              Triggered when quiz accuracy &lt; 60% with verified difficulty across 3+ questions. Links approved textbook resources.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="font-bold text-indigo-600 dark:text-indigo-400 block mb-1">
              Priority 3: Time-Fitted Study Blocks
            </span>
            <p className="text-slate-600 dark:text-slate-400">
              Generates focused 25–45 minute study slots matching available gaps in student schedule.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="font-bold text-teal-600 dark:text-teal-400 block mb-1">
              Priority 4: Follow-Up Re-assessment
            </span>
            <p className="text-slate-600 dark:text-slate-400">
              Prompts follow-up quiz after reviewing revision material to measure pre- vs post-revision delta.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
