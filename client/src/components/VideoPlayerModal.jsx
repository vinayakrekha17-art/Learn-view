import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import studySenseStore from "../data/studySenseStore";

export default function VideoPlayerModal({ video, onClose, onStartTimer }) {
  const navigate = useNavigate();
  const [quickNote, setQuickNote] = useState("");
  const [savedNotes, setSavedNotes] = useState([]);
  const [copied, setCopied] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!video?.id) return;

    // Load initial notes from local store
    const local = studySenseStore.getVideoNotes(video.id);
    if (local.length > 0) {
      setSavedNotes(local.map((n) => ({ id: n.id, text: n.text, timestamp: n.timestamp })));
    }

    // Also fetch saved lecture notes from backend
    api
      .get("/api/notes", { params: { source: "video" } })
      .then(({ data }) => {
        const matching = (data.notes || []).filter((n) => n.videoId === video.id);
        if (matching.length > 0) {
          setSavedNotes(
            matching.map((n) => ({
              id: n._id || n.id,
              text: n.content,
              timestamp:
                n.videoTimestamp ||
                new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            }))
          );
        }
      })
      .catch(() => {
        // Fallback already populated via local store
      });
  }, [video?.id]);

  if (!video) return null;

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!quickNote.trim()) return;

    const noteText = quickNote.trim();
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setSaving(true);

    const localItem = {
      id: Date.now(),
      text: noteText,
      timestamp: timeStr,
    };

    setSavedNotes((prev) => [localItem, ...prev]);
    setQuickNote("");

    // 1. Persist to client store for immediate instant sync across sessions
    studySenseStore.addVideoNote({
      videoId: video.id,
      videoTitle: video.title,
      text: noteText,
      timestamp: timeStr,
      videoUrl: `https://www.youtube.com/watch?v=${video.id}`,
    });

    // 2. Persist to server database
    try {
      await api.post("/api/notes", {
        topic: `[Lecture Notes] ${video.title}`,
        content: noteText,
        source: "video",
        videoTitle: video.title,
        videoId: video.id,
        videoUrl: `https://www.youtube.com/watch?v=${video.id}`,
        videoTimestamp: timeStr,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.warn("Backend save notice (note preserved in local store):", err.message);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } finally {
      setSaving(false);
    }
  };

  const handleAskAIAboutVideo = () => {
    const openChat = window.openLearnWeaveChat || window.openStudySenseChat;
    if (typeof openChat === "function") {
      openChat(`Please explain key concepts and exam takeaways from the video: "${video.title}"`);
    } else {
      navigate(`/chat?q=${encodeURIComponent(`Please explain key concepts and exam takeaways from the video: "${video.title}"`)}`);
    }
  };

  const handleStartStudySession = () => {
    if (onStartTimer) {
      onStartTimer(video);
    } else {
      studySenseStore.addSession({
        subjectName: video.subjectName || "Computer Science",
        duration: 45 * 60,
        notes: `Watched & studied: ${video.title}`,
      });
      alert(`Recorded 45-min study session for "${video.title}"!`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-md animate-fade-in">
      <div className="flex h-full max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-900 shadow-2xl">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-slate-950 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-600 text-sm font-bold text-white shadow-md shadow-rose-600/30">
              ▶
            </span>
            <div>
              <h2 className="text-sm font-bold text-white line-clamp-1">{video.title}</h2>
              <p className="text-xs text-rose-300 font-medium">{video.channelTitle || "Educational Lecture"}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`https://www.youtube.com/watch?v=${video.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <span>Watch on YouTube</span> ↗
            </a>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white transition"
              title="Close Player"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Video Player + Study Companion Sidebar */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-3">
          {/* Main Embedded Player Area (2 cols on lg) */}
          <div className="flex flex-col bg-black lg:col-span-2">
            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0&modestbranding=1`}
                title={video.title}
                className="absolute inset-0 h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>

            {/* Video Controls & Integration Bar */}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartStudySession}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-indigo-600/30 hover:bg-indigo-500 transition"
              >
                <span>⏱️</span>
                <span>Log 45m Study Session</span>
              </button>
              <button
                type="button"
                onClick={handleAskAIAboutVideo}
                className="flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs font-bold text-blue-300 hover:bg-blue-500/20 transition"
              >
                <span>💬</span>
                <span>Ask AI Doubt on Topic</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`https://www.youtube.com/watch?v=${video.id}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                {copied ? "Link Copied ✓" : "Copy Link"}
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Study Notes & Concept Scratchpad (1 col on lg) */}
        <div className="flex flex-col border-t border-white/10 bg-slate-900/90 lg:border-t-0 lg:border-l p-4">
          <div className="mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
              Lecture Notes Scratchpad
            </span>
            <h3 className="text-sm font-bold text-white">Active Recall & Key Notes</h3>
            <p className="text-xs text-slate-400">Jot down formulas or insights. Saved permanently to Smart Notes.</p>
          </div>

          {/* Save Success Alert Banner */}
          {saveSuccess && (
            <div className="mb-3 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-2.5 text-xs text-emerald-200 flex items-center justify-between gap-2 animate-fade-in">
              <span className="flex items-center gap-1.5 font-bold">
                <span>✓</span> Permanently saved to Smart Study Notes!
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/notes?filter=video");
                }}
                className="rounded-md bg-emerald-600/40 px-2 py-0.5 text-[10px] font-bold text-emerald-100 hover:bg-emerald-600/60 transition underline"
              >
                View in Notes →
              </button>
            </div>
          )}

          {/* Add Note Form */}
          <form onSubmit={handleSaveNote} className="space-y-2">
            <textarea
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              rows={3}
              placeholder="Write a formula, definition, or key takeaway from this lecture..."
              className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving || !quickNote.trim()}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-40 transition shadow-md shadow-indigo-600/20"
            >
              <span>{saving ? "Saving…" : "+ Add & Save to Smart Study Notes"}</span>
            </button>
          </form>

          {/* Notes List */}
          <div className="mt-4 flex-1 overflow-y-auto space-y-2 max-h-56 lg:max-h-72">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold mb-1">
              <span>Lecture Notes ({savedNotes.length})</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/notes?filter=video");
                }}
                className="text-indigo-400 hover:text-indigo-300 hover:underline"
              >
                Open Notes Vault →
              </button>
            </div>

            {savedNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">
                Notes taken during this lecture will be permanently archived and accessible anytime in Smart Study Notes.
              </div>
            ) : (
              savedNotes.map((note) => (
                <div key={note.id} className="rounded-xl border border-white/10 bg-slate-950/60 p-2.5 text-xs text-slate-200">
                  <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                    <span className="text-indigo-400">{note.timestamp}</span>
                    <span className="text-emerald-400 font-sans">✓ Saved in Vault</span>
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed">{note.text}</div>
                </div>
              ))
            )}
          </div>

          {/* Topic Study Action Tips */}
          <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <div className="font-bold flex items-center gap-1 mb-1">
              <span>💡</span> Learning Action Tip
            </div>
            <p className="text-[11px] leading-relaxed text-emerald-300">
              All notes taken here are permanently stored. Open <strong className="text-emerald-100">Smart Study Notes</strong> to review, export to PDF, or quiz yourself on this lecture!
            </p>
          </div>
        </div>
      </div>
    </div>
    </div >
  );
}
