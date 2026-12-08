import { useEffect, useState, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api/client";
import { useSubscription } from "../context/SubscriptionContext";
import UpgradePromptBanner, { QuotaPill } from "../components/UpgradePromptBanner";
import {
  Award,
  Clock,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sparkles,
  HelpCircle,
  ThumbsUp,
  AlertOctagon,
  RotateCcw,
  BookOpen,
  Search,
  FileText,
  Check,
} from "lucide-react";

const FEATURED_SUBJECTS = [
  {
    name: "Java",
    topics: ["Inheritance", "Polymorphism", "Exception Handling", "Collections Framework"],
  },
  {
    name: "DBMS",
    topics: ["Normalization", "SQL vs MongoDB", "ACID Properties", "Transactions & Locks"],
  },
  {
    name: "Python",
    topics: ["Functions", "OOP & Classes", "Decorators & Generators", "List Comprehensions"],
  },
  {
    name: "Operating Systems",
    topics: ["Deadlocks", "Process vs Thread", "CPU Scheduling", "Virtual Memory"],
  },
  {
    name: "Computer Networks",
    topics: ["TCP/IP", "OSI Model", "Routing & IP Addressing", "DNS & HTTP/HTTPS"],
  },
];

export default function Quiz() {
  const [searchParams] = useSearchParams();
  const { usage, refreshSubscription } = useSubscription();
  const [limitError, setLimitError] = useState(null);
  const initialTopic = searchParams.get("topic") || "";
  const initialSubject = searchParams.get("subject") || "";

  const [selectedSubject, setSelectedSubject] = useState(initialSubject);
  const [topic, setTopic] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState("auto");
  const [count, setCount] = useState(5);
  const [quizMode, setQuizMode] = useState("practice"); // "practice" | "exam"
  const [adaptiveNote, setAdaptiveNote] = useState("");

  // Search-based quiz state
  const [searchQuery, setSearchQuery] = useState(
    initialTopic && initialSubject
      ? `${initialSubject} – ${initialTopic}`
      : initialTopic || initialSubject || ""
  );
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [materialStatus, setMaterialStatus] = useState(null);
  const suggestionsTimerRef = useRef(null);

  // Active quiz state
  const [questions, setQuestions] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [token, setToken] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [timerSec, setTimerSec] = useState(0);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedbackSent, setFeedbackSent] = useState({});

  async function loadAttempts() {
    try {
      const { data } = await api.get("/api/v1/quiz-attempts");
      setAttempts(data.attempts || []);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadAttempts();
  }, []);

  useEffect(() => {
    if (!questions || submitted) return;
    setTimerSec(0);
    const t = setInterval(() => {
      setTimerSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [questions, submitted]);

  // Fetch search suggestions
  const fetchSuggestions = (val) => {
    if (suggestionsTimerRef.current) clearTimeout(suggestionsTimerRef.current);
    const q = val.trim();
    if (!q) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    suggestionsTimerRef.current = setTimeout(async () => {
      try {
        const { data } = await api.get("/api/v1/quizzes/search-suggestions", {
          params: { q },
        });
        setSuggestions(data.suggestions || []);
        setShowSuggestions(true);
      } catch {
        setSuggestions([]);
      }
    }, 250);
  };

  const selectSuggestion = (sug) => {
    setShowSuggestions(false);
    setSearchQuery(sug.label);
    handleSearchGenerate(null, sug.label);
  };

  async function handleSearchGenerate(e, queryOverride = null) {
    if (e) e.preventDefault();
    const effectiveQuery = (queryOverride !== null ? queryOverride : searchQuery).trim();
    const queryToUse = effectiveQuery || topic.trim();
    if (!queryToUse) {
      setError("Please enter a subject, topic, concept, or document to generate a quiz (e.g. Machine Learning, DBMS – Normalization, Java Inheritance).");
      return;
    }

    // Clear all previous quiz state before generating a fresh topic-specific quiz
    setError("");
    setLimitError(null);
    setLoading(true);
    setQuestions(null);
    setToken(null);
    setSubmitted(false);
    setResult(null);
    setAnswers({});
    setCurrentIndex(0);
    setFeedbackSent({});
    setAdaptiveNote("");
    setMaterialStatus(null);
    setShowSuggestions(false);
    setSelectedSubject("");
    setTopic(queryToUse);

    try {
      const { data } = await api.get("/api/v1/quizzes", {
        params: {
          search: queryToUse,
          difficulty: difficulty === "auto" ? undefined : difficulty,
          count,
        },
      });

      if (data.questions && data.questions.length > 0) {
        setQuestions(data.questions);
        setToken(data._token || null);
        setSelectedSubject(data.subject || "");
        setTopic(data.topic || queryToUse);
        setMaterialStatus(data.materialStatus || null);
        setAdaptiveNote(data.adaptiveReason || "");
        refreshSubscription();
      } else {
        throw new Error(`No quiz questions could be generated for "${queryToUse}".`);
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 402 || err?.response?.data?.code === "PLAN_LIMIT_REACHED") {
        const errData = err.response.data;
        setLimitError({
          message: errData.detail || errData.error,
          recommendedUpgradePlan: errData.recommendedUpgradePlan || "pro",
        });
        setError(errData.error || err.message);
        setQuestions(null);
        setToken(null);
        setLoading(false);
        return;
      }
      if (!status || status === 404) {
        try {
          const { data } = await api.post("/api/quiz/generate", {
            query: queryToUse,
            topic: queryToUse,
            difficulty: difficulty === "auto" ? undefined : difficulty,
            count,
          });
          if (data.questions && data.questions.length > 0) {
            setQuestions(data.questions);
            setToken(data._token || null);
            setSelectedSubject(data.subject || "");
            setTopic(data.topic || queryToUse);
            setMaterialStatus(data.materialStatus || null);
            setAdaptiveNote(data.adaptiveReason || "");
            refreshSubscription();
            return;
          }
          throw new Error(`Failed to generate quiz questions for "${queryToUse}".`);
        } catch (fallbackErr) {
          setError(
            fallbackErr.response?.data?.error ||
              fallbackErr.message ||
              `Failed to generate quiz for "${queryToUse}".`
          );
          setQuestions(null);
          setToken(null);
          return;
        }
      }
      setError(err.response?.data?.error || err.message || `Failed to load quiz for "${queryToUse}".`);
      setQuestions(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }

  async function generateQuiz(e) {
    if (e) e.preventDefault();
    return handleSearchGenerate(e, searchQuery || topic.trim());
  }

  function getQuestionKey(q, idx) {
    return q?.id || q?._id || `q_${idx}`;
  }

  function selectOption(q, optIdx) {
    if (submitted) return;
    const qKey = getQuestionKey(q, currentIndex);
    const isMulti = q?.questionType === "multi" || q?.type === "multi_select";

    if (isMulti) {
      setAnswers((prev) => {
        const currentList = Array.isArray(prev[qKey]) ? [...prev[qKey]] : [];
        const found = currentList.indexOf(optIdx);
        if (found >= 0) {
          currentList.splice(found, 1);
        } else {
          currentList.push(optIdx);
        }
        return {
          ...prev,
          [qKey]: currentList,
          [currentIndex]: currentList,
        };
      });
    } else {
      setAnswers((prev) => ({
        ...prev,
        [qKey]: optIdx,
        [currentIndex]: optIdx,
      }));
    }
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  async function submitQuiz() {
    if (!questions || submitted || submitting) return;
    setSubmitting(true);
    setError("");

    try {
      const formattedAnswers = questions.map((q, i) => {
        const qKey = getQuestionKey(q, i);
        const selected = answers[qKey] !== undefined ? answers[qKey] : answers[i];
        const isArr = Array.isArray(selected);

        let selectedText = null;
        if (selected !== null && selected !== undefined) {
          if (isArr) {
            selectedText = selected.map((idx) => q.options[idx]).filter(Boolean);
          } else if (typeof selected === "number" && q.options && q.options[selected] !== undefined) {
            selectedText = q.options[selected];
          } else {
            selectedText = String(selected);
          }
        }

        return {
          id: q.id || `q_${i}`,
          questionId: q.id || `q_${i}`,
          question: q.question,
          options: q.options,
          questionType:
            q.questionType ||
            q.type ||
            (q.options?.length === 2 && q.options.some((o) => String(o).toLowerCase() === "true")
              ? "true_false"
              : "single"),
          selectedIndex: selected ?? null,
          selectedAnswer: selectedText,
        };
      });

      const payload = {
        subject: selectedSubject || "General",
        topic: topic.trim(),
        difficulty,
        quizMode,
        durationSec: timerSec,
        answers: formattedAnswers,
        _token: token,
      };

      let submitData = null;
      try {
        const res = await api.post("/api/v1/quizzes/submit", payload);
        submitData = res.data;
      } catch (postErr) {
        // Fallback to legacy endpoint if v1 route fails
        const res = await api.post("/api/quiz/submit", payload);
        submitData = res.data;
      }

      setResult(submitData);
      setSubmitted(true);
      await loadAttempts();
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Failed to submit quiz attempt");
    } finally {
      setSubmitting(false);
    }
  }

  async function sendFeedback(qIndex, isHelpful, reportedIncorrect = false) {
    try {
      const q = questions[qIndex];
      await api.post("/api/v1/feedback", {
        interactionType: "quiz",
        targetId: q?.id || `q_${qIndex}`,
        isHelpful,
        reportedIncorrect,
        comment: reportedIncorrect ? "Reported incorrect answer/question" : "Helpful question feedback",
        metadata: {
          topic,
          subject: selectedSubject,
          questionText: q?.question,
        },
      });
      setFeedbackSent((prev) => ({ ...prev, [qIndex]: true }));
    } catch {
      // ignore
    }
  }

  const currentQuestion = questions ? questions[currentIndex] : null;
  const answeredCount = Object.keys(answers).length;
  const totalCount = questions ? questions.length : 0;
  const progressPct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;
  const quizHeadingLabel =
    selectedSubject &&
    topic &&
    selectedSubject.toLowerCase() !== topic.toLowerCase() &&
    selectedSubject.toLowerCase() !== "general"
      ? `${selectedSubject} · ${topic}`
      : topic || selectedSubject || "Practice Quiz";

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Award className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Concept Assessment & Verification
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            AI Practice Quiz
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Search any subject or topic to practice with AI-generated questions, diagnostic explanations, and automatic weak-topic flagging.
          </p>
        </div>
        <QuotaPill label="AI Quizzes" quota={usage?.quotas?.aiQuiz} />
      </div>

      <UpgradePromptBanner limitError={limitError} onDismiss={() => setLimitError(null)} />

      {error && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/30 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* SEARCH-BASED QUIZ CONFIGURATION */}
      {!questions && (
        <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-900/50 bg-gradient-to-r from-indigo-50/70 via-white to-purple-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="p-1.5 rounded-lg bg-indigo-600 text-white shadow-xs">
                <Search className="w-4 h-4" />
              </span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-indigo-950 dark:text-indigo-200">
                Search & Generate AI Quiz
              </h2>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Search by subject name, topic name, specific concept, keywords, or uploaded study materials. The AI will synthesize questions tailored to your search and selected filters.
            </p>
          </div>

          <form onSubmit={(e) => handleSearchGenerate(e)} className="space-y-5">
            {/* SEARCH INPUT */}
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Search topic or concept (e.g. DBMS – Normalization, Java – Inheritance, Python – Functions, TCP/IP)..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  fetchSuggestions(e.target.value);
                }}
                onFocus={() => {
                  if (suggestions.length > 0) setShowSuggestions(true);
                }}
                className="w-full pl-10 pr-9 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 shadow-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSuggestions([]);
                    setShowSuggestions(false);
                  }}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
                >
                  ✕
                </button>
              )}

              {/* Suggestions Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-20 left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden py-1 max-h-60 overflow-y-auto">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    Suggested Concepts & Materials
                  </div>
                  {suggestions.map((sug, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => selectSuggestion(sug)}
                      className="w-full px-3.5 py-2 text-left text-xs flex items-center justify-between hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition group"
                    >
                      <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                        {sug.type === "document" ? (
                          <FileText className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        )}
                        <span className="font-medium">{sug.label}</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 capitalize px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                        {sug.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Example Search Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                Quick examples:
              </span>
              {[
                "Machine Learning",
                "Neural Networks",
                "DBMS – Normalization",
                "Java – Inheritance",
                "Python – Functions",
                "Operating Systems – Deadlocks",
                "Computer Networks – TCP/IP",
              ].map((pill) => (
                <button
                  key={pill}
                  type="button"
                  onClick={() => {
                    setSearchQuery(pill);
                    handleSearchGenerate(null, pill);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-800/80 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:text-indigo-600 transition"
                >
                  {pill}
                </button>
              ))}
            </div>

            {/* FILTERS SECTION */}
            <div className="pt-4 border-t border-indigo-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Difficulty Level
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="auto">Auto (Adaptive past-performance)</option>
                  <option value="easy">Easy (Fundamentals)</option>
                  <option value="medium">Medium (Standard)</option>
                  <option value="hard">Hard (Advanced)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Number of Questions
                </label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value={3}>3 Questions (Quick Check)</option>
                  <option value={5}>5 Questions (Standard Practice)</option>
                  <option value={10}>10 Questions (Comprehensive)</option>
                  <option value={15}>15 Questions (Mastery Exam)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Quiz Mode
                </label>
                <select
                  value={quizMode}
                  onChange={(e) => setQuizMode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="practice">Practice Mode (Learning & Review)</option>
                  <option value="exam">Exam Mode (Timed Assessment)</option>
                </select>
              </div>

              <div className="sm:col-span-3 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-xs disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{loading ? "Synthesizing Quiz Questions…" : "Generate Quiz from Search"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ACTIVE QUIZ QUESTION INTERFACE */}
      {questions && !submitted && (
        <div className="space-y-6">
          {materialStatus && (
            <div
              className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-xs ${
                materialStatus.hasUploadedMaterial
                  ? "border-teal-200 bg-teal-50/90 dark:border-teal-900/60 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200"
                  : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900 text-slate-700 dark:text-slate-300"
              }`}
            >
              <div className="flex items-center gap-2.5">
                {materialStatus.hasUploadedMaterial ? (
                  <FileText className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                ) : (
                  <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                )}
                <span>
                  <strong>{materialStatus.hasUploadedMaterial ? "Course Material Grounded:" : "Core Academic Curriculum:"}</strong>{" "}
                  {materialStatus.message || (materialStatus.hasUploadedMaterial ? `Synthesized from ${materialStatus.sourceName}` : `Generated with Google Gemini for ${topic}`)}
                </span>
              </div>
              {materialStatus.hasUploadedMaterial && (
                <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300 font-bold text-[10px] shrink-0">
                  {materialStatus.chunksCount} PDF Reference{materialStatus.chunksCount > 1 ? "s" : ""}
                </span>
              )}
            </div>
          )}

          {adaptiveNote && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/80 dark:border-indigo-900/60 dark:bg-indigo-950/40 p-3.5 flex items-center gap-2.5 text-xs text-indigo-800 dark:text-indigo-300">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span><strong>Adaptive Intelligence:</strong> {adaptiveNote}</span>
            </div>
          )}

          {/* Quiz Top Status Bar */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4.5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs">
              <span className="font-bold text-slate-900 dark:text-white">
                {quizHeadingLabel}
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-slate-500 dark:text-slate-400">
                Question {currentIndex + 1} of {questions.length}
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                <Clock className="w-3.5 h-3.5" />
                <span>{formatTime(timerSec)}</span>
              </span>

              <button
                type="button"
                onClick={submitQuiz}
                disabled={submitting}
                className="px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition disabled:opacity-50"
              >
                {submitting ? "Grading…" : "Submit Quiz"}
              </button>
            </div>
          </div>

          {/* Progress Indicator */}
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Question Card */}
          {currentQuestion && (
            <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
                  <span className="text-indigo-600 dark:text-indigo-400 mr-2">
                    {currentIndex + 1}.
                  </span>
                  {currentQuestion.question}
                </h2>
              </div>

              {/* MCQ Options */}
              <div className="space-y-2.5">
                {currentQuestion.options.map((option, optIdx) => {
                  const qKey = getQuestionKey(currentQuestion, currentIndex);
                  const studentAns = answers[qKey] !== undefined ? answers[qKey] : answers[currentIndex];
                  const isMulti = currentQuestion.questionType === "multi" || currentQuestion.type === "multi_select";
                  const isSelected = isMulti
                    ? Array.isArray(studentAns) && studentAns.includes(optIdx)
                    : studentAns === optIdx;

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => selectOption(currentQuestion, optIdx)}
                      className={`w-full p-4 rounded-2xl border text-left text-xs sm:text-sm font-medium transition flex items-center justify-between gap-3 ${
                        isSelected
                          ? "border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 ring-1 ring-indigo-600"
                          : "border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-6 h-6 rounded-full border text-xs font-bold flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "bg-indigo-600 border-indigo-600 text-white"
                              : "border-slate-300 dark:border-slate-700 text-slate-500"
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{option}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Navigation Controls */}
              <div className="flex items-center justify-between pt-6 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  disabled={currentIndex === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                {/* Question dots */}
                <div className="flex items-center gap-1.5">
                  {questions.map((q, i) => {
                    const qKey = getQuestionKey(q, i);
                    const ans = answers[qKey] !== undefined ? answers[qKey] : answers[i];
                    const isAnswered =
                      ans !== null && ans !== undefined && (!Array.isArray(ans) || ans.length > 0);

                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setCurrentIndex(i)}
                        className={`w-7 h-7 rounded-lg text-xs font-bold transition flex items-center justify-center ${
                          currentIndex === i
                            ? "bg-indigo-600 text-white"
                            : isAnswered
                            ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800"
                            : "border border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-slate-50"
                        }`}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>

                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold transition hover:opacity-90"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={submitQuiz}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition shadow-xs disabled:opacity-50"
                  >
                    <span>{submitting ? "Grading..." : "Submit"}</span>
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* POST-SUBMISSION RESULTS VIEW */}
      {submitted && result && (
        <div className="space-y-6 animate-fade-in">
          {/* Score Summary Card */}
          <div
            className={`rounded-3xl border p-6 sm:p-8 shadow-xs ${
              result.score?.accuracy >= 80
                ? "border-teal-200 bg-teal-50/40 dark:border-teal-900/50 dark:bg-teal-950/20"
                : result.score?.accuracy >= 60
                ? "border-amber-200 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20"
                : "border-red-200 bg-red-50/40 dark:border-red-900/50 dark:bg-red-950/20"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Assessment Report · {quizHeadingLabel}
                </span>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white">
                    {result.score?.accuracy?.toFixed(1)}%
                  </span>
                  <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                    ({result.score?.correct} of {result.score?.total} correct)
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Formula: Accuracy = (Correct Answers / Total Questions) × 100
                </p>
              </div>

              {result.weakTopicStatus?.isWeak ? (
                <div className="p-4 rounded-2xl border border-red-200 dark:border-red-900/50 bg-white dark:bg-slate-900 text-left">
                  <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-xs font-bold uppercase tracking-wider">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Weak Topic Detected</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Score is below 60% mastery threshold. Recommended for revision.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl border border-teal-200 dark:border-teal-900/50 bg-white dark:bg-slate-900 text-left">
                  <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400 text-xs font-bold uppercase tracking-wider">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Concept Mastered</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Demonstrated solid proficiency in {topic}.
                  </p>
                </div>
              )}
            </div>

            {/* Before-and-After Comparison */}
            {result.comparison?.isFollowUp && (
              <div className="mt-6 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-xs">
                <span className="font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider block text-[11px]">
                  📊 Before-and-After Follow-Up Comparison
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-6 text-slate-600 dark:text-slate-300">
                  <div>
                    Baseline Score:{" "}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {result.comparison.previousAccuracy?.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    Follow-Up Score:{" "}
                    <span className="font-bold text-slate-900 dark:text-white">
                      {result.comparison.currentAccuracy?.toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    Performance Delta:{" "}
                    <span
                      className={`font-bold ${
                        result.comparison.delta >= 0 ? "text-teal-600" : "text-red-600"
                      }`}
                    >
                      {result.comparison.delta >= 0 ? "+" : ""}
                      {result.comparison.delta?.toFixed(1)}%
                    </span>
                  </div>
                  {result.comparison.improved && (
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 font-bold text-[10px]">
                      ✓ Documented Improvement
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setQuestions(null);
                  setToken(null);
                  setSubmitted(false);
                  setResult(null);
                  setAnswers({});
                  setCurrentIndex(0);
                  setFeedbackSent({});
                  setAdaptiveNote("");
                  setMaterialStatus(null);
                  setError("");
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Test Another Topic</span>
              </button>

              <button
                type="button"
                onClick={() => generateQuiz()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-xs"
              >
                <span>Take Follow-up Quiz</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Question Breakdown with Explanations */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              Question-by-Question Breakdown
            </h3>

            {questions.map((q, qIdx) => {
              const breakdown = result.breakdown?.[qIdx] || result.details?.[qIdx];
              const isCorrect = Boolean(breakdown?.isCorrect);
              const qKey = getQuestionKey(q, qIdx);
              const studentAns = answers[qKey] !== undefined ? answers[qKey] : answers[qIdx];
              const isUnanswered =
                breakdown?.isUnanswered ||
                studentAns === null ||
                studentAns === undefined ||
                (Array.isArray(studentAns) && studentAns.length === 0);

              return (
                <div
                  key={qIdx}
                  className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-2xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-bold text-slate-900 dark:text-white leading-relaxed">
                      {qIdx + 1}. {q.question}
                    </p>
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold uppercase shrink-0 bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-900/50">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Correct</span>
                      </span>
                    ) : isUnanswered ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold uppercase shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Unanswered</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold uppercase shrink-0 bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Incorrect</span>
                      </span>
                    )}
                  </div>

                  {/* Options */}
                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const isPicked = Array.isArray(studentAns)
                        ? studentAns.includes(oIdx)
                        : studentAns === oIdx;

                      const correctIndices = Array.isArray(breakdown?.correctIndices)
                        ? breakdown.correctIndices
                        : breakdown?.correctIndex != null
                        ? [breakdown.correctIndex]
                        : [];
                      const isCorrectChoice = correctIndices.includes(oIdx);

                      let cls = "p-3 rounded-xl border text-xs flex items-center justify-between ";
                      if (isCorrectChoice) {
                        cls += "bg-teal-50/70 dark:bg-teal-950/40 border-teal-500 text-teal-900 dark:text-teal-100 font-bold ring-1 ring-teal-500/30";
                      } else if (isPicked && !isCorrectChoice) {
                        cls += "bg-red-50/70 dark:bg-red-950/40 border-red-400 text-red-900 dark:text-red-100 font-medium";
                      } else {
                        cls += "border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/30 text-slate-500 dark:text-slate-400";
                      }

                      return (
                        <div key={oIdx} className={cls}>
                          <span>
                            {String.fromCharCode(65 + oIdx)}. {opt}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isCorrectChoice && <span className="text-[10px] uppercase font-bold text-teal-700 dark:text-teal-300">✓ Correct Answer</span>}
                            {isPicked && !isCorrectChoice && <span className="text-[10px] uppercase font-bold text-red-600">✗ Your Selection</span>}
                            {isPicked && isCorrectChoice && <span className="text-[10px] uppercase font-bold text-teal-600 dark:text-teal-300">(Your Selection)</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Conceptual Explanation */}
                  {breakdown?.explanation && (
                    <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-bold text-indigo-700 dark:text-indigo-300 block mb-1">
                        💡 Conceptual Explanation:
                      </span>
                      <p className="leading-relaxed">{breakdown.explanation}</p>

                      {/* Feedback Action */}
                      <div className="mt-3 pt-2.5 border-t border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Was this explanation helpful?</span>
                        {feedbackSent[qIdx] ? (
                          <span className="text-teal-600 font-bold">✓ Feedback recorded</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => sendFeedback(qIdx, true)}
                              className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-white"
                            >
                              👍 Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => sendFeedback(qIdx, false, true)}
                              className="px-2 py-0.5 rounded border border-red-200 dark:border-red-900/50 text-red-600 hover:bg-red-50"
                            >
                              ⚠️ Report Issue
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Historical Attempts Table */}
      {attempts.length > 0 && !questions && (
        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            Recent Assessment History ({attempts.length})
          </h2>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Subject & Topic</th>
                  <th className="py-2.5 px-3">Score</th>
                  <th className="py-2.5 px-3">Accuracy</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                {attempts.slice(0, 6).map((a) => {
                  const acc = a.accuracy ?? (a.total > 0 ? (a.correct / a.total) * 100 : 0);
                  const isWeak = a.weakTopicDetected || acc < 60;

                  return (
                    <tr key={a._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 text-slate-400">
                        {new Date(a.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                        {a.subject &&
                        a.subject.toLowerCase() !== (a.topic || "").toLowerCase() &&
                        a.subject.toLowerCase() !== "general"
                          ? `${a.subject} · `
                          : ""}
                        {a.topic}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {a.correct} / {a.total}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold">
                        <span
                          className={
                            acc >= 80 ? "text-teal-600" : acc >= 60 ? "text-amber-600" : "text-red-600"
                          }
                        >
                          {acc.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {isWeak ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-red-50 text-red-600 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50">
                            Revision Needed
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-teal-50 text-teal-600 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/50">
                            Mastered
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
