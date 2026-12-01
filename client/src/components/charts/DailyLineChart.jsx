import React, { useState } from "react";

export default function DailyLineChart({ data }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-slate-400">
        No daily trend data available
      </div>
    );
  }

  const hours = data.map((d) => {
    const val = typeof d.duration === "number" ? d.duration / 3600 : Number(d.duration || 0);
    return Math.max(0, val);
  });

  const maxHour = Math.max(...hours, 1);
  const points = hours.map((h, i) => {
    const x = (i / Math.max(hours.length - 1, 1)) * 100;
    const y = 90 - (h / maxHour) * 80;
    return { x, y, h, label: data[i].date?.slice(5) || data[i].day || `D${i + 1}` };
  });

  const pathD = points.reduce((acc, p, i) => `${acc} ${i === 0 ? "M" : "L"} ${p.x} ${p.y}`, "");

  return (
    <div className="w-full flex flex-col justify-end h-60 pt-4">
      <div className="relative flex-1 w-full px-4">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-44 overflow-visible">
          {/* Subtle grid lines */}
          <line x1="0" y1="20" x2="100" y2="20" stroke="currentColor" className="text-slate-200 dark:text-slate-800/80 stroke-1" strokeDasharray="3 3" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" className="text-slate-200 dark:text-slate-800/80 stroke-1" strokeDasharray="3 3" />
          <line x1="0" y1="90" x2="100" y2="90" stroke="currentColor" className="text-slate-200 dark:text-slate-800/80 stroke-1" />

          {/* Area fill */}
          {points.length > 0 && (
            <path
              d={`${pathD} L 100 90 L 0 90 Z`}
              fill="url(#indigoGradient)"
              opacity="0.25"
            />
          )}

          {/* Gradient Definition */}
          <defs>
            <linearGradient id="indigoGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Smooth line */}
          <path
            d={pathD}
            fill="none"
            stroke="#6366F1"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Points */}
          {points.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={hoveredIdx === i ? 4 : 2.5}
              className={`transition-all cursor-pointer ${
                hoveredIdx === i ? "fill-[#243B80] dark:fill-white" : "fill-[#6366F1]"
              }`}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          ))}
        </svg>

        {/* Floating Tooltip */}
        {hoveredIdx !== null && (
          <div
            className="absolute -top-4 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg dark:bg-slate-800 border border-slate-700 pointer-events-none"
            style={{ left: `${points[hoveredIdx].x}%` }}
          >
            {points[hoveredIdx].label}: {points[hoveredIdx].h.toFixed(1)} hrs
          </div>
        )}
      </div>

      {/* X Labels */}
      <div className="flex justify-between px-2 pt-2 text-[10px] font-semibold text-slate-400">
        {points.map((p, i) => (
          <span key={i} className="truncate max-w-[38px] text-center">
            {p.label}
          </span>
        ))}
      </div>
    </div>
  );
}
