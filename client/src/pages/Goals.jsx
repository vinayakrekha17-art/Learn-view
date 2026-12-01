import React, { useState, useEffect } from "react";
import studySenseStore from "../data/studySenseStore";
import { computeAnalytics } from "../analytics/analyticsEngine";
import { Target, Clock, Award, CheckCircle2, TrendingUp, Sparkles, Save } from "lucide-react";

export default function Goals() {
  const [analytics, setAnalytics] = useState(null);
  const [dailyTarget, setDailyTarget] = useState(5);
  const [weeklyTarget, setWeeklyTarget] = useState(25);
  const [savedMessage, setSavedMessage] = useState("");

  const loadData = () => {
    const rawSessions = studySenseStore.getSessions();
    const rawSubjects = studySenseStore.getSubjects();
    const rawGoals = studySenseStore.getGoals();
    const rawSettings = studySenseStore.getSettings();

    setDailyTarget(rawSettings.dailyGoalHours ?? 5);
    setWeeklyTarget(rawSettings.weeklyGoalHours ?? 25);
    setAnalytics(computeAnalytics(rawSessions, rawSubjects, rawGoals, rawSettings));
  };

  useEffect(() => {
    loadData();
    const unsub = studySenseStore.subscribe(loadData);
    return unsub;
  }, []);

  const handleSaveGoals = (e) => {
    e.preventDefault();
    studySenseStore.updateGoals({
      dailyHours: Number(dailyTarget),
      weeklyHours: Number(weeklyTarget)
    });
    setSavedMessage("Study goals updated successfully!");
    setTimeout(() => setSavedMessage(""), 2500);
  };

  if (!analytics) {
    return (
      <div className="flex items-center justify-center p-12 text-xs text-slate-400">
        Loading target calibrations...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold tracking-wider uppercase text-indigo-600 dark:text-indigo-400">
              Benchmark Framework
            </span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Study Goals & Calibration
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Establish daily and weekly benchmark hours. StudySense compares your logged effort against these targets to detect deficit patterns.
          </p>
        </div>
      </div>

      {savedMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{savedMessage}</span>
        </div>
      )}

      {/* Goal Adjustment Form */}
      <form
        onSubmit={handleSaveGoals}
        className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <Target className="w-4 h-4 text-[#243B80] dark:text-[#818CF8]" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Configure Benchmark Target Hours
          </h2>
        </div>

        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Daily Study Goal (Hours / Day)
            </label>
            <div className="relative mt-1.5">
              <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="number"
                min="0.5"
                max="16"
                step="0.5"
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500 font-semibold"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Today's logged study:{" "}
              <span className="font-bold text-slate-700 dark:text-slate-300">
                {analytics.today.totalHours}h
              </span>{" "}
              ({analytics.today.progressPct}%)
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Weekly Study Goal (Hours / Week)
            </label>
            <div className="relative mt-1.5">
              <TrendingUp className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="number"
                min="5"
                max="80"
                step="1"
                value={weeklyTarget}
                onChange={(e) => setWeeklyTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500 font-semibold"
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              This week's progress:{" "}
              <span className="font-bold text-slate-700 dark:text-slate-300">
                {analytics.weekly.totalHours}h
              </span>{" "}
              ({analytics.weekly.progressPct}%)
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] px-5 py-2.5 text-xs font-bold text-white transition shadow-xs active:scale-95"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Benchmark Targets</span>
          </button>
        </div>
      </form>

      {/* Progress Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Daily Goal Card */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Daily Goal Breakdown
              </h3>
            </div>
            <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-full">
              {analytics.today.progressPct}%
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Completed Today:</span>
              <strong className="text-slate-900 dark:text-white">{analytics.today.totalHours} hrs</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Target Benchmark:</span>
              <strong className="text-indigo-600 dark:text-indigo-400">{analytics.today.goalHours} hrs</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Time Remaining:</span>
              <strong className="text-amber-600 dark:text-amber-400">{analytics.today.formattedRemaining}</strong>
            </div>

            <div className="pt-2">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-[#243B80] dark:bg-[#6366F1] transition-all duration-500 rounded-full"
                  style={{ width: `${Math.min(100, analytics.today.progressPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Weekly Goal Card */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Weekly Goal Breakdown
              </h3>
            </div>
            <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 rounded-full">
              {analytics.weekly.progressPct}%
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Completed This Week:</span>
              <strong className="text-slate-900 dark:text-white">{analytics.weekly.totalHours} hrs</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Target Benchmark:</span>
              <strong className="text-indigo-600 dark:text-indigo-400">{analytics.weekly.goalHours} hrs</strong>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Shortfall / Remaining:</span>
              <strong className="text-amber-600 dark:text-amber-400">{analytics.weekly.remainingHours} hrs</strong>
            </div>

            <div className="pt-2">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-[#243B80] to-[#6366F1] dark:from-[#6366F1] dark:to-[#818CF8] transition-all duration-500 rounded-full"
                  style={{ width: `${Math.min(100, analytics.weekly.progressPct)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
