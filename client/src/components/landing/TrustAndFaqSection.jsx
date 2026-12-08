import { useState } from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "What is included in the LearnView Free plan?",
    a: "The Free plan (₹0/month) includes access to Study Management (Subjects, Goals, Planner, Focus Timer, Streaks), Learning Videos, Study Analytics, plus monthly quotas for AI Notes (RAG + Gemini), AI Study Assistant messages, AI Practice Quizzes, and study document uploads.",
  },
  {
    q: "How does AI Notes (RAG + Gemini) use my own syllabus or PDFs?",
    a: "You can upload .md, .txt, .docx, or .pdf material directly in the Knowledge Base inside AI Notes. LearnView indexes chunks locally, matches relevant passages using embeddings and cosine similarity, and delivers grounded academic study notes with diagrams.",
  },
  {
    q: "Can I upgrade, downgrade, or cancel my subscription anytime?",
    a: "Yes. From your Billing & Subscription page inside LearnView, you can switch billing intervals, upgrade to Pro or Premium, or schedule a cancellation to Free at the end of your current paid billing period.",
  },
  {
    q: "How are payments processed in India (INR)?",
    a: "LearnView integrates with Razorpay for INR (₹) checkout. Paid plans are only activated after server-side HMAC SHA-256 signature verification. We never store raw card numbers or CVV details.",
  },
  {
    q: "What happens if I reach a monthly AI limit on the Free plan?",
    a: "Your saved notes, subjects, planner, videos, quiz history, and analytics remain accessible cleanly. AI generation actions display a clear limit message with an option to upgrade or wait until your monthly quota resets.",
  },
  {
    q: "Can I export my generated notes for offline revision?",
    a: "Yes. Every saved AI Note can be copied as Markdown, exported as HTML, or downloaded as a clean print-ready PDF.",
  },
];

export default function TrustAndFaqSection() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <section
      id="faq"
      className="py-16 sm:py-24 bg-[#F8FAFC] dark:bg-[#111827]/70"
    >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3 mb-10">
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Frequently Asked Questions
            </span>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              Everything you want to know
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? "rotate-180 text-indigo-500" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
  );
}
