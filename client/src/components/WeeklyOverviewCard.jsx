import React from "react";

export default function WeeklyOverviewCard({ weekly }) {
  if (!weekly) return null;

  const maxDailyHours = Math.max(4, ...weekly.dailyDistribution.map((d) => d.hours));
  const hasSessions = weekly.dailyDistribution.some((d) => d.hours > 0);

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
            Study Analytics
          </span>
          <h2 className="text-lg font-bold text-slate-900">Weekly Study Overview</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Vs Previous Week:</span>
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
              weekly.isIncreasing
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            <span>{weekly.isIncreasing ? "▲" : "▼"}</span>
            <span>
              {Math.abs(Number(weekly.weekDiffHours))}h (
              {weekly.weekPercentChange >= 0
                ? `+${weekly.weekPercentChange}%`
                : `${weekly.weekPercentChange}%`}
              )
            </span>
          </span>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Total Hours
          </span>
          <div className="mt-1 text-xl font-bold text-slate-900">{weekly.formattedTotal}</div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {weekly.goalHours}h goal ({weekly.progressPct}% reached)
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Active Days
          </span>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {weekly.activeDaysThisWeek} <span className="text-xs font-normal text-slate-500">/ 7 days</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {weekly.activeDaysThisWeek >= 5 ? "Consistent study pacing" : "Spread across more days"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
            Top Subject Focus
          </span>
          <div className="mt-1 text-sm font-bold text-slate-900 truncate">
            {weekly.mostStudiedSubject ? weekly.mostStudiedSubject.name : "None recorded"}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {weekly.mostStudiedSubject
              ? `${weekly.mostStudiedSubject.studiedHours}h dedicated this week`
              : "No study sessions recorded"}
          </p>
        </div>
      </div>

      {/* Daily Study Distribution Chart */}
      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
          <span className="font-semibold uppercase tracking-wider text-[11px]">
            Daily Focus Distribution (Last 7 Days)
          </span>
          <span>Max: {maxDailyHours}h / day</span>
        </div>

        {!hasSessions ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 text-center">
            <span className="text-3xl mb-1">📊</span>
            <p className="text-xs font-bold text-slate-700">No study sessions recorded this week</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Start a timer session to begin tracking your weekly distribution.
            </p>
          </div>
        ) : (
          <div className="flex h-36 items-end gap-2 sm:gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 sm:p-4">
            {weekly.dailyDistribution.map((d, i) => {
              const heightPercent =
                maxDailyHours > 0 ? Math.min(100, Math.round((d.hours / maxDailyHours) * 100)) : 0;
              return (
                <div
                  key={i}
                  className="group relative flex flex-1 flex-col items-center h-full justify-end"
                >
                  {/* Tooltip */}
                  <div className="pointer-events-none absolute -top-8 hidden rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-white shadow-md group-hover:block whitespace-nowrap z-20">
                    {d.day}: {d.hours}h ({d.sessionsCount} {d.sessionsCount === 1 ? "session" : "sessions"})
                  </div>

                  {/* Bar */}
                  <div className="w-full flex justify-center h-full items-end">
                    <div
                      className={`w-full max-w-[28px] rounded-t-md transition-all duration-300 group-hover:opacity-90 ${
                        d.hours > 0 ? "bg-indigo-600" : "bg-slate-200/60"
                      }`}
                      style={{ height: `${Math.max(6, heightPercent)}%` }}
                    />
                  </div>

                  {/* Day Label */}
                  <span className="mt-2 text-[11px] font-semibold text-slate-600">{d.day}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Contextual Narrative */}
      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 text-xs text-slate-700 flex items-start gap-2">
        <span className="text-sm">💡</span>
        <div>
          <strong className="text-slate-900 font-semibold">Weekly Status: </strong>
          {weekly.progressPct >= 100
            ? `You have reached ${weekly.progressPct}% of your ${weekly.goalHours}h goal. Excellent consistency!`
            : `You have completed ${weekly.progressPct}% of your weekly goal. You need ${weekly.remainingHours} more hours to reach your ${weekly.goalHours}h target.`}
        </div>
      </div>
    </div>
  );
}
