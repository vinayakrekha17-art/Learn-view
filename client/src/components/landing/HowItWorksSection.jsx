import { UploadCloud, Sparkles, TrendingUp } from "lucide-react";

const STEPS = [
  {
    step: "01",
    title: "Add Subjects & Upload Material",
    icon: UploadCloud,
    description:
      "Create your subjects and upload lecture PDFs, DOCX guides, or Markdown notes. LearnView indexes your material locally using embeddings and cosine retrieval.",
  },
  {
    step: "02",
    title: "Generate Grounded Notes, Quizzes & Answers",
    icon: Sparkles,
    description:
      "Pick Beginner, Intermediate, or Advanced depth to generate RAG-grounded notes with diagrams, ask the AI Study Assistant, or take adaptive quizzes.",
  },
  {
    step: "03",
    title: "Practice Daily & Track Measurable Progress",
    icon: TrendingUp,
    description:
      "Log study timer sessions, maintain your daily streak, and review Study Analytics & My Actions to focus directly on weak topics before exams.",
  },
];

export default function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-24 bg-[#F8FAFC] dark:bg-[#111827]/70 border-y border-slate-200/70 dark:border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-12">
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            How LearnView Works
          </span>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            From raw syllabus to exam confidence in 3 steps
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Built around real semester workflows — upload once, study deeply across notes, tutor chat, videos, and quizzes.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="relative rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-7 shadow-sm"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-3xl font-black text-slate-200 dark:text-slate-700 select-none">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-2">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
