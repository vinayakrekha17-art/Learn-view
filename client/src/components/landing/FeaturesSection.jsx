import {
  BookOpen,
  Bot,
  ChartNoAxesCombined,
  ClipboardCheck,
  CalendarDays,
  Flame,
  Lightbulb,
  Video,
} from "lucide-react";

const FEATURES = [
  {
    title: "AI Notes — RAG + Gemini",
    icon: BookOpen,
    color: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60",
    description:
      "Upload PDF, DOCX, Markdown, or text study material and generate structured notes with Mermaid diagrams, exam points, and zero invented citations.",
  },
  {
    title: "AI Chat / Study Assistant",
    icon: Bot,
    color: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60",
    description:
      "Ask academic questions anytime with conversation context and document-grounded Q&A powered by Gemini.",
  },
  {
    title: "Video Learning",
    icon: Video,
    color: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60",
    description:
      "Discover educational videos by subject, save playlists to your study library, and write timestamped personal video notes.",
  },
  {
    title: "AI Practice Quiz",
    icon: ClipboardCheck,
    color: "text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60",
    description:
      "Generate adaptive Practice and Exam quizzes by topic or course file, review detailed explanations, and surface weak concepts.",
  },
  {
    title: "Study Planner",
    icon: CalendarDays,
    color: "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/60",
    description:
      "Plan subjects, targets, tasks, and timed focus sessions so every week's syllabus stays realistic and organized.",
  },
  {
    title: "Study Analytics",
    icon: ChartNoAxesCombined,
    color: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60",
    description:
      "Visualize study hours, quiz accuracy trends, and subject distribution with actionable self-assessment insights.",
  },
  {
    title: "My Actions",
    icon: Lightbulb,
    color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60",
    description:
      "Receive prioritized next study recommendations derived directly from your weak topics, goals, and recent sessions.",
  },
  {
    title: "Streaks & Habits",
    icon: Flame,
    color: "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/60",
    description:
      "Build steady daily learning momentum with focus timers, daily targets, and transparent consistency tracking.",
  },
];

export default function FeaturesSection() {
  return (
    <section id="features" className="py-16 sm:py-24 bg-white dark:bg-[#0F172A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center space-y-3 mb-12">
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Complete Learning Toolkit
          </span>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            Every study workflow connected in one platform
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Stop jumping between disconnected note apps, chatbots, timers, and spreadsheets. LearnView unifies preparation from syllabus ingestion to exam readiness.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="group rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#1E293B]/70 p-5 hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:shadow-lg hover:-translate-y-0.5 transition duration-200"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${feature.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
