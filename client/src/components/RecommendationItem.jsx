import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";
import FeedbackModal from "./FeedbackModal";
import {
  Compass,
  Clock,
  Sparkles,
  CheckCircle2,
  X,
  Play,
  RotateCcw,
  Check,
  AlertTriangle,
} from "lucide-react";

export default function RecommendationItem({ item, onStatusChange }) {
  const navigate = useNavigate();
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  const handleAccept = async () => {
    try {
      const recId = item._id || item.id;
      if (recId) {
        await api.patch(`/api/v1/recommendations/${recId}/status`, {
          status: "accepted",
        });
      }
    } catch {
      // ignore
    }

    studySenseStore.addPlannedAction({
      recommendationId: item.id || item._id,
      subjectId: item.subjectId,
      subjectName: item.subjectName || item.subject,
      durationMinutes: item.recommendedDuration || item.estimatedDurationMinutes || 30,
      reason: item.reason,
      evidence: item.evidence || item.supportingEvidence,
    });
    if (onStatusChange) onStatusChange();
  };

  const handleDismiss = async () => {
    try {
      const recId = item._id || item.id;
      if (recId) {
        await api.patch(`/api/v1/recommendations/${recId}/status`, {
          status: "dismissed",
        });
      }
    } catch {
      // ignore
    }

    studySenseStore.updateRecommendationStatus(item.id || item._id, "dismissed");
    if (onStatusChange) onStatusChange();
  };

  const handleComplete = () => {
    setShowFeedbackModal(true);
  };

  const priorityBadge = (priority) => {
    switch (priority) {
      case "high":
        return "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50";
      case "medium":
        return "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/50";
      default:
        return "bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-900/50";
    }
  };

  const statusBadge = (status) => {
    switch (status) {
      case "completed":
        return "bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-900/50";
      case "accepted":
        return "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/50";
      case "dismissed":
        return "bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700";
      default:
        return "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50";
    }
  };

  const isPending = !item.status || item.status === "pending";
  const isAccepted = item.status === "accepted";
  const isCompleted = item.status === "completed";
  const isDismissed = item.status === "dismissed";

  return (
    <>
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 sm:p-6 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition space-y-4">
        {/* Top Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0" />
            <span className="font-bold text-sm text-slate-900 dark:text-white">
              {item.subjectName || item.subject || "Course"}
              {item.topic ? ` · ${item.topic}` : ""}
            </span>

            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${priorityBadge(
                item.priority
              )}`}
            >
              {item.priority || "Medium"} Priority
            </span>

            {item.ruleName && (
              <span className="text-xs text-slate-400 hidden sm:inline">
                · {item.ruleName}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5" />
              <span>{item.recommendedDuration || item.estimatedDurationMinutes || 30} mins</span>
            </span>

            <span
              className={`px-2 py-0.5 rounded text-[11px] font-bold capitalize ${statusBadge(
                item.status || "pending"
              )}`}
            >
              {item.status || "pending"}
            </span>
          </div>
        </div>

        {/* 3-Part Explainable Guidance */}
        <div className="space-y-3">
          {/* 1. Recommendation */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block mb-0.5">
              Action Plan:
            </span>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {item.recommendation || item.title}
            </p>
          </div>

          {/* 2. Reason */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 block mb-0.5">
              Diagnostic Reason (Why):
            </span>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              {item.reason}
            </p>
          </div>

          {/* 3. Evidence */}
          {(item.evidence || item.supportingEvidence) && (
            <div className="p-2.5 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              Supporting Quiz Evidence: {item.evidence || item.supportingEvidence}
            </div>
          )}

          {/* 4. Completion Criteria & Suggested Resource */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {item.completionCriteria && (
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                <span>Criteria: {item.completionCriteria}</span>
              </span>
            )}
            {(item.suggestedResourceTitle || item.suggestedResourceUrl) && (
              <a
                href={item.suggestedResourceUrl || "/resources"}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                <span>Verified Guide: {item.suggestedResourceTitle || "Open Material"}</span>
                ↗
              </a>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {item.topic && (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/quiz?subject=${encodeURIComponent(
                      item.subjectName || item.subject || ""
                    )}&topic=${encodeURIComponent(item.topic)}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50"
              >
                <span>Take Practice Quiz</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                navigate(
                  `/timer?subject=${encodeURIComponent(
                    item.subjectName || item.subject || ""
                  )}&topic=${encodeURIComponent(item.topic || "")}`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50"
            >
              <Play className="w-3 h-3 fill-current text-indigo-500" />
              <span>Start Timer</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isPending && (
              <>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={handleAccept}
                  className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-2xs"
                >
                  ✓ Accept & Plan
                </button>
              </>
            )}

            {isAccepted && (
              <button
                type="button"
                onClick={handleComplete}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-2xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Mark Completed & Feedback</span>
              </button>
            )}

            {isCompleted && (
              <span className="text-xs font-bold text-teal-600 dark:text-teal-400">
                ✓ Completed & feedback recorded
              </span>
            )}

            {isDismissed && (
              <button
                type="button"
                onClick={handleAccept}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Reopen & Accept
              </button>
            )}
          </div>
        </div>
      </div>

      <FeedbackModal
        recommendation={item}
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        onSubmitSuccess={onStatusChange}
      />
    </>
  );
}
