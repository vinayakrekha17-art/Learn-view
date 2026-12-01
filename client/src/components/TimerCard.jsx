import { useEffect, useState } from "react";
import { formatTime } from "../utils/formatTime";
import { useStudyTimer } from "../hooks/useStudyTimer";
import { Play, Pause, Square, RotateCcw, ExternalLink, Check, Sparkles } from "lucide-react";

export default function TimerCard({
  subjects = [],
  initialSubject = "",
  initialTopic = "",
  initialPlannedMinutes = 30,
  taskId = null,
  onSessionSaved,
}) {
  const [notesInput, setNotesInput] = useState("");
  const [plannedMinutes, setPlannedMinutes] = useState(initialPlannedMinutes || 30);

  const {
    seconds,
    isRunning,
    subject,
    setSubject,
    topic,
    setTopic,
    changeSubject,
    startTimer,
    pauseTimer,
    stopTimer,
    resetTimer,
    sessionId,
  } = useStudyTimer(onSessionSaved);

  useEffect(() => {
    if (initialSubject && !subject) {
      setSubject(initialSubject);
    } else if (subjects.length > 0 && !subject) {
      setSubject(subjects[0].name || subjects[0]);
    }
    if (initialTopic && !topic) {
      setTopic(initialTopic);
    }
  }, [subjects, initialSubject, initialTopic, subject, topic, setSubject, setTopic]);

  const handleStop = async () => {
    await stopTimer(notesInput.trim());
    setNotesInput("");
  };

  const openFloatingWidget = () => {
    const w = 320;
    const h = 240;
    const left = window.screen.width - w - 24;
    const top = 32;
    window.open(
      "/widget",
      "StudyTimerWidget",
      `width=${w},height=${h},left=${left},top=${top},resizable=no,scrollbars=no,status=no,toolbar=no,menubar=no,location=no`
    );
  };

  // Progress percentage against planned duration
  const plannedSeconds = plannedMinutes * 60;
  const progressPercent = Math.min(100, Math.round((seconds / plannedSeconds) * 100));

  return (
    <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-8 shadow-xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6366F1] dark:text-[#818CF8]">
            Distraction-Free Workspace
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Focus Session Timer
          </h2>
        </div>

        <button
          type="button"
          onClick={openFloatingWidget}
          title="Open mini floating widget"
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          <span>Mini Widget</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>

      {/* Selectors */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Subject
          </label>
          <select
            value={subject}
            onChange={(e) => changeSubject(e.target.value)}
            disabled={isRunning}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
          >
            {subjects.length === 0 && <option value="General Study">General Study</option>}
            {subjects.map((sub) => {
              const name = sub.name || sub;
              return (
                <option key={sub._id || sub.id || name} value={name}>
                  {name}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Topic or Objective
          </label>
          <input
            type="text"
            placeholder="e.g. Normalization, Polymorphism"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            disabled={isRunning}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Planned Duration
          </label>
          <select
            value={plannedMinutes}
            onChange={(e) => setPlannedMinutes(Number(e.target.value))}
            disabled={isRunning}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 disabled:opacity-60"
          >
            {[15, 25, 30, 45, 60, 90].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Digital Clock Display */}
      <div className="my-8 flex flex-col items-center justify-center p-8 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800/80">
        <div className="font-mono text-5xl sm:text-6xl md:text-7xl font-black tracking-tight text-slate-900 dark:text-white">
          {formatTime(seconds)}
        </div>

        <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <span
            className={`w-2 h-2 rounded-full ${
              isRunning
                ? "bg-emerald-500 animate-pulse"
                : sessionId
                ? "bg-amber-500"
                : "bg-slate-400"
            }`}
          />
          <span className="text-slate-700 dark:text-slate-300">
            {isRunning
              ? `Focusing on ${subject || "Study"}${topic ? ` · ${topic}` : ""}`
              : sessionId
              ? "Session Paused"
              : "Timer Ready"}
          </span>
        </div>

        {/* Progress Bar against planned duration */}
        <div className="mt-6 w-full max-w-md">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
            <span>
              Elapsed: {Math.floor(seconds / 60)}m / {plannedMinutes}m
            </span>
            <span className="font-bold">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Session Notes Input */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Session notes (e.g. Completed lecture review and problem set)..."
          value={notesInput}
          onChange={(e) => setNotesInput(e.target.value)}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* Main Action Buttons */}
      <div className="grid grid-cols-3 gap-3">
        {!isRunning ? (
          <button
            type="button"
            onClick={() => startTimer({ taskId, plannedDurationMinutes: plannedMinutes })}
            className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold shadow-xs transition active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{sessionId ? "Resume" : "Start Focus"}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={pauseTimer}
            className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition active:scale-95"
          >
            <Pause className="w-4 h-4 fill-current" />
            <span>Pause</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleStop}
          disabled={seconds === 0 && !sessionId}
          className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Check className="w-4 h-4" />
          <span>Finish & Save</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (window.confirm("Reset timer without saving session?")) {
              resetTimer();
            }
          }}
          disabled={seconds === 0 && !sessionId}
          className="inline-flex items-center justify-center gap-1.5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
