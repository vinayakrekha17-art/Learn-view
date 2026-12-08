import { useState } from "react";
import { BookOpen, Bot, ClipboardCheck, ChartNoAxesCombined, Check, Sparkles } from "lucide-react";

const VIEWS = [
  {
    id: "rag-notes",
    label: "AI Smart Notes",
    icon: BookOpen,
    heading: "Structured Study Guides with Diagrams & Source Grounding",
    description:
      "Inside /notes, LearnView pairs your uploaded course files (PDF, DOCX, MD, TXT) with vector retrieval and Gemini generation — rendering clean sections, Mermaid diagrams, practice questions, and PDF/HTML/Markdown export.",
    panels: [
      { label: "Learning Levels", value: "Beginner · Intermediate · Advanced" },
      { label: "Retrieval Mode", value: "Strict docs/ grounding or Hybrid" },
      { label: "Visuals Included", value: "Mermaid Diagrams + Conceptual Charts" },
      { label: "Exports", value: "Print-Ready PDF, HTML & Markdown" },
    ],
  },
  {
    id: "tutor",
    label: "AI Study Assistant",
    icon: Bot,
    heading: "Ask Questions Directly Against Your Course Material",
    description:
      "Switch between general Gemini academic tutoring and document-grounded RAG Q&A inside /chat — with saved conversation threads, Markdown formatting, and citation chips.",
    panels: [
      { label: "Session Memory", value: "Multi-turn threaded study chats" },
      { label: "Grounded Mode", value: "Top-K cosine similarity retrieval" },
      { label: "Code & Math", value: "Formatted syntax blocks & derivations" },
      { label: "Feedback Loop", value: "Helpful rating & answer verification" },
    ],
  },
  {
    id: "quiz",
    label: "AI Practice Quiz",
    icon: ClipboardCheck,
    heading: "Practice & Timed Exam Quizzes with Weakness Detection",
    description:
      "Search any topic or pick a subject in /quiz to test recall across Practice or Exam mode, review detailed answer rationales, and track improvement over attempts.",
    panels: [
      { label: "Quiz Modes", value: "Practice (guided) & Exam (timed)" },
      { label: "Question Review", value: "Score breakdown + explanations" },
      { label: "Weak Topics", value: "Feeds My Actions recommendations" },
      { label: "Attempt History", value: "Track before & after progress" },
    ],
  },
  {
    id: "analytics",
    label: "Analytics & Habits",
    icon: ChartNoAxesCombined,
    heading: "Measurable Study Time, Accuracy & Daily Consistency",
    description:
      "Stay honest with real study session timers, subject distribution charts, goal completion rates, and streak tracking across /analytics, /goals, /streaks, and /next-action.",
    panels: [
      { label: "Session Timer", value: "Active study logging per subject" },
      { label: "Subject Balance", value: "Actual hours vs weekly targets" },
      { label: "Next Best Action", value: "Prioritized revision suggestions" },
      { label: "Daily Streaks", value: "Consistent study habit tracking" },
    ],
  },
];

export default function ProductShowcase() {
  const [selected, setSelected] = useState("rag-notes");
  const current = VIEWS.find((v) => v.id === selected) || VIEWS[0];

  return (
    <section className="py-16 sm:py-24 bg-white dark:bg-[#0F172A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-10">
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Inside LearnView
          </span>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            Designed around real student workflows
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Explore the core workspaces included in every LearnView account.
          </p>
        </div>

        {/* Tab Bar */}
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          {VIEWS.map((view) => {
            const Icon = view.icon;
            const active = view.id === selected;
            return (
              <button
                key={view.id}
                type="button"
                onClick={() => setSelected(view.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition ${
                  active
                    ? "bg-[#243B80] dark:bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                    : "border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-4 h-4" />
                {view.label}
              </button>
            );
          })}
        </div>

        {/* Showcase Card */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 dark:from-[#1E293B] dark:via-[#1E293B] dark:to-indigo-950/30 p-6 sm:p-10 shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <Sparkles className="w-4 h-4" />
                {current.label}
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
                {current.heading}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.description}
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {current.panels.map((p) => (
                <div
                  key={p.label}
                  className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 p-4 shadow-xs"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-teal-600 dark:text-teal-400 mb-1.5">
                    <Check className="w-3.5 h-3.5" />
                    {p.label}
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                    {p.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
