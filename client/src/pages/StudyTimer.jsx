import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";
import TimerCard from "../components/TimerCard";
import RecentSessions from "../components/RecentSessions";
import { Timer, Plus, Sparkles, History } from "lucide-react";

export default function StudyTimer() {
  const [searchParams] = useSearchParams();
  const preselectedSubject = searchParams.get("subject") || "";
  const preselectedTopic = searchParams.get("topic") || "";
  const preselectedTaskId = searchParams.get("taskId") || null;
  const preselectedDuration = Number(searchParams.get("duration")) || 30;

  const [subjects, setSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [manualSubject, setManualSubject] = useState("");
  const [manualTopic, setManualTopic] = useState("");
  const [manualMinutes, setManualMinutes] = useState(45);
  const [manualNotes, setManualNotes] = useState("");
  const [showManualModal, setShowManualModal] = useState(false);

  const loadData = async () => {
    // 1. Fetch subjects
    try {
      const { data } = await api.get("/api/v1/subjects");
      if (data.subjects && data.subjects.length > 0) {
        setSubjects(data.subjects);
        if (!manualSubject) {
          setManualSubject(preselectedSubject || data.subjects[0].name);
        }
      } else {
        const rawSubjects = studySenseStore.getSubjects();
        setSubjects(rawSubjects);
        if (!manualSubject && rawSubjects.length > 0) {
          setManualSubject(preselectedSubject || rawSubjects[0].name);
        }
      }
    } catch {
      const rawSubjects = studySenseStore.getSubjects();
      setSubjects(rawSubjects);
      if (!manualSubject && rawSubjects.length > 0) {
        setManualSubject(preselectedSubject || rawSubjects[0].name);
      }
    }

    // 2. Fetch sessions
    try {
      const { data } = await api.get("/api/v1/sessions/history");
      if (data.sessions) {
        const mapped = data.sessions.map((s) => ({
          id: s._id,
          subjectName: s.subjectName || s.subject,
          topicName: s.topicName || s.topic,
          duration: s.duration || s.activeDurationSeconds || 0,
          date: s.completedAt
            ? new Date(s.completedAt).toLocaleDateString()
            : s.createdAt
            ? new Date(s.createdAt).toLocaleDateString()
            : "Today",
          notes: s.notes,
        }));
        setSessions(mapped);
      } else {
        setSessions(studySenseStore.getSessions());
      }
    } catch {
      setSessions(studySenseStore.getSessions());
    }
  };

  useEffect(() => {
    loadData();
    const unsub = studySenseStore.subscribe(loadData);
    return unsub;
  }, [preselectedSubject]);

  const handleDeleteSession = async (id) => {
    if (!window.confirm("Delete this session record?")) return;
    studySenseStore.deleteSession(id);
    await loadData();
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualSubject || manualMinutes <= 0) return;

    try {
      const { data: startRes } = await api.post("/api/v1/sessions/start", {
        subject: manualSubject,
        topic: manualTopic.trim(),
      });
      if (startRes.session) {
        await api.post(`/api/v1/sessions/${startRes.session._id}/finish`, {
          notes: manualNotes.trim(),
        });
      }
    } catch {
      // Fallback
    }

    studySenseStore.addSession({
      subjectName: manualSubject,
      duration: manualMinutes * 60,
      notes: `${manualTopic ? `[${manualTopic}] ` : ""}${manualNotes.trim()}`,
      date: new Date().toISOString().split("T")[0],
    });

    setShowManualModal(false);
    setManualNotes("");
    setManualTopic("");
    await loadData();
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Timer className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Empirical Time Tracking
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Study Session Timer
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Record focused deep-work sessions with full server-backed persistence and reload recovery.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowManualModal(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition"
        >
          <Plus className="w-4 h-4" />
          <span>Log Past Session Manually</span>
        </button>
      </div>

      {/* Main Focus Timer Card & Today's Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <TimerCard
            subjects={subjects}
            initialSubject={preselectedSubject}
            initialTopic={preselectedTopic}
            initialPlannedMinutes={preselectedDuration}
            taskId={preselectedTaskId}
            onSessionSaved={loadData}
          />
        </div>
        <div>
          <RecentSessions
            sessions={sessions.slice(0, 6)}
            onDeleteSession={handleDeleteSession}
          />
        </div>
      </div>

      {/* Historical Sessions Table */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Recorded Study Sessions History ({sessions.length})
            </h2>
          </div>
          <span className="text-xs text-slate-400">Measured wall-clock study records</span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase font-semibold">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Subject & Topic</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Notes</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No study sessions recorded yet. Start the timer to log your first session!
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3 text-slate-400">{s.date}</td>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      {s.subjectName}
                      {s.topicName && (
                        <span className="ml-1.5 text-slate-400 font-normal">
                          · {s.topicName}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {Math.floor(s.duration / 60)} min {s.duration % 60 > 0 ? `${s.duration % 60}s` : ""}
                    </td>
                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">{s.notes || "—"}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteSession(s.id)}
                        className="text-red-500 hover:text-red-700 font-semibold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Log Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl animate-fade-in">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Log Past Study Session
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a study session completed away from the computer.
            </p>

            <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject *
                </label>
                <select
                  value={manualSubject}
                  onChange={(e) => setManualSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                >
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
                  Topic (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Exception Handling"
                  value={manualTopic}
                  onChange={(e) => setManualTopic(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Duration (Minutes) *
                </label>
                <input
                  type="number"
                  min="5"
                  max="480"
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Read Chapter 4 and solved exercises"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                >
                  Save Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
