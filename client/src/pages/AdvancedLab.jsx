import { useState, useEffect } from "react";
import api from "../api/client";

export default function AdvancedLab() {
  const [activeTab, setActiveTab] = useState("solver");

  // 1. Solver state
  const [problem, setProblem] = useState("");
  const [subject, setSubject] = useState("Mathematics & Calculus");
  const [level, setLevel] = useState("University / Advanced");
  const [solutionData, setSolutionData] = useState(null);
  const [solving, setSolving] = useState(false);
  const [solveErr, setSolveErr] = useState("");

  // 2. Research state
  const [researchQuery, setResearchQuery] = useState("Neural Networks");
  const [researchData, setResearchData] = useState(null);
  const [researching, setResearching] = useState(false);
  const [researchErr, setResearchErr] = useState("");

  // 3. Flashcards state
  const [flashcards, setFlashcards] = useState([]);
  const [fcTopic, setFcTopic] = useState("");
  const [fcNotes, setFcNotes] = useState("");
  const [generatingFc, setGeneratingFc] = useState(false);
  const [flippedCardId, setFlippedCardId] = useState(null);

  // 4. Roadmap state
  const [examName, setExamName] = useState("University Semester Finals");
  const [targetWeeks, setTargetWeeks] = useState(4);
  const [dailyHours, setDailyHours] = useState(3);
  const [roadmapData, setRoadmapData] = useState(null);
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);

  // 5. AI Engine Status & Key Modal
  const [aiStatus, setAiStatus] = useState(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [keyMsg, setKeyMsg] = useState("");

  const loadAiStatus = async () => {
    try {
      const res = await api.get("/api/advanced/ai-status");
      setAiStatus(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const loadFlashcards = async () => {
    try {
      const res = await api.get("/api/advanced/flashcards");
      setFlashcards(res.data?.flashcards || []);
    } catch (e) {
      console.error(e);
    }
  };

  // Load initial data
  useEffect(() => {
    loadFlashcards();
    loadAiStatus();
  }, []);

  const handleSaveKey = async (e) => {
    e.preventDefault();
    setSavingKey(true);
    setKeyMsg("");
    try {
      await api.post("/api/advanced/ai-config", {
        geminiApiKey: geminiKeyInput,
        provider: "gemini",
      });
      setKeyMsg("✅ Key saved and active!");
      await loadAiStatus();
      setTimeout(() => {
        setShowKeyModal(false);
        setKeyMsg("");
      }, 1200);
    } catch (err) {
      setKeyMsg("❌ " + (err.response?.data?.error || "Failed to save key"));
    } finally {
      setSavingKey(false);
    }
  };

  const handleSolve = async (e) => {
    e.preventDefault();
    if (!problem.trim()) return;
    setSolving(true);
    setSolveErr("");
    try {
      const res = await api.post("/api/advanced/solve", { problem, subject, level });
      setSolutionData(res.data);
    } catch (err) {
      setSolveErr(err.response?.data?.error || "Failed to solve problem");
    } finally {
      setSolving(false);
    }
  };

  const handleResearch = async (e) => {
    e.preventDefault();
    if (!researchQuery.trim()) return;
    setResearching(true);
    setResearchErr("");
    try {
      const res = await api.get(`/api/advanced/research?q=${encodeURIComponent(researchQuery)}`);
      setResearchData(res.data);
    } catch (err) {
      setResearchErr(err.response?.data?.error || "Research query failed");
    } finally {
      setResearching(false);
    }
  };

  const handleGenerateFlashcards = async (e) => {
    e.preventDefault();
    if (!fcTopic.trim()) return;
    setGeneratingFc(true);
    try {
      const res = await api.post("/api/advanced/flashcards/generate", {
        topic: fcTopic,
        notes: fcNotes,
        count: 5,
      });
      setFlashcards((prev) => [...(res.data?.flashcards || []), ...prev]);
      setFcTopic("");
      setFcNotes("");
    } catch (err) {
      alert(err.response?.data?.error || "Failed to generate flashcards");
    } finally {
      setGeneratingFc(false);
    }
  };

  const handleReviewFlashcard = async (id, rating) => {
    try {
      const res = await api.post(`/api/advanced/flashcards/${id}/review`, { rating });
      setFlashcards((prev) => prev.map((c) => (c._id === id || c.id === id ? res.data.flashcard : c)));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteFlashcard = async (id) => {
    try {
      await api.delete(`/api/advanced/flashcards/${id}`);
      setFlashcards((prev) => prev.filter((c) => c._id !== id && c.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerateRoadmap = async (e) => {
    e.preventDefault();
    if (!examName.trim()) return;
    setGeneratingRoadmap(true);
    try {
      const res = await api.post("/api/advanced/roadmap", { examName, targetWeeks, dailyHours });
      setRoadmapData(res.data);
    } catch (err) {
      alert(err.response?.data?.error || "Failed to generate roadmap");
    } finally {
      setGeneratingRoadmap(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl flex items-center gap-2">
            <span>🔬</span> Advanced Study Lab
          </h1>
          <p className="text-sm text-slate-400">
            Higher-order STEM problem solving, live arXiv research papers, active recall flashcards, and exam roadmaps.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-900/90 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab("solver")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "solver"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            📐 Problem Solver
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("research")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "research"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            📚 arXiv & Wikipedia
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("flashcards")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "flashcards"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            🗂️ Flashcards ({flashcards.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("roadmap")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === "roadmap"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            🗺️ Exam Roadmap
          </button>
        </div>
      </div>

      {/* AI ENGINE REASONING STATUS BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/20 bg-indigo-950/20 p-3.5 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/30 text-lg text-indigo-400">
            {aiStatus?.hasGeminiKey || aiStatus?.hasOpenAIKey ? "🧠" : "⚡"}
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
              Active Computation & Reasoning Engine
            </div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>{aiStatus?.activeEngine || "Local Symbolic & Analytical STEM Engine (MathJS)"}</span>
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                aiStatus?.hasGeminiKey || aiStatus?.hasOpenAIKey
                  ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30"
                  : "bg-indigo-500/10 text-indigo-300 border border-indigo-500/30"
              }`}>
                {aiStatus?.hasGeminiKey || aiStatus?.hasOpenAIKey ? "Cloud AI Active" : "Local Symbolic Active"}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyModal(true)}
          className="rounded-xl border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
        >
          ⚙️ {aiStatus?.hasGeminiKey ? "Change Gemini Key" : "Enter Gemini API Key"}
        </button>
      </div>

      {/* API KEY CONFIGURATION MODAL */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span>🔑</span> Google Gemini API Key
              </h3>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              To connect live cloud AI reasoning (Google Gemini 1.5 Pro) for custom generation, paste your free Gemini API key below.
              If no key is entered, the app automatically uses the built-in <strong>Local MathJS Symbolic Solver</strong>.
            </p>

            <form onSubmit={handleSaveKey} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Gemini API Key (<a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="text-indigo-400 underline">get free key here</a>)
                </label>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {keyMsg && (
                <div className="text-xs font-medium p-2 rounded-lg bg-indigo-500/10 text-indigo-300">
                  {keyMsg}
                </div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowKeyModal(false)}
                  className="rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/15"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingKey}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {savingKey ? "Saving..." : "Save & Activate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 1: STEM PROBLEM SOLVER */}
      {activeTab === "solver" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <form onSubmit={handleSolve} className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-4">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <span>📐</span> University Problem Input
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Subject</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option>Mathematics & Calculus</option>
                    <option>Physics & Mechanics</option>
                    <option>Computer Science & Algorithms</option>
                    <option>Electrical Engineering</option>
                    <option>Chemistry & Thermodynamics</option>
                    <option>Statistics & Probability</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Academic Level</label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  >
                    <option>University / Advanced</option>
                    <option>Competitive (JEE / GATE / GRE)</option>
                    <option>Graduate / Research</option>
                    <option>High School Honors</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Problem Description / Equation / Code
                </label>
                <textarea
                  rows={5}
                  value={problem}
                  onChange={(e) => setProblem(e.target.value)}
                  placeholder="e.g. Derive the Euler-Lagrange equation for a simple harmonic oscillator, or find the eigenvalues of matrix A = [[2, 1], [1, 2]]..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none font-mono"
                  required
                />
              </div>

              {solveErr && <div className="rounded-lg bg-rose-500/10 p-2 text-xs text-rose-300">{solveErr}</div>}

              <button
                type="submit"
                disabled={solving}
                className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 py-2.5 text-xs font-bold text-white shadow-md transition hover:opacity-90 disabled:opacity-50"
              >
                {solving ? "Deriving Step-by-Step..." : "🚀 Solve Step-by-Step with Socratic Proof"}
              </button>
            </form>

            <div className="rounded-2xl border border-white/5 bg-slate-900/30 p-4 text-xs text-slate-400 space-y-2">
              <div className="font-semibold text-slate-300">💡 Quick Examples:</div>
              <button
                type="button"
                onClick={() => {
                  setSubject("Mathematics & Calculus");
                  setProblem("Find the general solution to y'' - 4y' + 4y = e^(2x) using variation of parameters.");
                }}
                className="block text-left text-indigo-400 hover:underline"
              >
                • ODE: Variation of parameters for y'' - 4y' + 4y = e^(2x)
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubject("Computer Science & Algorithms");
                  setProblem("Derive the time complexity of QuickSort in average and worst case using recurrence relations.");
                }}
                className="block text-left text-indigo-400 hover:underline"
              >
                • Algorithms: QuickSort average vs worst case recurrence
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 min-h-[420px]">
              {solutionData ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="rounded-md bg-indigo-500/20 px-2.5 py-1 text-xs font-semibold text-indigo-300">
                      {solutionData.subject} • {solutionData.level}
                    </span>
                    <span className="text-xs text-slate-500">
                      Solved at {new Date(solutionData.timestamp).toLocaleTimeString()}
                    </span>
                  </div>

                  <div className="prose prose-invert max-w-none text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-sans text-slate-200">
                    {solutionData.solution}
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[350px] flex-col items-center justify-center text-center text-slate-500">
                  <span className="text-4xl mb-2">📐</span>
                  <p className="text-sm font-medium text-slate-400">Step-by-Step Derivation Output</p>
                  <p className="text-xs max-w-xs text-slate-600 mt-1">
                    Enter any complex problem to receive Socratic guiding hints, governing laws, and rigorous proofs.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACADEMIC RESEARCH (WIKIPEDIA + ARXIV) */}
      {activeTab === "research" && (
        <div className="space-y-6">
          <form onSubmit={handleResearch} className="flex gap-2 max-w-2xl">
            <input
              type="text"
              value={researchQuery}
              onChange={(e) => setResearchQuery(e.target.value)}
              placeholder="Search scientific topic or preprint (e.g. Quantum Computing, Transformer models, Special Relativity)..."
              className="flex-1 rounded-xl border border-white/10 bg-slate-900/80 px-4 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={researching}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {researching ? "Searching..." : "🔍 Search arXiv & Wikipedia"}
            </button>
          </form>

          {researchErr && <div className="rounded-lg bg-rose-500/10 p-3 text-xs text-rose-300">{researchErr}</div>}

          {researchData && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Wikipedia Encyclopedia Summary */}
              {researchData.wikipedia && (
                <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                      Encyclopedia
                    </span>
                    <h3 className="text-base font-bold text-white">{researchData.wikipedia.title}</h3>
                  </div>

                  {researchData.wikipedia.thumbnail && (
                    <img
                      src={researchData.wikipedia.thumbnail}
                      alt={researchData.wikipedia.title}
                      className="h-40 w-full rounded-xl object-cover border border-white/10"
                    />
                  )}

                  <p className="text-xs text-slate-300 leading-relaxed">{researchData.wikipedia.extract}</p>

                  <a
                    href={researchData.wikipedia.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-semibold text-indigo-400 hover:underline"
                  >
                    Read full article on Wikipedia ↗
                  </a>
                </div>
              )}

              {/* arXiv Research Papers */}
              <div className={researchData.wikipedia ? "lg:col-span-7" : "lg:col-span-12"}>
                <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>📄</span> arXiv Scientific Papers ({researchData.papers?.length || 0})
                    </h3>
                    <span className="text-[10px] text-slate-500 font-mono">Open Access Repository</span>
                  </div>

                  <div className="space-y-3">
                    {researchData.papers?.map((paper, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-white/5 bg-slate-950/60 p-4 space-y-2 hover:border-indigo-500/30 transition"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h4 className="text-xs sm:text-sm font-bold text-indigo-300 leading-snug">
                            {paper.title}
                          </h4>
                          {paper.published && (
                            <span className="text-[10px] text-slate-500">{paper.published}</span>
                          )}
                        </div>

                        {paper.authors?.length > 0 && (
                          <div className="text-[11px] text-slate-400">
                            By: {paper.authors.join(", ")}
                          </div>
                        )}

                        <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                          {paper.summary}
                        </p>

                        <div className="flex items-center gap-3 pt-1">
                          {paper.url && (
                            <a
                              href={paper.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-indigo-400 hover:underline"
                            >
                              Abstract ↗
                            </a>
                          )}
                          {paper.pdfUrl && (
                            <a
                              href={paper.pdfUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded bg-indigo-500/10 px-2 py-0.5 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/20"
                            >
                              Download PDF 📥
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SPACED REPETITION FLASHCARDS */}
      {activeTab === "flashcards" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Card Generator */}
          <div className="lg:col-span-4 space-y-4">
            <form onSubmit={handleGenerateFlashcards} className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>⚡</span> AI Flashcard Deck Generator
              </h2>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Topic / Subject</label>
                <input
                  type="text"
                  value={fcTopic}
                  onChange={(e) => setFcTopic(e.target.value)}
                  placeholder="e.g. Organic Chemistry Reactions, Linear Algebra"
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Optional Notes or Syllabus Context
                </label>
                <textarea
                  rows={4}
                  value={fcNotes}
                  onChange={(e) => setFcNotes(e.target.value)}
                  placeholder="Paste specific definitions or theorems you want tested..."
                  className="w-full rounded-xl border border-white/10 bg-slate-950 p-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={generatingFc}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {generatingFc ? "Generating Deck..." : "✨ Generate Active-Recall Deck"}
              </button>
            </form>
          </div>

          {/* Cards Grid */}
          <div className="lg:col-span-8">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Your Flashcards ({flashcards.length})</h3>
                <span className="text-xs text-slate-400">Click any card to flip and test yourself</span>
              </div>

              {flashcards.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-slate-900/30 p-8 text-center text-slate-500">
                  <span className="text-3xl mb-2 block">🗂️</span>
                  No flashcards yet. Generate a deck on the left to start your active recall session!
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {flashcards.map((card) => {
                    const isFlipped = flippedCardId === (card._id || card.id);
                    return (
                      <div
                        key={card._id || card.id}
                        onClick={() => setFlippedCardId(isFlipped ? null : (card._id || card.id))}
                        className={`cursor-pointer rounded-2xl border p-5 transition flex flex-col justify-between min-h-[200px] ${
                          isFlipped
                            ? "border-indigo-500/60 bg-gradient-to-br from-indigo-950/60 to-purple-950/40 shadow-lg shadow-indigo-500/10"
                            : "border-white/10 bg-slate-900/70 hover:border-white/20"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                            <span className="rounded bg-white/5 px-2 py-0.5 font-semibold text-indigo-300">
                              {card.topic || "General"}
                            </span>
                            <span className="text-slate-500">
                              {isFlipped ? "Answer" : "Question"} • Reviews: {card.reviews || 0}
                            </span>
                          </div>

                          <div className="text-xs sm:text-sm font-medium text-slate-100 leading-relaxed mt-2">
                            {isFlipped ? card.back : card.front}
                          </div>

                          {!isFlipped && card.hint && (
                            <div className="mt-3 text-[11px] text-slate-400 italic">
                              💡 Hint: {card.hint}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleReviewFlashcard(card._id || card.id, "easy")}
                              className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/20"
                            >
                              Easy
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewFlashcard(card._id || card.id, "hard")}
                              className="rounded bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-400 hover:bg-rose-500/20"
                            >
                              Hard
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteFlashcard(card._id || card.id)}
                            className="text-[10px] text-slate-500 hover:text-rose-400"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ADAPTIVE EXAM ROADMAP */}
      {activeTab === "roadmap" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-4">
            <form onSubmit={handleGenerateRoadmap} className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>🗺️</span> Exam & Curriculum Planner
              </h2>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Target Exam or Course</label>
                <input
                  type="text"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="e.g. GRE, GATE, JEE Advanced, USMLE, Algorithms Final"
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Weeks Left</label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={targetWeeks}
                    onChange={(e) => setTargetWeeks(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Hours / Day</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={dailyHours}
                    onChange={(e) => setDailyHours(Number(e.target.value))}
                    className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={generatingRoadmap}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-indigo-500 disabled:opacity-50"
              >
                {generatingRoadmap ? "Designing Curriculum..." : "🎯 Generate Master Roadmap"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-8">
            <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 min-h-[350px]">
              {roadmapData ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <h3 className="text-base font-bold text-white">{roadmapData.examName}</h3>
                    <span className="text-xs text-indigo-400 font-semibold">
                      {roadmapData.targetWeeks} Weeks • {roadmapData.dailyHours}h / day
                    </span>
                  </div>

                  <div className="prose prose-invert max-w-none text-xs sm:text-sm leading-relaxed whitespace-pre-wrap text-slate-200">
                    {roadmapData.roadmap}
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-slate-500">
                  <span className="text-4xl mb-2">🗺️</span>
                  <p className="text-sm font-medium text-slate-400">Custom Exam Timetable & Milestones</p>
                  <p className="text-xs max-w-xs text-slate-600 mt-1">
                    Select your upcoming exam to generate a 4-phase preparation curriculum.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
