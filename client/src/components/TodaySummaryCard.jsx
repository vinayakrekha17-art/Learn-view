import React from "react";
import { Link } from "react-router-dom";

export default function TodaySummaryCard({ today }) {
  if (!today) return null;

  const isGoalCompleted = Number(today.remainingHours) === 0 || today.progressPct >= 100;

  return (
    <div className="space-y-4">
      {/* 4 Compact Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Today's Study Time */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4.5 shadow-xs transition hover:border-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Today's Study Time
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 text-sm">
              ⏱️
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 tracking-tight">
              {today.formattedTotal}
            </span>
          </div>
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
              <span>Goal: {today.goalHours}h</span>
              <span className="font-semibold text-slate-700">{today.progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isGoalCompleted ? "bg-emerald-500" : "bg-indigo-600"
                }`}
                style={{ width: `${Math.min(100, today.progressPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 2. Daily Goal */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4.5 shadow-xs transition hover:border-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Daily Goal
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50 text-purple-600 text-sm">
              🎯
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 tracking-tight">
              {today.goalHours}h
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="text-slate-500 text-[11px]">
              {isGoalCompleted ? "Target met today" : `${today.formattedRemaining} remaining`}
            </span>
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold ${
                isGoalCompleted
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {isGoalCompleted ? "Completed" : "In Progress"}
            </span>
          </div>
        </div>

        {/* 3. Sessions Completed */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4.5 shadow-xs transition hover:border-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Sessions Completed
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600 text-sm">
              📚
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 tracking-tight">
              {today.sessionsCount}
            </span>
            <span className="text-xs font-medium text-slate-500">
              {today.sessionsCount === 1 ? "session" : "sessions"}
            </span>
          </div>
          <p className="mt-3 text-[11px] text-slate-500 truncate">
            {today.sessionsCount > 0
              ? "Focused study blocks logged today"
              : "No study blocks recorded today"}
          </p>
        </div>

        {/* 4. Current Streak */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4.5 shadow-xs transition hover:border-slate-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Current Streak
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 text-sm">
              🔥
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-slate-900 tracking-tight">
              {today.currentStreak}
            </span>
            <span className="text-xs font-medium text-slate-500">Days</span>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            Personal best: <strong className="text-slate-700">{today.bestStreak || 12} days</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
