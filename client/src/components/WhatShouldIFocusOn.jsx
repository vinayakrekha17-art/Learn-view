import React, { useState } from "react";
import { Link } from "react-router-dom";
import studySenseStore from "../data/studySenseStore";

export default function WhatShouldIFocusOn({ attentionSubjects = [], onActionAdded }) {
  const [addedPlans, setAddedPlans] = useState({});

  const needsAttention = attentionSubjects.slice(0, 3);

  const handleAddToPlan = (sub, suggestedMins, reason, evidence) => {
    studySenseStore.addPlannedAction({
      recommendationId: `rec_deficit_${sub.id}`,
      subjectId: sub.id,
      subjectName: sub.name,
      durationMinutes: suggestedMins,
      reason,
      evidence,
    });
    setAddedPlans((prev) => ({ ...prev, [sub.id]: true }));
    if (onActionAdded) onActionAdded();
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
            Priority Guidance
          </span>
          <h2 className="text-lg font-bold text-slate-900">What Should I Focus On?</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Explainable decision support grounded in your actual recorded study time and course targets.
          </p>
        </div>
        <Link
          to="/recommendations"
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
        >
          View all recommendations →
        </Link>
      </div>

      <div className="mt-5 space-y-4">
        {needsAttention.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 text-center text-xs text-emerald-800">
            <span className="text-xl block mb-1">🎉</span>
            <strong className="text-emerald-900 font-bold block">All subjects are on track!</strong>
            <p className="mt-1 text-emerald-700">
              You have met or exceeded all course targets for this week. Consider reviewing key formulas or maintaining your study streak.
            </p>
          </div>
        ) : (
          needsAttention.map((sub, idx) => {
            const suggestedMins = Math.min(90, Math.max(45, Math.round(sub.remainingHours * 30)));
            const whatItMeans = `You have completed ${sub.targetCompletionPct}% of your weekly ${sub.name} target, leaving a ${sub.remainingHours}-hour shortfall before the weekly cutoff.`;
            const whyItMatters =
              sub.targetCompletionPct < 40
                ? "Critical curriculum deficit: This course is significantly below target and risks backlog before assignments and exams."
                : "Balanced syllabus pacing: Regular weekly allocation prevents last-minute cramming and stabilizes exam readiness.";
            const recommendedAction = `Schedule a ${suggestedMins}-minute ${sub.name} session today to narrow the deficit.`;
            const evidence = `Actual: ${sub.studiedHours}h | Target: ${sub.targetHours}h | Remaining: ${sub.remainingHours}h (${sub.targetCompletionPct}% achieved)`;

            const isAdded = addedPlans[sub.id];

            return (
              <div
                key={sub.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4.5 transition hover:border-slate-300"
              >
                {/* Header: Subject & Urgency */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-200 text-xs font-bold text-slate-700">
                      #{idx + 1}
                    </span>
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: sub.color || "#6366f1" }}
                    />
                    <h3 className="font-bold text-slate-900 text-sm">
                      {sub.name} <span className="font-normal text-slate-500">needs attention</span>
                    </h3>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      sub.targetCompletionPct < 40
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    }`}
                  >
                    {sub.remainingHours}h Shortfall
                  </span>
                </div>

                {/* 4-Part Structured Insight */}
                <div className="mt-3 space-y-2 text-xs text-slate-700">
                  {/* 1. What the data shows */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg bg-white p-2.5 border border-slate-200/60">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Actual Studied
                      </span>
                      <strong className="text-slate-900 font-bold">{sub.studiedHours} hours</strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Weekly Target
                      </span>
                      <strong className="text-slate-900 font-bold">{sub.targetHours} hours</strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Remaining Target
                      </span>
                      <strong className="text-amber-700 font-bold">{sub.remainingHours} hours</strong>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Goal Progress
                      </span>
                      <strong className="text-slate-900 font-bold">{sub.targetCompletionPct}%</strong>
                    </div>
                  </div>

                  {/* 2. What it means */}
                  <div className="flex items-start gap-1.5 pt-1">
                    <span className="font-semibold text-slate-900 shrink-0">What it means:</span>
                    <span className="text-slate-600">{whatItMeans}</span>
                  </div>

                  {/* 3. Why it matters */}
                  <div className="flex items-start gap-1.5">
                    <span className="font-semibold text-slate-900 shrink-0">Why it matters:</span>
                    <span className="text-slate-600">{whyItMatters}</span>
                  </div>

                  {/* 4. Recommended action */}
                  <div className="flex items-start gap-1.5">
                    <span className="font-semibold text-indigo-700 shrink-0">Recommended action:</span>
                    <span className="text-slate-800 font-medium">{recommendedAction}</span>
                  </div>

                  {/* 5. Suggested materials */}
                  <div className="flex items-start gap-1.5">
                    <span className="font-semibold text-rose-700 shrink-0">Suggested materials:</span>
                    <span className="text-slate-800 font-medium">
                      Watch {sub.name} video lectures & generate revision notes before testing.
                    </span>
                  </div>
                </div>

                {/* Working Actions: "Add to Study Plan", "Related Videos" & "Study Notes" */}
                <div className="mt-3.5 pt-3 border-t border-slate-200/60 flex flex-wrap items-center justify-end gap-2">
                  {isAdded ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                      <span>✓</span> Added to Study Plan
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleAddToPlan(sub, suggestedMins, recommendedAction, evidence)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      📋 Add to Study Plan
                    </button>
                  )}

                  <Link
                    to={`/videos?q=${encodeURIComponent(sub.name)}`}
                    className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 shadow-xs transition"
                  >
                    <span>🎥</span>
                    <span>Related Videos</span>
                  </Link>

                  <Link
                    to={`/notes?topic=${encodeURIComponent(sub.name)}`}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-xs transition"
                  >
                    <span>📓</span>
                    <span>Study Notes</span>
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
