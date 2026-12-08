/**
 * Client-side fallback plan catalog matching server/src/config/subscriptionPlans.js.
 * The live Landing & Billing views hydrate from GET /api/subscriptions/plans.
 */
export const DEFAULT_PLANS = [
  {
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
    monthlyEquivalentYearlyInr: 0,
    yearlySavingsInr: 0,
    popular: false,
    limits: {
      aiNotes: 5,
      aiChat: 25,
      aiQuiz: 5,
      documentUploads: 5,
      studyAnalyticsLevel: "basic",
      priorityAiQueue: false,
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
  {
    id: "pro",
    name: "Pro",
    badge: "Most Popular",
    tagline: "Built for regular semester prep and exam readiness",
    description:
      "Higher monthly generation quotas, larger course document libraries, and detailed subject-level study analytics.",
    pricingStatus: "suggested_configurable",
    currency: "INR",
    currencySymbol: "₹",
    priceMonthlyInr: 199,
    priceYearlyInr: 1990,
    monthlyEquivalentYearlyInr: 166,
    yearlySavingsInr: 398,
    popular: true,
    limits: {
      aiNotes: 50,
      aiChat: 300,
      aiQuiz: 50,
      documentUploads: 30,
      studyAnalyticsLevel: "advanced",
      priorityAiQueue: true,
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
  {
    id: "premium",
    name: "Premium",
    badge: "Full Power",
    tagline: "Unrestricted study capacity for intensive learners",
    description:
      "Unlimited AI Notes, AI Study Assistant, quizzes, and document indexing across multiple courses and exams.",
    pricingStatus: "suggested_configurable",
    currency: "INR",
    currencySymbol: "₹",
    priceMonthlyInr: 499,
    priceYearlyInr: 4990,
    monthlyEquivalentYearlyInr: 416,
    yearlySavingsInr: 998,
    popular: false,
    limits: {
      aiNotes: -1,
      aiChat: -1,
      aiQuiz: -1,
      documentUploads: -1,
      studyAnalyticsLevel: "full",
      priorityAiQueue: true,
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
];

export function formatInr(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString("en-IN")}`;
}
