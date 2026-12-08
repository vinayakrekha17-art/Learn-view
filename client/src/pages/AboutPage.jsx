import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ShieldCheck, Target } from "lucide-react";
import LandingNavbar from "../components/landing/LandingNavbar";
import LandingFooter from "../components/landing/LandingFooter";

export default function AboutPage() {
  useEffect(() => {
    document.title = "About Us | LearnView — Learn Smarter. Grow Faster.";
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#172033] dark:text-[#F8FAFC] flex flex-col">
      <LandingNavbar />
      <main className="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-10">
        <div className="space-y-4">
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            About LearnView
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            Built to turn scattered study effort into structured academic growth.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            LearnView is a unified AI learning platform designed for students preparing for coursework,
            technical interviews, and semester exams. Instead of splitting focus across generic chatbots,
            note editors, YouTube tabs, and timers, LearnView brings your syllabus documents, RAG-grounded
            AI Notes, Study Assistant, Video Learning, Practice Quizzes, and Progress Analytics together.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: BookOpen,
              title: "Syllabus-Grounded AI",
              desc: "AI Notes and RAG Q&A prioritize chunks retrieved directly from your uploaded materials and avoid fabricated references.",
            },
            {
              icon: Target,
              title: "Actionable Momentum",
              desc: "Sessions, quizzes, weak-topic detection, and daily streaks connect directly into My Actions so you always know what to revise next.",
            },
            {
              icon: ShieldCheck,
              title: "Student-Friendly Billing",
              desc: "Start with a free account and only upgrade when higher AI generation quotas or detailed analytics fit your semester needs.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {card.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {card.desc}
                </p>
              </div>
            );
          })}
        </div>

        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Ready to explore LearnView?
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Create your free workspace or inspect available plans in INR.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/signup"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
            >
              Get Started Free <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/#pricing"
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              View Pricing
            </Link>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
