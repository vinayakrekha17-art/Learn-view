import { formatHoursMinutes } from "../utils/formatTime";

export default function StatsCards({ stats }) {
  if (!stats) return null;

  const progressPct = stats.goalTarget > 0
    ? Math.min(100, Math.round((stats.todayTotal / stats.goalTarget) * 100))
    : 0;

  const cards = [
    {
      label: "Today's Study Time",
      value: formatHoursMinutes(stats.todayTotal),
      subtext: `Daily Goal: ${stats.dailyGoalHours}h (${progressPct}%)`,
      icon: "⏱",
      color: "border-indigo-500/40 text-indigo-400 bg-indigo-500/10",
    },
    {
      label: "Current Streak",
      value: `${stats.currentStreak} Days`,
      subtext: `Best: ${stats.bestStreak} Days`,
      icon: "🔥",
      color: "border-amber-500/40 text-amber-400 bg-amber-500/10",
    },
    {
      label: "Active Subjects",
      value: stats.subjectCount || 0,
      subtext: "Tracked courses",
      icon: "📚",
      color: "border-purple-500/40 text-purple-400 bg-purple-500/10",
    },
    {
      label: "Sessions Today",
      value: stats.sessionCount || 0,
      subtext: "Completed intervals",
      icon: "🎯",
      color: "border-emerald-500/40 text-emerald-400 bg-emerald-500/10",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div
            key={c.label}
            className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 shadow-lg backdrop-blur-md transition hover:border-white/20 hover:bg-white/[0.05]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {c.label}
              </span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-xl border text-base ${c.color}`}
              >
                {c.icon}
              </span>
            </div>
            <div className="mt-3 text-2xl font-bold tracking-tight text-white">{c.value}</div>
            <div className="mt-1 text-xs text-slate-400">{c.subtext}</div>
          </div>
        ))}
      </div>

      {stats.goalTarget > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="font-medium">Today's Goal Progress</span>
            <span className="font-semibold text-indigo-300">
              {formatHoursMinutes(stats.todayTotal)} / {stats.dailyGoalHours} hours ({progressPct}%)
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
