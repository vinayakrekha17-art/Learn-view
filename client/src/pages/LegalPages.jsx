import { useEffect } from "react";
import LandingNavbar from "../components/landing/LandingNavbar";
import LandingFooter from "../components/landing/LandingFooter";

function LegalShell({ title, updatedLabel, sections }) {
  useEffect(() => {
    document.title = `${title} | LearnView`;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [title]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#172033] dark:text-[#F8FAFC] flex flex-col">
      <LandingNavbar />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-8">
        <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
          <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            LearnView Legal & Compliance
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{updatedLabel}</p>
        </div>

        <div className="space-y-6">
          {sections.map((sec) => (
            <section
              key={sec.heading}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 space-y-2"
            >
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {sec.heading}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {sec.body}
              </p>
            </section>
          ))}
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      updatedLabel="Template Policy for Review Before Commercial Launch"
      sections={[
        {
          heading: "1. Account & Profile Information",
          body: "LearnView collects only the information necessary to authenticate and personalize your study workspace: your name, registered email address, optional semester/institution details, and securely hashed password credentials.",
        },
        {
          heading: "2. Uploaded Study Material & AI Processing",
          body: "Documents uploaded to AI Notes or AI Study Assistant are indexed under your workspace for retrieval-augmented study assistance. Prompts are sent to the configured Gemini AI provider only when you request note generation, tutor answers, or practice quizzes.",
        },
        {
          heading: "3. Payment Security",
          body: "Online INR transactions are processed through Razorpay checkout. LearnView stores only non-sensitive order identifiers, payment verification flags, plan tiers, and transaction status — never raw credit/debit card numbers or CVV codes.",
        },
        {
          heading: "4. Account & Data Control",
          body: "You may delete saved notes, uploaded documents, or chat sessions inside LearnView at any time.",
        },
      ]}
    />
  );
}

export function TermsPage() {
  return (
    <LegalShell
      title="Terms & Conditions"
      updatedLabel="Template Terms for Review Before Commercial Launch"
      sections={[
        {
          heading: "1. Acceptable Academic Use",
          body: "LearnView is built to help students understand concepts, organize schedules, and revise course material. AI-generated notes, explanations, and practice quizzes are educational study aids and should be verified against official course syllabi.",
        },
        {
          heading: "2. Subscriptions & Feature Quotas",
          body: "Accounts start on the Free tier with configurable monthly usage limits. Paid subscriptions (Pro and Premium) unlock expanded quotas and analytics for the duration of the active monthly or yearly billing period.",
        },
        {
          heading: "3. Payment Verification",
          body: "Paid memberships activate only after server-side Razorpay signature or webhook verification succeeds. Unverified or failed payments do not grant paid plan access.",
        },
        {
          heading: "4. Service Modifications",
          body: "LearnView may refine features, AI models, or plan quotas responsibly with transparent notice on the Pricing and Billing pages.",
        },
      ]}
    />
  );
}

export function RefundPolicyPage() {
  return (
    <LegalShell
      title="Refund & Cancellation Policy"
      updatedLabel="Template Policy for Review Before Commercial Launch"
      sections={[
        {
          heading: "1. Cancelling Your Subscription",
          body: "You can cancel an active Pro or Premium subscription anytime from the Billing page inside LearnView. Scheduling a cancellation stops future renewals while preserving paid benefits through the end of your current billing period.",
        },
        {
          heading: "2. Duplicate or Failed Charges",
          body: "If a Razorpay charge succeeded while plan activation failed or resulted in a verified duplicate debit, LearnView enforces payment idempotency and will reconcile activation or assist with refund processing via Razorpay.",
        },
        {
          heading: "3. Downgrades to Free",
          body: "Switching back to the Free tier retains your existing saved notes, quiz attempts, goals, and study history while adjusting monthly AI generation quotas to Free limits at transition.",
        },
      ]}
    />
  );
}
