import React, { useState } from "react";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";

const USEFULNESS_OPTIONS = [
  "Very useful",
  "Useful",
  "Neutral",
  "Not useful",
  "Not useful at all"
];

const CLARITY_OPTIONS = [
  "Very easy",
  "Easy",
  "Neutral",
  "Difficult",
  "Very difficult"
];

export default function FeedbackModal({ recommendation, isOpen, onClose, onSubmitSuccess }) {
  const [usefulness, setUsefulness] = useState("Useful");
  const [clarity, setClarity] = useState("Easy");
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen || !recommendation) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const recId = recommendation._id || recommendation.id;
      if (recId) {
        await api.patch(`/api/v1/recommendations/${recId}/status`, {
          status: "completed",
        });
      }
      await api.post("/api/v1/feedback", {
        interactionType: "recommendation",
        targetId: recId || "rec",
        isHelpful: usefulness === "Very useful" || usefulness === "Useful",
        comment: `${usefulness} | ${clarity}: ${comment.trim()}`,
      });
    } catch {
      // ignore
    }

    studySenseStore.addFeedback({
      recommendationId: recommendation.id || recommendation._id,
      subjectName: recommendation.subjectName,
      usefulnessRating: usefulness,
      clarityRating: clarity,
      comment: comment.trim()
    });

    // Mark recommendation as completed
    studySenseStore.updateRecommendationStatus(recommendation.id || recommendation._id, "completed");

    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      onClose();
      if (onSubmitSuccess) onSubmitSuccess();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Recommendation Feedback
            </span>
            <h3 className="text-lg font-bold text-white">Study Recommendation Feedback</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            ✕
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center">
            <span className="text-4xl">🎉</span>
            <h4 className="mt-2 text-base font-bold text-white">Feedback Recorded</h4>
            <p className="mt-1 text-xs text-slate-400">
              Your feedback helps optimize future study recommendations.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 text-xs text-slate-300">
              <span className="font-semibold text-white">Completed Action: </span>
              {recommendation.recommendation}
            </div>

            {/* Question 1: Usefulness */}
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                1. Was this recommendation useful for your study planning?
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {USEFULNESS_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setUsefulness(opt)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      usefulness === opt
                        ? "border-indigo-500 bg-indigo-500/20 text-white ring-1 ring-indigo-500"
                        : "border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-slate-200"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Question 2: Clarity */}
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                2. Was the explanation and reason easy to understand?
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CLARITY_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setClarity(opt)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      clarity === opt
                        ? "border-indigo-500 bg-indigo-500/20 text-white ring-1 ring-indigo-500"
                        : "border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-slate-200"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Comment */}
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                3. Additional comments on this study recommendation (Optional):
              </label>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How did this recommendation influence your decision?"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-slate-950 p-2.5 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500"
              >
                Submit Feedback
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
