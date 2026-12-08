import React from "react";
import { Link } from "react-router-dom";

export default function SubjectAnalyticsCard({ subjects = [] }) {

  if (!subjects || subjects.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 text-center text-sm text-slate-500 dark:text-slate-400 shadow-xs">
        No subjects registered yet. Add courses and weekly targets above to track your subject-wise progress.
      </div>
    );
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case "Above target":
      case "Target achieved":
        return "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800";
      case "On track":
      case "In progress":
        return "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
      case "Needs attention":
        return "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800";
      case "Critical deficit":
      case "Not started":
        return "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700";
      default:
        return "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700";
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Course Performance
          </span>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Subject-Wise Progress</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Compare actual study time against your weekly targets across all engineering courses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {subjects.length} {subjects.length === 1 ? "Course" : "Courses"} Tracked
          </span>
          <Link
            to="/subjects"
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
          >
            Manage Targets →
          </Link>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
          <thead className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-2.5 pl-2 pr-4">Subject</th>
              <th className="py-2.5 px-3">Weekly Target</th>
              <th className="py-2.5 px-3">Actual Time</th>
              <th className="py-2.5 px-3">Remaining Time</th>
              <th className="py-2.5 px-3">Completion %</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {subjects.map((sub) => (
              <tr key={sub.id} className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                {/* Subject Name */}
                <td className="py-3 pl-2 pr-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: sub.color || "#4f46e5" }}
                    />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{sub.name}</div>
                      {sub.code && <div className="text-[11px] text-slate-400">{sub.code}</div>}
                    </div>
                  </div>
                </td>

                {/* Weekly Target */}
                <td className="py-3 px-3 font-medium text-slate-600 dark:text-slate-300">
                  {sub.weeklyTarget || sub.targetHours || 5}h / wk
                </td>

                {/* Actual Time */}
                <td className="py-3 px-3">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {sub.totalSeconds > 0 && (sub.studiedHours || 0) === 0
                      ? `${Math.max(1, Math.round(sub.totalSeconds / 60))}m`
                      : `${sub.studiedHours || 0}h`}
                  </span>
                  <span className="text-[11px] text-slate-400 block">
                    {sub.pctOfTotalStudyTime || 0}% of total
                  </span>
                </td>

                {/* Remaining Time */}
                <td className="py-3 px-3">
                  {(sub.remainingHours !== undefined ? sub.remainingHours : Math.max(0, (sub.weeklyTarget || sub.targetHours || 5) - (sub.studiedHours || 0))) > 0 ? (
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      {(sub.remainingHours !== undefined ? sub.remainingHours : Math.max(0, (sub.weeklyTarget || sub.targetHours || 5) - (sub.studiedHours || 0)))}h remaining
                    </span>
                  ) : (
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium">Goal completed</span>
                  )}
                </td>

                {/* Completion Bar */}
                <td className="py-3 px-3">
                  <div className="flex items-center gap-2 min-w-[120px]">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, sub.targetCompletionPct || 0)}%`,
                          backgroundColor: sub.color || "#4f46e5",
                        }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 w-9 text-right">
                      {sub.targetCompletionPct || 0}%
                    </span>
                  </div>
                </td>

                {/* Status Badge */}
                <td className="py-3 px-3">
                  <span
                    className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${getStatusBadge(
                      sub.status
                    )}`}
                  >
                    {sub.status || "Not started"}
                  </span>
                </td>

                {/* Direct Suggested Material Actions */}
                <td className="py-3 px-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <Link
                      to={`/videos?q=${encodeURIComponent(sub.name)}`}
                      className="rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/40 px-2 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition shadow-2xs flex items-center gap-1"
                      title={`Watch ${sub.name} videos`}
                    >
                      <span>🎥</span>
                      <span>Videos</span>
                    </Link>
                    <Link
                      to={`/notes?topic=${encodeURIComponent(sub.name)}`}
                      className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/40 px-2 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition shadow-2xs flex items-center gap-1"
                      title={`Open ${sub.name} notes`}
                    >
                      <span>📓</span>
                      <span>Notes</span>
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
