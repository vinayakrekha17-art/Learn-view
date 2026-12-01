import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import VideoPlayerModal from "./VideoPlayerModal";
import studySenseStore from "../data/studySenseStore";

export default function LearningSuiteSection({
  attentionSubjects = [],
  nextAction = null,
  onActionAdded = null,
}) {
  const navigate = useNavigate();
  const [selectedTool, setSelectedTool] = useState("chat"); // 'videos' | 'notes' | 'quiz' | 'chat' | 'next-action'
  const [activeVideoModal, setActiveVideoModal] = useState(null);
  const [customQuestion, setCustomQuestion] = useState("");
  const [customNoteTopic, setCustomNoteTopic] = useState("");
  const [planAdded, setPlanAdded] = useState(false);

  // Top focus subject name for context
  const focusSubject = attentionSubjects[0]?.name || nextAction?.subjectName || "Database Systems";

  const tools = [
    {
      id: "videos",
      name: "Learning Videos",
      icon: "🎥",
      path: "/videos",
      tag: "Curated Lectures",
      desc: "Watch high-yield video lectures across your courses.",
      accent: "rose",
      borderHover: "hover:border-rose-400 hover:shadow-rose-500/10",
      activeBg: "bg-rose-50 border-rose-400 text-rose-900 ring-2 ring-rose-400/20",
      pillBadge: "bg-rose-100 text-rose-700",
      actionText: "Browse Videos →",
    },
    {
      id: "notes",
      name: "Smart Study Notes",
      icon: "📓",
      path: "/notes",
      tag: "AI Revision",
      desc: "Formula sheets, structured summaries & PDF exports.",
      accent: "emerald",
      borderHover: "hover:border-emerald-400 hover:shadow-emerald-500/10",
      activeBg: "bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-400/20",
      pillBadge: "bg-emerald-100 text-emerald-700",
      actionText: "Open Notes →",
    },
    {
      id: "quiz",
      name: "AI Practice Quiz",
      icon: "📝",
      path: "/quiz",
      tag: "Adaptive MCQs",
      desc: "Instant MCQs with weak-topic analytics and scoring.",
      accent: "purple",
      borderHover: "hover:border-purple-400 hover:shadow-purple-500/10",
      activeBg: "bg-purple-50 border-purple-400 text-purple-900 ring-2 ring-purple-400/20",
      pillBadge: "bg-purple-100 text-purple-700",
      actionText: "Take Quiz →",
    },
    {
      id: "chat",
      name: "AI Chatbot",
      icon: "💬",
      path: "/chat",
      tag: "Verified AI Tutor",
      desc: "Step-by-step academic Q&A with course grounding.",
      accent: "indigo",
      borderHover: "hover:border-indigo-400 hover:shadow-indigo-500/10",
      activeBg: "bg-indigo-50 border-indigo-400 text-indigo-900 ring-2 ring-indigo-400/20",
      pillBadge: "bg-indigo-100 text-indigo-700",
      actionText: "Chat Tutor →",
    },
    {
      id: "next-action",
      name: "My Next Action",
      icon: "🚀",
      path: "/next-action",
      tag: "Prescriptive Move",
      desc: "Evidence-backed priority steps to close learning gaps.",
      accent: "amber",
      borderHover: "hover:border-amber-400 hover:shadow-amber-500/10",
      activeBg: "bg-amber-50 border-amber-400 text-amber-900 ring-2 ring-amber-400/20",
      pillBadge: "bg-amber-100 text-amber-700",
      actionText: "View Plan →",
    },
  ];

  // Quick prompt handlers
  const handleAskPrompt = (prompt) => {
    const openChat = window.openLearnWeaveChat || window.openStudySenseChat;
    if (typeof openChat === "function") {
      openChat(prompt);
    } else {
      navigate(`/chat?q=${encodeURIComponent(prompt)}`);
    }
  };

  const handleCustomQuestionSubmit = (e) => {
    e.preventDefault();
    if (!customQuestion.trim()) return;
    handleAskPrompt(customQuestion.trim());
  };

  const handleCustomNoteSubmit = (e) => {
    e.preventDefault();
    if (!customNoteTopic.trim()) return;
    navigate(`/notes?topic=${encodeURIComponent(customNoteTopic.trim())}`);
  };

  const handleAddNextActionToPlan = () => {
    if (!nextAction) return;
    studySenseStore.addPlannedAction({
      recommendationId: nextAction.id,
      subjectId: nextAction.subjectId,
      subjectName: nextAction.subjectName,
      durationMinutes: nextAction.recommendedTimeMinutes,
      reason: nextAction.reason,
      evidence: nextAction.evidence,
    });
    setPlanAdded(true);
    if (onActionAdded) onActionAdded();
  };

  const sampleVideos = [
    {
      id: "5_P54e_dF9E",
      title: "Database Normalization Course — 1NF, 2NF, 3NF & BCNF",
      channelTitle: "freeCodeCamp.org",
      duration: "28 mins",
      subjectName: "Database Systems",
      thumbnail: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=480&auto=format&fit=crop&q=60",
    },
    {
      id: "26QPDBe-NB8",
      title: "Operating Systems Architecture & Virtual Memory Paging",
      channelTitle: "freeCodeCamp.org",
      duration: "2 hrs",
      subjectName: "Operating Systems",
      thumbnail: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=480&auto=format&fit=crop&q=60",
    },
    {
      id: "aircAruvnKk",
      title: "Essence of Linear Algebra — Vectors & Matrices",
      channelTitle: "3Blue1Brown",
      duration: "10 mins",
      subjectName: "Discrete Mathematics",
      thumbnail: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=480&auto=format&fit=crop&q=60",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600 text-white text-xs font-bold">
              ⚡
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
              Interactive Learning Suite
            </span>
          </div>
          <h2 className="mt-1 text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            AI Assistants & Study Tools
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Select any tool below to launch interactive previews or jump straight into study mode.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-400 font-medium">Click tool to test:</span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
            5 Interactive Tools
          </span>
        </div>
      </div>

      {/* 5-Tool Cards Grid (Preserving the strict sequence) */}
      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {tools.map((t) => {
          const isSelected = selectedTool === t.id;
          return (
            <div
              key={t.id}
              onClick={() => setSelectedTool(t.id)}
              className={`group relative cursor-pointer rounded-xl border p-4 transition-all duration-200 ${
                isSelected
                  ? t.activeBg
                  : `border-slate-200/90 bg-slate-50/60 ${t.borderHover} hover:bg-white`
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl transition group-hover:scale-110">{t.icon}</span>
                <span className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold ${t.pillBadge}`}>
                  {t.tag}
                </span>
              </div>

              <h3 className="mt-2.5 text-xs sm:text-sm font-bold text-slate-900 group-hover:text-indigo-900">
                {t.name}
              </h3>
              <p className="mt-1 text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                {t.desc}
              </p>

              <div className="mt-3 flex items-center justify-between pt-2 border-t border-slate-200/60 text-[11px]">
                <span className="font-semibold text-slate-400 group-hover:text-slate-600">
                  {isSelected ? "● Active Preview" : "Try Preview"}
                </span>
                <Link
                  to={t.path}
                  onClick={(e) => e.stopPropagation()}
                  className="font-bold text-indigo-600 hover:text-indigo-800 transition"
                >
                  Open ↗
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Quick Action Drawer based on active selection */}
      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition-all">
        {/* 1. 🎥 Learning Videos Interactive Tray */}
        {selectedTool === "videos" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-rose-600 font-bold text-xs uppercase tracking-wider">
                  🎥 Featured High-Yield Video Lectures
                </span>
                <span className="text-[11px] text-slate-500">
                  (Play directly on dashboard or browse catalog)
                </span>
              </div>
              <Link
                to="/videos"
                className="text-xs font-bold text-rose-600 hover:text-rose-700"
              >
                View all curated lectures →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {sampleVideos.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3 hover:border-rose-300 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                      <img src={v.thumbnail} alt={v.title} className="h-full w-full object-cover" />
                      <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-[8px] font-bold text-white">
                        {v.duration}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-rose-700 uppercase">
                        {v.subjectName}
                      </span>
                      <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{v.title}</h4>
                      <p className="text-[10px] text-slate-400">{v.channelTitle}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setActiveVideoModal(v)}
                      className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700 transition"
                    >
                      ▶ Watch Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2. 📓 Smart Study Notes Interactive Tray */}
        {selectedTool === "notes" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-emerald-700 font-bold text-xs uppercase tracking-wider">
                  📓 Instant Note & Revision Generator
                </span>
                <span className="text-[11px] text-slate-500">
                  Pick a topic or type any subject for automated study notes & PDF export
                </span>
              </div>
              <Link to="/notes" className="text-xs font-bold text-emerald-700 hover:text-emerald-800">
                View saved notes →
              </Link>
            </div>

            <form onSubmit={handleCustomNoteSubmit} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={customNoteTopic}
                onChange={(e) => setCustomNoteTopic(e.target.value)}
                placeholder="Enter topic (e.g. Database Normalization 3NF, Process Scheduling, Vectors...)"
                className="flex-1 min-w-[240px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-2xs"
              >
                Generate Notes ⚡
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Quick Topic Starters:</span>
              {[
                "Database Normalization (1NF, 2NF, 3NF)",
                "Process Synchronization & Semaphores",
                "Linear Algebra: Eigenvalues & Vectors",
                "TCP/IP 3-Way Handshake Protocol",
              ].map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => navigate(`/notes?topic=${encodeURIComponent(topic)}`)}
                  className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition"
                >
                  {topic} ↗
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3. 📝 AI Practice Quiz Interactive Tray */}
        {selectedTool === "quiz" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-purple-700 font-bold text-xs uppercase tracking-wider">
                  📝 Adaptive Practice Quiz Starter
                </span>
                <span className="text-[11px] text-slate-500">
                  Targeted question generator with instant automated grading
                </span>
              </div>
              <Link to="/quiz" className="text-xs font-bold text-purple-700 hover:text-purple-800">
                View weak topics & history →
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Select a quick subject quiz:</span>
              {[
                { name: "Database Systems", icon: "🗄️" },
                { name: "Operating Systems", icon: "💻" },
                { name: "Discrete Mathematics", icon: "📐" },
                { name: "Computer Networks", icon: "🌐" },
                { name: "AI & Machine Learning", icon: "🤖" },
              ].map((sub) => (
                <button
                  key={sub.name}
                  type="button"
                  onClick={() => navigate(`/quiz?topic=${encodeURIComponent(sub.name)}`)}
                  className="flex items-center gap-1.5 rounded-xl border border-purple-200 bg-white px-3 py-1.5 text-xs font-semibold text-purple-900 hover:bg-purple-50 hover:border-purple-300 transition shadow-2xs"
                >
                  <span>{sub.icon}</span>
                  <span>{sub.name}</span>
                  <span className="text-purple-500 font-bold">Start →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. 💬 AI Chatbot Interactive Tray */}
        {selectedTool === "chat" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-indigo-700 font-bold text-xs uppercase tracking-wider">
                  💬 Ask Learn Weave AI Tutor
                </span>
                <span className="text-[11px] text-slate-500">
                  Instant academic answers, formula derivations, and step-by-step problem solving
                </span>
              </div>
              <Link to="/chat" className="text-xs font-bold text-indigo-600 hover:text-indigo-700">
                Open full tutor workspace →
              </Link>
            </div>

            <form onSubmit={handleCustomQuestionSubmit} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder="Ask any concept or doubt (e.g. How does 3NF differ from BCNF in DBMS?)"
                className="flex-1 min-w-[240px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition shadow-2xs flex items-center gap-1"
              >
                <span>💬</span>
                <span>Ask AI Tutor</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium">Quick Questions:</span>
              {[
                `Explain the core concepts of ${focusSubject}`,
                "How does Virtual Memory Paging work?",
                "Difference between Primary and Foreign Keys",
                "What is the Banker's Deadlock Algorithm?",
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleAskPrompt(prompt)}
                  className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100 transition"
                >
                  "{prompt.length > 36 ? prompt.slice(0, 36) + "…" : prompt}" ↗
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 5. 🚀 My Next Action Interactive Tray */}
        {selectedTool === "next-action" && (
          <div className="space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-amber-700 font-bold text-xs uppercase tracking-wider">
                  🚀 Immediate Study Priority Action
                </span>
                <span className="text-[11px] text-slate-500">
                  Data-driven recommendation to maintain syllabus balance
                </span>
              </div>
              <Link to="/next-action" className="text-xs font-bold text-amber-700 hover:text-amber-800">
                View study plan queue →
              </Link>
            </div>

            {nextAction ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      Target Course: {nextAction.subjectName}
                    </span>
                    <span className="text-xs font-semibold text-slate-700">
                      ⏱️ {nextAction.recommendedTimeMinutes} min session
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-800 font-medium">
                    <strong className="text-amber-950 font-bold">Why now: </strong>
                    {nextAction.reason}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {planAdded ? (
                    <span className="rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      ✓ Queued in Study Plan
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleAddNextActionToPlan}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 transition shadow-2xs"
                    >
                      + Add to Plan
                    </button>
                  )}
                  <Link
                    to={`/notes?topic=${encodeURIComponent(nextAction.subjectName)}`}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
                  >
                    📓 Notes
                  </Link>
                  <Link
                    to={`/videos?q=${encodeURIComponent(nextAction.subjectName)}`}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 transition"
                  >
                    🎥 Videos
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
                All course weekly goals are currently balanced! Keep up the consistent study streak.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Video Player Modal */}
      {activeVideoModal && (
        <VideoPlayerModal
          video={activeVideoModal}
          onClose={() => setActiveVideoModal(null)}
        />
      )}
    </div>
  );
}
