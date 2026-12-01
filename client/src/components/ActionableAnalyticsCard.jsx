import React from "react";

export default function ActionableAnalyticsCard({ interpretations = [] }) {
  if (!interpretations || interpretations.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 text-center text-sm text-slate-500 shadow-xs">
        No analytical interpretations available yet. Record study sessions to generate insights.
      </div>
    );
  }

  const getTypeStyles = (type) => {
    switch (type) {
      case "danger":
        return {
          border: "border-rose-200",
          bg: "bg-rose-50/50",
          badge: "bg-rose-100 text-rose-800 border-rose-200",
          statusText: "Needs Attention",
          actionBg: "bg-rose-100/70 border-rose-200 text-rose-950",
        };
      case "warning":
        return {
          border: "border-amber-200",
          bg: "bg-amber-50/50",
          badge: "bg-amber-100 text-amber-800 border-amber-200",
          statusText: "Behind Pace",
          actionBg: "bg-amber-100/70 border-amber-200 text-amber-950",
        };
      case "success":
      case "positive":
        return {
          border: "border-emerald-200",
          bg: "bg-emerald-50/50",
          badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
          statusText: "On Track",
          actionBg: "bg-emerald-100/70 border-emerald-200 text-emerald-950",
        };
      default:
        return {
          border: "border-indigo-200",
          bg: "bg-indigo-50/50",
          badge: "bg-indigo-100 text-indigo-800 border-indigo-200",
          statusText: "Key Insight",
          actionBg: "bg-indigo-100/70 border-indigo-200 text-indigo-950",
        };
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
      {/* Clean, simplified header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-sm font-bold text-indigo-600">
              💡
            </span>
            <h2 className="text-lg font-bold text-slate-900">Actionable Learning Analytics</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Clear takeaways and practical recommendations based on your real study sessions.
          </p>
        </div>
        <span className="rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
          {interpretations.length} {interpretations.length === 1 ? "Active Insight" : "Active Insights"}
        </span>
      </div>

      {/* Simplified, student-friendly insight cards */}
      <div className="mt-5 space-y-3.5">
        {interpretations.map((item) => {
          const styles = getTypeStyles(item.type);
          return (
            <div
              key={item.id}
              className={`rounded-2xl border ${styles.border} ${styles.bg} p-4 sm:p-5 transition hover:shadow-xs`}
            >
              {/* Top row: Category, Icon, and Status Badge */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{item.icon}</span>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    {item.category}
                  </span>
                </div>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${styles.badge}`}>
                  {styles.statusText}
                </span>
              </div>

              {/* Main takeaway */}
              <p className="text-sm font-semibold text-slate-900 leading-snug">
                {item.interpretation}
              </p>

              {/* Context / Supporting Detail */}
              {item.context && (
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  {item.context}
                </p>
              )}

              {/* Action Banner (Clear Next Step) */}
              {item.action && (
                <div className={`mt-3 flex items-start gap-2 rounded-xl border p-3 ${styles.actionBg}`}>
                  <span className="text-sm shrink-0">⚡</span>
                  <div className="text-xs font-semibold">
                    <span className="font-bold">Next Step: </span>
                    {item.action}
                  </div>
                </div>
              )}

              {/* Supporting Data Pill */}
              {item.data && (
                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                  <span>📊</span>
                  <span>{item.data}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
