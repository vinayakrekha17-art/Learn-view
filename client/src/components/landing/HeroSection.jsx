import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Flame,
  Sparkles,
} from "lucide-react";

const PREVIEW_TABS = [
  {
    id: "notes",
    label: "AI Notes (RAG + Gemini)",
    icon: BookOpen,
    badge: "Source-Grounded Study Guide",
    title: "Database Management Systems — B+ Trees & Indexing",
    subtitle: "Intermediate · Grounded in uploaded course syllabus + handbook.md",
    bullets: [
      "Mermaid B+ Tree node & leaf pointer diagram rendered automatically",
      "Key insertion / split invariants & time complexity summary",
      "Exam practice questions & quick revision checklist included",
    ],
    footerTag: "RAG Retrieval: 6 matching syllabus chunks · Export PDF / Markdown",
  },
  {
    id: "chat",
    label: "AI Study Assistant",
    icon: Bot,
    badge: "Context-Aware Tutor",
    title: "Ask follow-up doubts grounded in your uploaded PDFs",
    subtitle: "Conversation history + semantic cosine similarity citations",
    bullets: [
      "Step-by-step code & derivation walkthroughs with clear formatting",
      "Page-level source citations when querying course material",
      "Follow-up hints without inventing textbook references",
    ],
    footerTag: "Document-grounded mode · Conversation memory saved",
  },
  {
    id: "quiz",
    label: "AI Practice Quiz",
    icon: ClipboardCheck,
    badge: "Adaptive Self-Assessment",
    title: "Computer Networks — TCP Congestion Control (5 Questions)",
    subtitle: "Timed Practice & Exam Modes · Instant Topic Weakness Feedback",
    bullets: [
      "Adaptive difficulty tailored to your recent quiz accuracy",
      "Detailed explanations after submission for every question",
      "Feeds weak topics straight into Study Analytics & My Actions",
    ],
    footerTag: "Automatic attempt history · Progress & accuracy trends",
  },
];

export default function HeroSection() {
  const [activeTab, setActiveTab] = useState("notes");
  const current = PREVIEW_TABS.find((t) => t.id === activeTab) || PREVIEW_TABS[0];

  const scrollToFeatures = (e) => {
    e.preventDefault();
    document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      id="home"
      className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-slate-200/70 dark:border-slate-800/80"
    >
      {/* Subtle Ambient Background Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.14),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(36,59,128,0.10),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.22),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(56,189,248,0.10),_transparent_55%)]"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Copy */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            All-in-One AI Study Workspace · LearnView
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-black tracking-tight text-slate-900 dark:text-white leading-[1.08]">
              Learn Smarter.{" "}
              <span className="bg-gradient-to-r from-[#243B80] via-indigo-600 to-sky-500 dark:from-indigo-400 dark:via-sky-400 dark:to-teal-300 bg-clip-text text-transparent">
                Grow Faster.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Organize your subjects, generate source-grounded study notes with RAG + Gemini, practice
              adaptive quizzes, watch focused learning videos, and track daily study momentum — inside
              one calm academic workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#243B80] to-indigo-600 hover:from-indigo-700 hover:to-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/25 transition active:scale-95"
            >
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="#features"
              onClick={scrollToFeatures}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-bold transition"
            >
              Explore Features
            </a>
          </div>

          {/* Grounded Product Highlights (no fabricated stats) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
            {[
              { label: "RAG + Gemini", sub: "Syllabus-grounded notes" },
              { label: "PDF / DOCX / MD", sub: "Upload your material" },
              { label: "Adaptive Quizzes", sub: "Practice & exam prep" },
              { label: "Free Tier", sub: "Start at ₹0/month" },
            ].map((item) => (
              <div key={item.label} className="space-y-0.5">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                  {item.label}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Interactive Product Preview */}
        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-[#1E293B] shadow-2xl shadow-slate-900/10 dark:shadow-black/40 overflow-hidden">
            {/* Mock Browser / Workspace Bar */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                LearnView Workspace Preview
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <Flame className="w-3 h-3" /> Streak Active
              </span>
            </div>

            {/* Interactive Module Selector */}
            <div className="px-4 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5 bg-slate-50/40 dark:bg-slate-900/40">
              {PREVIEW_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Preview Content */}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300">
                  <Database className="w-3 h-3" />
                  {current.badge}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">
                  Beginner · Intermediate · Advanced
                </span>
              </div>

              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {current.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {current.subtitle}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/80 dark:bg-slate-900/60 p-4 space-y-2.5">
                {current.bullets.map((line) => (
                  <div key={line} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium">{current.footerTag}</span>
                <Link
                  to="/signup"
                  className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  Try it free <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
