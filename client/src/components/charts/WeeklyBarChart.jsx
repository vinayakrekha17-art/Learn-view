import React, { useState } from "react";

export default function WeeklyBarChart({ data }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-slate-400">
        No weekly study data available
      </div>
    );
  }

  const hours = data.map((d) => {
    const val = typeof d.duration === "number" ? d.duration / 3600 : Number(d.duration || 0);
    return Math.max(0, val);
  });

  const maxHour = Math.max(...hours, 1);

  return (
    <div className="w-full flex flex-col justify-end h-60 pt-4">
      <div className="flex-1 flex items-end justify-between gap-2 sm:gap-4 px-2">
        {data.map((item, idx) => {
          const h = hours[idx];
          const heightPct = Math.min(100, Math.max(8, (h / maxHour) * 100));
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={item.day || item.week || idx}
              className="relative flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {/* Tooltip */}
              {isHovered && (
                <div className="absolute -top-10 z-20 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg dark:bg-slate-800 border border-slate-700">
                  {h.toFixed(1)} hrs
                </div>
              )}

              {/* Bar */}
              <div className="w-full max-w-[42px] flex items-end justify-center h-full">
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-t-lg transition-all duration-300 ${
                    h > 0
                      ? isHovered
                        ? "bg-[#243B80] dark:bg-[#818CF8]"
                        : "bg-[#6366F1] dark:bg-[#6366F1]/90"
                      : "bg-slate-100 dark:bg-slate-800/60"
                  }`}
                />
              </div>

              {/* X-axis label */}
              <span className="mt-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[44px] text-center">
                {item.day?.slice(0, 3) || `W${idx + 1}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
