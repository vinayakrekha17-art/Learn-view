import React, { useState } from "react";
import { Link } from "react-router-dom";
import VideoPlayerModal from "./VideoPlayerModal";

const ALL_RESOURCES = [
  {
    id: "dbms_1",
    type: "video",
    subjectKey: "dbms",
    subjectName: "Database Systems",
    title: "Database Normalization Course — 1NF, 2NF, 3NF & BCNF",
    channelTitle: "freeCodeCamp.org",
    duration: "28 mins",
    thumbnail: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=480&auto=format&fit=crop&q=60",
    videoId: "5_P54e_dF9E",
    description: "Step-by-step masterclass on functional dependencies, candidate keys, and 3NF normalization rules."
  },
  {
    id: "dbms_notes_1",
    type: "notes",
    subjectKey: "dbms",
    subjectName: "Database Systems",
    title: "DBMS Normalization & Relational Algebra Cheat Sheet",
    topic: "Database Normalization 1NF 2NF 3NF and SQL Joins",
    summary: "Key formulas, functional dependency rules, lossless decomposition checks, and SQL join patterns."
  },
  {
    id: "os_1",
    type: "video",
    subjectKey: "os",
    subjectName: "Operating Systems",
    title: "OS Architecture, Virtual Memory & Paging",
    channelTitle: "freeCodeCamp.org",
    duration: "2 hrs",
    thumbnail: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=480&auto=format&fit=crop&q=60",
    videoId: "26QPDBe-NB8",
    description: "Deep dive into virtual memory addresses, page replacement algorithms, and multi-threading models."
  },
  {
    id: "os_notes_1",
    type: "notes",
    subjectKey: "os",
    subjectName: "Operating Systems",
    title: "Process Synchronization & Deadlocks Quick Review",
    topic: "Operating Systems Process Synchronization Semaphores and Deadlocks",
    summary: "Critical section problems, Peterson algorithm, mutex semaphores, and Banker's deadlock avoidance."
  },
  {
    id: "math_1",
    type: "video",
    subjectKey: "math",
    subjectName: "Discrete Mathematics",
    title: "Essence of Linear Algebra — Vectors & Matrices",
    channelTitle: "3Blue1Brown",
    duration: "10 mins",
    thumbnail: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=480&auto=format&fit=crop&q=60",
    videoId: "aircAruvnKk",
    description: "Intuitive geometric breakdown of linear transformations, determinants, and matrix dot products."
  },
  {
    id: "math_notes_1",
    type: "notes",
    subjectKey: "math",
    subjectName: "Discrete Mathematics",
    title: "Linear Algebra & Graph Theory Formula Reference",
    topic: "Linear Algebra Eigenvalues Vectors and Graph Theory Formulas",
    summary: "Eigenvalue determinants, Gaussian elimination steps, adjacency matrices, and Euler circuits."
  },
  {
    id: "networks_1",
    type: "video",
    subjectKey: "networks",
    subjectName: "Computer Networks",
    title: "TCP/IP 3-Way Handshake & Packet Transmission",
    channelTitle: "Computerphile",
    duration: "9 mins",
    thumbnail: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=480&auto=format&fit=crop&q=60",
    videoId: "PpsEaqJV_A3",
    description: "Visual analysis of SYN, SYN-ACK, ACK packet exchange and sliding window flow control."
  },
  {
    id: "networks_notes_1",
    type: "notes",
    subjectKey: "networks",
    subjectName: "Computer Networks",
    title: "OSI 7-Layer Protocol Stack & Subnetting Guide",
    topic: "Computer Networks OSI Model TCP IP Stack and Subnetting",
    summary: "Layer functions, CIDR calculation shortcuts, transport layer ports, and TCP vs UDP comparisons."
  },
  {
    id: "ml_1",
    type: "video",
    subjectKey: "ml",
    subjectName: "AI & Machine Learning",
    title: "Gradient Descent Step-by-Step in Machine Learning",
    channelTitle: "StatQuest with Josh Starmer",
    duration: "23 mins",
    thumbnail: "https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=480&auto=format&fit=crop&q=60",
    videoId: "sDv4f4s2SB8",
    description: "Visual explanation of cost functions, learning rates, partial derivatives, and convergence."
  },
  {
    id: "ml_notes_1",
    type: "notes",
    subjectKey: "ml",
    subjectName: "AI & Machine Learning",
    title: "Machine Learning Algorithms & Loss Functions Review",
    topic: "Machine Learning Loss Functions Gradient Descent and Model Evaluation",
    summary: "MSE vs Cross-Entropy, L1/L2 regularization, ROC-AUC, and precision-recall trade-offs."
  }
];

