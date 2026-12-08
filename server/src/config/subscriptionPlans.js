/**
 * Centralized LearnView SaaS Plans, Pricing (INR), and Feature Entitlements.
 * Edit amounts or quotas here (or via environment overrides) as a single source of truth.
 *
 * NOTE: Initial paid prices are suggested introductory pricing for review
 * and must be confirmed by the LearnView owner before going live.
 */

export const BILLING_CYCLES = {
  MONTHLY: "monthly",
  YEARLY: "yearly",
};

export const PLAN_IDS = {
  FREE: "free",
  PRO: "pro",
  PREMIUM: "premium",
};

function envInt(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === null || raw === "") return fallback;
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export const SUBSCRIPTION_PLANS = {
  free: {
    id: "free",
    name: "Free",
    badge: "Starter",
    tagline: "Core LearnView tools for getting started",
    description:
      "Essential study planning, starter AI Smart Notes (RAG + Gemini), AI Study Assistant, and practice quizzes.",
    pricingStatus: "forever_free",
    currency: "INR",
    currencySymbol: "₹",
    priceMonthlyInr: 0,
    priceYearlyInr: 0,
    popular: false,
    limits: {
      aiNotes: envInt("PLAN_FREE_AI_NOTES_LIMIT", 5),
      aiChat: envInt("PLAN_FREE_AI_CHAT_LIMIT", 25),
      aiQuiz: envInt("PLAN_FREE_AI_QUIZ_LIMIT", 5),
      documentUploads: envInt("PLAN_FREE_DOC_UPLOADS_LIMIT", 5),
      studyAnalyticsLevel: "basic",
      priorityAiQueue: false,
      exportFormats: ["markdown", "html", "pdf"],
    },
    highlights: [
      "Up to 5 RAG + Gemini AI Notes per month",
      "Up to 25 AI Study Assistant messages per month",
      "Up to 5 AI Practice Quizzes per month",
      "Up to 5 study document uploads per month",
      "Video Learning, Study Planner, Goals & Streaks",
      "Standard Study Analytics overview",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    badge: "Most Popular",
    tagline: "Built for regular semester prep and exam readiness",
    description:
      "Higher monthly generation quotas, larger course document libraries, and detailed subject-level study analytics.",
    pricingStatus: "suggested_configurable",
    currency: "INR",
    currencySymbol: "₹",
    priceMonthlyInr: envInt("PLAN_PRO_MONTHLY_INR", 199),
    priceYearlyInr: envInt("PLAN_PRO_YEARLY_INR", 1990),
    popular: true,
    limits: {
      aiNotes: envInt("PLAN_PRO_AI_NOTES_LIMIT", 50),
      aiChat: envInt("PLAN_PRO_AI_CHAT_LIMIT", 300),
      aiQuiz: envInt("PLAN_PRO_AI_QUIZ_LIMIT", 50),
      documentUploads: envInt("PLAN_PRO_DOC_UPLOADS_LIMIT", 30),
      studyAnalyticsLevel: "advanced",
      priorityAiQueue: true,
      exportFormats: ["markdown", "html", "pdf"],
    },
    highlights: [
      "Up to 50 RAG + Gemini AI Notes per month",
      "Up to 300 AI Study Assistant messages per month",
      "Up to 50 AI Practice Quizzes per month",
      "Up to 30 document uploads per month",
      "Advanced Study Analytics & My Actions insights",
      "Priority AI generation & full note exports",
    ],
  },
  premium: {
    id: "premium",
    name: "Premium",
    badge: "Full Power",
    tagline: "Unrestricted study capacity for intensive learners",
    description:
      "Unlimited AI Notes, AI Study Assistant, quizzes, and document indexing across multiple courses and exams.",
    pricingStatus: "suggested_configurable",
    currency: "INR",
    currencySymbol: "₹",
    priceMonthlyInr: envInt("PLAN_PREMIUM_MONTHLY_INR", 499),
    priceYearlyInr: envInt("PLAN_PREMIUM_YEARLY_INR", 4990),
    popular: false,
    limits: {
      aiNotes: -1, // -1 denotes unlimited
      aiChat: -1,
      aiQuiz: -1,
      documentUploads: -1,
      studyAnalyticsLevel: "full",
      priorityAiQueue: true,
      exportFormats: ["markdown", "html", "pdf"],
    },
    highlights: [
      "Unlimited RAG + Gemini AI Notes generation",
      "Unlimited AI Study Assistant conversations",
      "Unlimited AI Practice Quizzes & adaptive modes",
      "Unlimited study document uploads & indexing",
      "Full Study Analytics & weakness prioritization",
      "Priority access to upcoming LearnView capabilities",
    ],
  },
};

export const PLAN_ORDER = ["free", "pro", "premium"];

export function normalizePlanId(planId) {
  const clean = String(planId || "free").trim().toLowerCase();
  return SUBSCRIPTION_PLANS[clean] ? clean : null;
}

export function normalizeBillingCycle(cycle) {
  const clean = String(cycle || "monthly").trim().toLowerCase();
  if (clean === "yearly" || clean === "annual") return "yearly";
  if (clean === "monthly") return "monthly";
  return null;
}

export function getPlanConfig(planId) {
  const normalized = normalizePlanId(planId) || "free";
  return SUBSCRIPTION_PLANS[normalized];
}

export function calculatePlanAmountInr(planId, billingCycle = "monthly") {
  const plan = getPlanConfig(planId);
  const cycle = normalizeBillingCycle(billingCycle) || "monthly";
  return cycle === "yearly" ? plan.priceYearlyInr : plan.priceMonthlyInr;
}

export function calculatePlanAmountPaise(planId, billingCycle = "monthly") {
  return Math.round(calculatePlanAmountInr(planId, billingCycle) * 100);
}

export function getAllPlansPublic() {
  return PLAN_ORDER.map((id) => {
    const p = SUBSCRIPTION_PLANS[id];
    const monthlyEquivFromYearly =
      p.priceYearlyInr > 0 ? Math.round(p.priceYearlyInr / 12) : 0;
    const yearlySavingsInr =
      p.priceMonthlyInr > 0 && p.priceYearlyInr > 0
        ? Math.max(0, p.priceMonthlyInr * 12 - p.priceYearlyInr)
        : 0;
    return {
      ...p,
      monthlyEquivalentYearlyInr: monthlyEquivFromYearly,
      yearlySavingsInr,
    };
  });
}

export function comparePlanRank(planA, planB) {
  return PLAN_ORDER.indexOf(normalizePlanId(planA) || "free") - PLAN_ORDER.indexOf(normalizePlanId(planB) || "free");
}
