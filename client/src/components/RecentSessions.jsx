import { Clock, Trash2, Calendar } from "lucide-react";

export default function RecentSessions({ sessions = [], onDeleteSession }) {
  return (
    <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Today's Focus Logs
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            {sessions.length} session{sessions.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              No sessions completed yet today.
            </p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id || s._id}
                className="group p-3 rounded-2xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-between gap-3 hover:border-slate-200 transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {s.subjectName || s.subject || "Study"}
                    </span>
                    {s.topicName && (
                      <span className="text-[11px] text-slate-400 truncate">
                        · {s.topicName}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <Calendar className="w-2.5 h-2.5" />
                    <span>{s.date || "Today"}</span>
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {Math.floor(s.duration / 60)}m
                  </span>
                  {onDeleteSession && (
                    <button
                      type="button"
                      onClick={() => onDeleteSession(s.id || s._id)}
                      title="Delete log"
                      className="p-1 rounded-md text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