export default function SuggestedMaterialsCard({ subjects = [], attentionSubjects = [], nextAction = null }) {
  const [activeVideoModal, setActiveVideoModal] = useState(null);
  const [selectedFilter, setSelectedFilter] = useState("all"); // 'all' | 'video' | 'notes'

  // Determine top priority subject for personalized banner
  const prioritySubjectName = attentionSubjects[0]?.name || nextAction?.subjectName || subjects[0]?.name || "Database Systems";

  // Filter resources
  const displayedResources = ALL_RESOURCES.filter((res) => {
    if (selectedFilter === "video") return res.type === "video";
    if (selectedFilter === "notes") return res.type === "notes";
    return true;
  });

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-rose-500 to-indigo-600 text-white text-sm shadow-xs">
              📚
            </span>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                Recommended Learning Material
              </span>
              <h2 className="text-base font-bold text-slate-900">
                Suggested Related Videos & Study Notes
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedFilter("all")}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                selectedFilter === "all"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setSelectedFilter("video")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                selectedFilter === "video"
                  ? "bg-rose-600 text-white"
                  : "bg-rose-50 text-rose-700 hover:bg-rose-100"
              }`}
            >
              <span>🎥</span>
              <span>Videos</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedFilter("notes")}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition ${
                selectedFilter === "notes"
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
            >
              <span>📓</span>
              <span>Notes</span>
            </button>
          </div>
        </div>

        {/* Priority Focus Hint */}
        <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-sm">🎯</span>
            <span className="text-indigo-950 font-medium">
              Top Focus: <strong className="text-indigo-900 font-bold">{prioritySubjectName}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to={`/videos?q=${encodeURIComponent(prioritySubjectName)}`}
              className="text-xs font-bold text-rose-700 hover:text-rose-800 underline decoration-rose-300"
            >
              Find Lectures →
            </Link>
            <span className="text-indigo-200">|</span>
            <Link
              to={`/notes?topic=${encodeURIComponent(prioritySubjectName)}`}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 underline decoration-emerald-300"
            >
              Get Notes →
            </Link>
          </div>
        </div>

        {/* Resource Items Grid */}
        <div className="mt-4 space-y-3">
          {displayedResources.slice(0, 4).map((item) => {
            if (item.type === "video") {
              return (
                <div
                  key={item.id}
                  className="group flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 hover:border-rose-300 hover:bg-rose-50/20 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        className="h-full w-full object-cover group-hover:scale-105 transition"
                      />
                      <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.2 text-[9px] font-bold text-white">
                        {item.duration}
                      </span>
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-white text-[10px] shadow-sm">
                          ▶
                        </span>
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-rose-100 px-1.5 py-0.2 text-[9px] font-bold text-rose-700">
                          {item.subjectName}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {item.channelTitle}
                        </span>
                      </div>
                      <h3 className="mt-1 text-xs font-bold text-slate-900 line-clamp-1 group-hover:text-rose-700 transition">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveVideoModal({
                          id: item.videoId,
                          title: item.title,
                          channelTitle: item.channelTitle,
                          subjectName: item.subjectName,
                        })
                      }
                      className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-rose-700 transition active:scale-98"
                    >
                      <span>▶</span>
                      <span>Watch</span>
                    </button>
                    <Link
                      to={`/videos?q=${encodeURIComponent(item.subjectName)}`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                      title="View all lectures in this subject"
                    >
                      All
                    </Link>
                  </div>
                </div>
              );
            }

            // Note Item
            return (
              <div
                key={item.id}
                className="group flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 hover:border-emerald-300 hover:bg-emerald-50/20 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-2xl text-emerald-700 shadow-2xs">
                    📓
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800">
                        {item.subjectName}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        Smart Study Notes
                      </span>
                    </div>
                    <h3 className="mt-1 text-xs font-bold text-slate-900 line-clamp-1 group-hover:text-emerald-700 transition">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <Link
                    to={`/notes?topic=${encodeURIComponent(item.topic)}`}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 transition active:scale-98"
                  >
                    <span>📓</span>
                    <span>Open Notes</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Navigation Links */}
      <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400 font-medium">Explore all study assets:</span>
        <div className="flex items-center gap-3">
          <Link
            to="/videos"
            className="font-bold text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1"
          >
            <span>🎥</span>
            <span>All Learning Videos →</span>
          </Link>
          <span className="text-slate-300">|</span>
          <Link
            to="/notes"
            className="font-bold text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1"
          >
            <span>📓</span>
            <span>Generate Study Notes →</span>
          </Link>
        </div>
      </div>

      {/* Video Playback Modal */}
      {activeVideoModal && (
        <VideoPlayerModal
          video={activeVideoModal}
          onClose={() => setActiveVideoModal(null)}
        />
      )}
    </div>
  );
}
