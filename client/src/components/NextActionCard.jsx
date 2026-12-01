import React, { useState } from "react";
import { Link } from "react-router-dom";
import studySenseStore from "../data/studySenseStore";

export default function NextActionCard({ action, onActionAdded }) {
  const [added, setAdded] = useState(false);

  if (!action) return null;

  const handleAddToPlan = () => {
    studySenseStore.addPlannedAction({
      recommendationId: action.id,
      subjectId: action.subjectId,
      subjectName: action.subjectName,
      durationMinutes: action.recommendedTimeMinutes,
      reason: action.reason,
      evidence: action.evidence,
    });
    setAdded(true);
    if (onActionAdded) onActionAdded();
  };

  return (
    <div className="rounded-2xl border-2 border-indigo-500/30 bg-gradient-to-br from-indigo-50/50 via-white to-slate-50 p-5 sm:p-6 shadow-xs relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white text-xs font-bold shadow-xs">
            🚀
          </span>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
              Immediate Next Step
            </span>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">My Next Study Action</h2>
          </div>
        </div>
        <span className="rounded-full bg-indigo-100/80 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
          Prioritized Action
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Subject */}
        <div className="rounded-xl border border-indigo-100 bg-white p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Target Course
          </span>
          <div className="mt-1 flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full shrink-0"
              style={{ backgroundColor: action.subjectColor || "#4f46e5" }}
            />
            <span className="text-sm font-bold text-slate-900 truncate">
              {action.subjectName}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">Highest curriculum deficit</p>
        </div>

        {/* Suggested Duration */}
        <div className="rounded-xl border border-indigo-100 bg-white p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Suggested Duration
          </span>
          <div className="mt-1 text-base font-extrabold text-indigo-700">
            {action.recommendedTimeMinutes >= 60
              ? `${(action.recommendedTimeMinutes / 60).toFixed(1)} Hours`
              : `${action.recommendedTimeMinutes} Minutes`}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">Single focus block</p>
        </div>

        {/* Evidence basis */}
        <div className="rounded-xl border border-indigo-100 bg-white p-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Evidence Grounding
          </span>
          <p className="mt-1 text-xs text-slate-700 font-medium line-clamp-2">
            {action.evidence || "Based on recorded weekly study pace"}
          </p>
        </div>
      </div>

      {/* Reason */}
      <div className="mt-3.5 rounded-xl border border-indigo-100/80 bg-white/80 p-3 text-xs text-slate-700">
        <strong className="text-indigo-900 font-semibold">Reason: </strong>
        "{action.reason}"
      </div>

      {/* Suggested Resources Banner */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50/50 p-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-base">💡</span>
          <span className="text-rose-950 font-medium">
            <strong>Suggested Materials:</strong> Recommended lectures & revision notes for{" "}
            <span className="font-bold text-rose-900">{action.subjectName}</span>
          </span>
        </div>
        <div className="flex items-center gap-2 font-semibold">
          <Link
            to={`/videos?q=${encodeURIComponent(action.subjectName)}`}
            className="text-rose-700 hover:text-rose-800 underline decoration-rose-300"
          >
            Watch Videos →
          </Link>
          <span className="text-rose-300">•</span>
          <Link
            to={`/notes?topic=${encodeURIComponent(action.subjectName)}`}
            className="text-emerald-700 hover:text-emerald-800 underline decoration-emerald-300"
          >
            Review Notes →
          </Link>
        </div>
      </div>

      {/* Action Buttons: Start Studying, Mark Completed, Related Videos, Study Notes & Add to Plan */}
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
        <Link
          to={`/timer?subject=${encodeURIComponent(action.subjectName || "Java")}&topic=${encodeURIComponent(action.topic || action.subjectName || "Core")}&duration=${action.recommendedTimeMinutes || 30}`}
          className="flex items-center gap-1.5 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] text-white px-4 py-2 text-xs font-bold shadow-xs transition active:scale-98"
        >
          <span>▶</span>
          <span>Start Studying</span>
        </Link>

        {added ? (
          <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
            <span>✓</span> Added to Study Plan
          </span>
        ) : (
          <button
            type="button"
            onClick={handleAddToPlan}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
          >
            📋 Add to Study Plan
          </button>
        )}

        <Link
          to={`/videos?q=${encodeURIComponent(action.subjectName)}`}
          className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 shadow-xs transition active:scale-98"
        >
          <span>🎥</span>
          <span>Watch Related Videos</span>
        </Link>

        <Link
          to={`/notes?topic=${encodeURIComponent(action.subjectName)}`}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition active:scale-98"
        >
          <span>📓</span>
          <span>Suggested Notes</span>
        </Link>
      </div>
    </div>
  );
}
