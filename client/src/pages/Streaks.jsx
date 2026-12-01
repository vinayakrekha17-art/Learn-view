import { useState, useEffect } from "react";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";
import { computeAnalytics } from "../analytics/analyticsEngine";
import { formatHoursMinutes } from "../utils/formatTime";
import { Flame, Award } from "lucide-react";

export default function Streaks() {
  const [streak, setStreak] = useState(null);

  const fetchStreak = async () => {
    // 1. Compute from local store first
    const rawSessions = studySenseStore.getSessions();
    const rawSubjects = studySenseStore.getSubjects();
    const rawGoals = studySenseStore.getGoals();
    const rawSettings = studySenseStore.getSettings();
    const analytics = computeAnalytics(rawSessions, rawSubjects, rawGoals, rawSettings);

    const localStreakData = {
      currentStreak: analytics.today.currentStreak,
      bestStreak: analytics.today.bestStreak,
      todayTotal: analytics.today.totalSeconds,
      goalTarget: analytics.today.goalSeconds,
      dailyGoalHours: analytics.today.goalHours,
    };
    setStreak(localStreakData);

    // 2. Try API if connected
    try {
      const res = await api.get("/api/dashboard/streak");
      if (res.data) {
        setStreak(res.data);
      }
    } catch {
      // Local fallback active
    }
  };

  useEffect(() => {
    fetchStreak();
    const unsub = studySenseStore.subscribe(fetchStreak);
    return unsub;
  }, []);

  if (!streak) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        Loading habit streak details...
      </div>
    );
  }

  const progress = streak.goalTarget > 0
    ? Math.min((streak.todayTotal / streak.goalTarget) * 100, 100)
    : 0;

  return (
    <div className="space-y-8 max-w-5xl mx-auto animate-fade-in">
      <div className="border-b border-slate-200/90 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
            <Flame className="w-5 h-5" />
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Consistency & Milestones
          </span>
        </div>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Study Habit & Streaks
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Build uninterrupted daily learning momentum. Hit your daily target to preserve and expand your active streak.
        </p>
      </div>

      {/* Main Streak Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-3xl border border-orange-200/80 dark:border-orange-900/50 bg-gradient-to-br from-orange-50/40 via-white to-white dark:from-orange-950/20 dark:via-[#1E293B] dark:to-[#1E293B] p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="p-2.5 rounded-2xl bg-orange-100 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400">
              <Flame className="w-6 h-6" />
            </span>
            <span className="rounded-full bg-orange-100/80 dark:bg-orange-950/80 px-3 py-1 text-xs font-bold text-orange-800 dark:text-orange-300">
              Active Habit
            </span>
          </div>
          <div className="mt-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Current Streak
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-black text-slate-900 dark:text-white">{streak.currentStreak}</span>
              <span className="text-sm font-bold text-orange-600 dark:text-orange-400">Days Active</span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/40 via-white to-white dark:from-indigo-950/20 dark:via-[#1E293B] dark:to-[#1E293B] p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="p-2.5 rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Award className="w-6 h-6" />
            </span>
            <span className="rounded-full bg-indigo-100/80 dark:bg-indigo-950/80 px-3 py-1 text-xs font-bold text-indigo-800 dark:text-indigo-300">
              Personal Record
            </span>
          </div>
          <div className="mt-4">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              All-Time Best Streak
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-black text-slate-900 dark:text-white">{streak.bestStreak}</span>
              <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">Days Consecutive</span>
            </div>
          </div>
        </div>
      </div>

      {/* Daily Progress toward today's streak */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-2">Today's Streak Requirement</h2>
        <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-2">
          <span>Studied Today: <strong>{formatHoursMinutes(streak.todayTotal)}</strong></span>
          <span>Target: <strong>{streak.dailyGoalHours}h</strong> ({progress.toFixed(0)}%)</span>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-orange-500 to-teal-500 transition-all duration-500 rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
