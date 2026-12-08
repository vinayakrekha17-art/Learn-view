import { Link } from "react-router-dom";
import { Crown, ArrowRight, AlertTriangle } from "lucide-react";

export function QuotaPill({ label, quota }) {
  if (!quota) return null;
  if (quota.unlimited) {
    return (
      <Link
        to="/billing"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/60 hover:opacity-90 transition"
      >
        <Crown className="w-3 h-3" />
        {label}: Unlimited
      </Link>
    );
  }
  const nearLimit = quota.remaining <= 1;
  return (
    <Link
      to="/billing"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
        nearLimit
          ? "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800"
          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
      }`}
    >
      {label}: {quota.used}/{quota.limit}
    </Link>
  );
}

export default function UpgradePromptBanner({ limitError, onDismiss }) {
  if (!limitError) return null;

  return (
    <div className="rounded-2xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
            {limitError.message || "Monthly plan quota reached"}
          </p>
          <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
            Your saved study notes, chat history, quizzes, and planner remain accessible. Upgrade to{" "}
            <span className="font-bold uppercase">
              {limitError.recommendedUpgradePlan || "Pro"}
            </span>{" "}
            for higher limits or wait for your next monthly quota reset.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40"
          >
            Dismiss
          </button>
        )}
        <Link
          to={`/billing?plan=${limitError.recommendedUpgradePlan || "pro"}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-xs transition"
        >
          <Crown className="w-3.5 h-3.5" />
          Upgrade Plan
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
