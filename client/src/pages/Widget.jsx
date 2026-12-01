import { useEffect, useState } from "react";
import api from "../api/client";
import { formatTime } from "../utils/formatTime";
import { useStudyTimer } from "../hooks/useStudyTimer";

export default function Widget() {
  const [subjects, setSubjects] = useState([]);
  const {
    seconds,
    isRunning,
    subject,
    setSubject,
    changeSubject,
    startTimer,
    pauseTimer,
    stopTimer,
  } = useStudyTimer();

  useEffect(() => {
    api
      .get("/api/subjects")
      .then((res) => {
        setSubjects(res.data || []);
        if (res.data?.length > 0) {
          setSubject(res.data[0].name);
        }
      })
      .catch((err) => console.error("Widget subjects error:", err));
  }, [setSubject]);

  return (
    <div
      className="flex h-screen w-screen flex-col items-center justify-between bg-slate-900 p-3 select-none text-white font-sans"
      style={{ WebkitAppRegion: "drag" }}
    >
      {/* Drag Bar & Title */}
      <div className="flex w-full items-center justify-between text-[11px] text-slate-400">
        <span className="font-semibold text-indigo-400">Study Timer</span>
        <span className="flex items-center gap-1">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              isRunning ? "animate-pulse bg-emerald-400" : "bg-slate-600"
            }`}
          />
          {isRunning ? "Running" : "Paused"}
        </span>
      </div>

      {/* Subject Dropdown */}
      <div className="w-full" style={{ WebkitAppRegion: "no-drag" }}>
        <select
          value={subject}
          onChange={(e) => changeSubject(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-slate-800 px-2 py-1 text-xs font-medium text-white focus:outline-none"
        >
          {subjects.length === 0 && <option value="General Study">General Study</option>}
          {subjects.map((s) => (
            <option key={s._id || s.name} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Timer Digits */}
      <div className="font-mono text-3xl font-extrabold tracking-wider text-white">
        {formatTime(seconds)}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2" style={{ WebkitAppRegion: "no-drag" }}>
        {!isRunning ? (
          <button
            type="button"
            onClick={startTimer}
            title="Start"
            className="flex h-8 w-14 items-center justify-center rounded-lg bg-emerald-600 font-bold text-white shadow hover:bg-emerald-500 active:scale-95"
          >
            ▶
          </button>
        ) : (
          <button
            type="button"
            onClick={pauseTimer}
            title="Pause"
            className="flex h-8 w-14 items-center justify-center rounded-lg bg-amber-600 font-bold text-white shadow hover:bg-amber-500 active:scale-95"
          >
            ⏸
          </button>
        )}

        <button
          type="button"
          onClick={stopTimer}
          disabled={seconds === 0}
          title="Stop & Save"
          className="flex h-8 w-14 items-center justify-center rounded-lg bg-rose-600 font-bold text-white shadow hover:bg-rose-500 active:scale-95 disabled:opacity-40"
        >
          ⏹
        </button>
      </div>
    </div>
  );
}
