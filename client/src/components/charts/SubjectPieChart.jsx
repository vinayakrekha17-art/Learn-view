import React, { useState } from "react";

const COLORS = [
  "#6366F1", // Primary indigo
  "#243B80", // Primary navy
  "#0F766E", // Success teal
  "#F59E0B", // Warning amber
  "#8B5CF6", // Purple
  "#EC4899", // Pink
  "#06B6D4", // Cyan
  "#F97316", // Orange
];

export default function SubjectPieChart({ data }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const nonZeroData = (data || []).filter((d) => (d.duration || 0) > 0);
  const total = nonZeroData.reduce((sum, d) => sum + (d.duration || 0), 0);

  if (nonZeroData.length === 0 || total === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center text-xs text-slate-400">
        <span className="font-semibold text-slate-500">No study sessions recorded this week</span>
        <span className="mt-1 text-[11px]">Start a study timer session to view course time distribution.</span>
      </div>
    );
  }

  // Calculate cumulative angles for donut chart immutably
  const segments = nonZeroData.reduce(
    (acc, d, i) => {
      const angle = total > 0 ? (d.duration / total) * 360 : 0;
      const startAngle = acc.currentAngle;
      const computedPct = Math.round((d.duration / total) * 100);
      acc.list.push({
        ...d,
        color: d.color || COLORS[i % COLORS.length],
        startAngle,
        angle,
        hours: (d.duration / 3600).toFixed(1),
        displayDuration:
          d.duration < 360
            ? `${Math.max(1, Math.round(d.duration / 60))}m`
            : `${(d.duration / 3600).toFixed(1)}h`,
        displayPct: d.percentage ?? computedPct,
      });
      acc.currentAngle += angle;
      return acc;
    },
    { currentAngle: 0, list: [] }
  ).list;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6 h-full py-2">
      {/* SVG Donut */}
      <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          {segments.map((seg, i) => {
            const strokeDasharray = `${(seg.angle / 360) * 251.2} 251.2`;
            const strokeDashoffset = -((seg.startAngle / 360) * 251.2);
            const isHovered = hoveredIdx === i;

            return (
              <circle
                key={seg.subject || i}
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke={seg.color}
                strokeWidth={isHovered ? "14" : "11"}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[10px] uppercase font-bold text-slate-400">Total</span>
          <span className="text-base font-extrabold text-slate-900 dark:text-white">
            {(total / 3600).toFixed(1)}h
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex-1 w-full space-y-2 max-h-48 overflow-y-auto pr-1">
        {segments.map((seg, i) => {
          const isHovered = hoveredIdx === i;
          return (
            <div
              key={seg.subject || i}
              className={`flex items-center justify-between text-xs p-1.5 rounded-lg transition-colors cursor-pointer ${
                isHovered ? "bg-slate-100 dark:bg-slate-800" : ""
              }`}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <div className="flex items-center gap-2 truncate">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                  {seg.subject}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-semibold shrink-0">
                <span>{seg.displayDuration}</span>
                <span className="text-[11px] font-bold text-slate-900 dark:text-white">
                  ({seg.displayPct}%)
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
