import React, { useState, useEffect } from "react";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";
import { computeAnalytics } from "../analytics/analyticsEngine";
import { generateRecommendations, getNextStudyAction } from "../recommendations/recommendationEngine";
import NextActionCard from "../components/NextActionCard";
import { Sparkles, Calendar, CheckCircle2 } from "lucide-react";

export default function NextAction() {
  const [nextAction, setNextAction] = useState(null);
  const [plannedActions, setPlannedActions] = useState([]);

  const loadData = async () => {
    // 1. First try API
    try {
      const { data } = await api.get("/api/v1/recommendations");
      if (data.recommendations && data.recommendations.length > 0) {
        const top = data.recommendations[0];
        setNextAction({
          id: top._id,
          subjectId: top.subject,
          subjectName: top.subject,
          recommendedTimeMinutes: top.estimatedDurationMinutes || 25,
          reason: top.reason,
          evidence: top.supportingEvidence,
          priority: top.priority || "high",
        });
      }
    } catch {
      // fallback to local engine
      const rawSessions = studySenseStore.getSessions();
      const rawSubjects = studySenseStore.getSubjects();
      const rawGoals = studySenseStore.getGoals();
      const rawSettings = studySenseStore.getSettings();

      const analytics = computeAnalytics(rawSessions, rawSubjects, rawGoals, rawSettings);
      const recs = generateRecommendations(analytics);
      const action = getNextStudyAction(recs, analytics);
      setNextAction(action);
    }

    setPlannedActions(studySenseStore.getPlannedActions());
  };

  useEffect(() => {
    loadData();
    const unsub = studySenseStore.subscribe(loadData);
    return unsub;
  }, []);

  const handleStatusChange = (id, status) => {
    studySenseStore.updatePlannedActionStatus(id, status);
    loadData();
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto animate-fade-in">
      <div className="border-b border-slate-200/90 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-5 h-5" />
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Decisive Action Planning
          </span>
        </div>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          My Next Study Action
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Directly bridge the gap from learning analytics to study execution with prioritized, evidence-backed actions.
        </p>
      </div>

      {/* Spotlight Card */}
      <NextActionCard action={nextAction} onActionAdded={loadData} />

      {/* Planned Study Tasks List */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              My Active Study Plan ({plannedActions.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Planned actions accepted from system recommendations
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400">Study Queue</span>
        </div>

        <div className="mt-4 space-y-3">
          {plannedActions.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No planned study actions queued yet. Click "Add to Study Plan" on the card above to schedule tasks.
            </div>
          ) : (
            plannedActions.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-4 transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{item.subjectName}</span>
                    <span className="rounded-full border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      {item.durationMinutes} min
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Scheduled: {item.scheduledDate}
                    </span>
                  </div>
                  {item.reason && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Rationale: {item.reason}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {item.status === "planned" && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(item.id, "completed")}
                      className="rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-700 transition"
                    >
                      ✓ Mark Completed
                    </button>
                  )}
                  {item.status === "completed" && (
                    <span className="text-xs font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Completed</span>
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
