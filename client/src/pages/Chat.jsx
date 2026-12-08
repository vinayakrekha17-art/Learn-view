import { useState, useRef, useEffect } from "react";
import api from "../api/client";
import MarkdownRenderer from "../components/MarkdownRenderer";
import { useSubscription } from "../context/SubscriptionContext";
import UpgradePromptBanner, { QuotaPill } from "../components/UpgradePromptBanner";
import {
  Sparkles,
  Send,
  Plus,
  FileText,
  Upload,
  BookOpen,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  CheckCircle2,
  Mic,
  MicOff,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquare,
  Flag,
  Copy,
  Check,
  RotateCcw,
} from "lucide-react";

export default function Chat() {
  const { usage, refreshSubscription } = useSubscription();
  const [limitError, setLimitError] = useState(null);
  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [listening, setListening] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState("");
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadMsg, setUploadMsg] = useState("");
  const [feedbackSent, setFeedbackSent] = useState({});
  const [expandedCitation, setExpandedCitation] = useState({});
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I’m your LearnView AI Tutor powered by Google Gemini. Ask me any technical, academic, or programming question in Java, DBMS, Python, OS, or Networks. You can also upload course PDF materials to get answers grounded directly in your syllabus with page citations.",
      citations: [],
      isGrounded: false,
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  const handleCopyMessage = (content, idx) => {
    navigator.clipboard.writeText(content);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleRetry = (msgIdx) => {
    for (let j = msgIdx - 1; j >= 0; j--) {
      if (messages[j]?.role === "user") {
        handleSendMessage(null, messages[j].content);
        return;
      }
    }
  };

  async function loadDocuments() {
    try {
      const { data } = await api.get("/api/v1/documents");
      setDocuments(data.documents || []);
    } catch {
      // ignore
    }
  }

  async function refreshSessions() {
    try {
      const { data } = await api.get("/api/v1/chat/sessions");
      setSessions(data.sessions || []);
      return data.sessions || [];
    } catch {
      return [];
    }
  }

  async function loadSession(sessionId) {
    try {
      let data = null;
      try {
        const res = await api.get(`/api/v1/chat/sessions/${sessionId}`);
        data = res.data;
      } catch {
        const res = await api.get(`/api/chat/sessions/${sessionId}`);
        data = res.data;
      }
      if (data?.session) {
        setActiveSessionId(data.session._id);
        setMessages(
          data.session.messages?.length
            ? data.session.messages.map((m) => ({
                role: m.role,
                content: m.content,
                citations: m.citations || [],
                isGrounded: m.isGrounded || false,
              }))
            : [
                {
                  role: "assistant",
                  content:
                    "Hi! I’m your LearnView AI Tutor. How can I help you understand your coursework today?",
                  citations: [],
                  isGrounded: false,
                },
              ]
        );
      }
    } catch {
      // ignore
    }
  }

  function startNewChat() {
    setActiveSessionId(null);
    setMessages([
      {
        role: "assistant",
        content:
          "Started a fresh conversation. Ask any academic questions or select a course material.",
        citations: [],
        isGrounded: false,
      },
    ]);
  }

  useEffect(() => {
    loadDocuments();
    refreshSessions();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!input.trim()) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get("/api/suggest", { params: { q: input.trim() } });
        setSuggestions(data.suggestions || []);
      } catch {
        // ignore
      }
    }, 250);
    return () => clearTimeout(t);
  }, [input]);

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only searchable course PDF files are supported for grounded retrieval.");
      return;
    }

    setUploadingPdf(true);
    setUploadMsg("");
    setError("");
    setLimitError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const { data } = await api.post("/api/v1/documents/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setUploadMsg(`Indexed "${file.name}" (${data.pagesIndexed} pages, ${data.chunksIndexed} chunks)`);
      await loadDocuments();
      setSelectedDocId(data.document?._id || "");
      refreshSubscription();
    } catch (err) {
      const errData = err.response?.data;
      if (err.response?.status === 402 || errData?.code === "PLAN_LIMIT_REACHED") {
        setLimitError({
          message: errData.detail || errData.error,
          recommendedUpgradePlan: errData.recommendedUpgradePlan || "pro",
        });
      }
      setError(errData?.error || err.message || "Failed to upload and index PDF");
    } finally {
      setUploadingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function toggleVoice() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    setError("");
    const rec = new SpeechRecognition();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event) => {
      const text = Array.from(event.results).map((r) => r[0]?.transcript || "").join("");
      setInput(text);
    };
    rec.start();
  }

  async function handleSendMessage(e, overrideText = null) {
    if (e) e.preventDefault();
    const text = (overrideText !== null ? overrideText : input).trim();
    if (!text || loading) return;

    const userMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === null) {
      setInput("");
    }
    setError("");
    setLimitError(null);
    setLoading(true);

    try {
      let replyContent = "";
      let citations = [];
      let isGrounded = false;
      let relatedResources = [];

      if (selectedDocId) {
        // PDF-grounded Q&A with document citations
        const { data } = await api.post("/api/v1/chat/query", {
          question: text,
          sessionId: activeSessionId,
          documentId: selectedDocId,
        });
        replyContent = data.answer;
        citations = data.citations || [];
        isGrounded = data.isGrounded || false;
        relatedResources = data.relatedResources || [];
        if (data.sessionId && data.sessionId !== activeSessionId) {
          setActiveSessionId(data.sessionId);
        }
      } else {
        // Direct Gemini AI Study Tutor
        try {
          const { data } = await api.post("/api/chat/send", {
            message: text,
            sessionId: activeSessionId,
          });
          replyContent = data.reply;
          if (data.sessionId && data.sessionId !== activeSessionId) {
            setActiveSessionId(data.sessionId);
          }
        } catch (sendErr) {
          if (sendErr?.response?.status === 402 || sendErr?.response?.data?.code === "PLAN_LIMIT_REACHED") {
            throw sendErr;
          }
          const { data } = await api.post("/api/v1/chat/query", {
            question: text,
            sessionId: activeSessionId,
            documentId: null,
          });
          replyContent = data.answer;
          if (data.sessionId && data.sessionId !== activeSessionId) {
            setActiveSessionId(data.sessionId);
          }
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: replyContent,
          citations,
          isGrounded,
          relatedResources,
        },
      ]);
      await refreshSessions();
      refreshSubscription();
    } catch (err) {
      const errData = err.response?.data;
      if (err.response?.status === 402 || errData?.code === "PLAN_LIMIT_REACHED") {
        setLimitError({
          message: errData.detail || errData.error,
          recommendedUpgradePlan: errData.recommendedUpgradePlan || "pro",
        });
      }
      setError(errData?.error || err.message || "Failed to get reply");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  async function handleReportSubmit(e) {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;

    try {
      setSubmittingReport(true);
      await api.post("/api/v1/chat/report", {
        sessionId: activeSessionId,
        answer: reportTarget.content,
        reportReason: reportReason.trim(),
      });
      setReportSuccess(true);
      setTimeout(() => {
        setReportSuccess(false);
        setReportModalOpen(false);
        setReportTarget(null);
        setReportReason("");
      }, 1500);
    } catch (err) {
      alert("Failed to log report: " + (err.response?.data?.error || err.message));
    } finally {
      setSubmittingReport(false);
    }
  }

  async function submitFeedback(msgIdx, isHelpful) {
    try {
      const msg = messages[msgIdx];
      await api.post("/api/v1/feedback", {
        interactionType: "chat",
        targetId: activeSessionId || "session",
        isHelpful,
        metadata: {
          contentSample: msg.content.slice(0, 100),
          isGrounded: msg.isGrounded,
          citationsCount: msg.citations?.length || 0,
        },
      });
      setFeedbackSent((prev) => ({ ...prev, [msgIdx]: true }));
    } catch {
      // ignore
    }
  }

  return (
    <div className="h-[calc(100vh-8.5rem)] flex flex-col md:flex-row gap-6 animate-fade-in">
      {/* LEFT: CONVERSATION & MATERIAL SIDEBAR */}
      <div className="w-full md:w-72 shrink-0 flex flex-col gap-4">
        {/* New Chat & Ingestion Button */}
        <div className="flex flex-wrap items-center gap-1.5">
          <QuotaPill label="AI Chat" quota={usage?.quotas?.aiChat} />
          <QuotaPill label="Uploads" quota={usage?.quotas?.documentUploads} />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={startNewChat}
            className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".pdf,application/pdf"
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingPdf}
            title="Upload course PDF for citation grounding"
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 hover:bg-slate-50 text-xs font-semibold shadow-2xs transition"
          >
            <Upload className="w-4 h-4" />
          </button>
        </div>

        {uploadMsg && (
          <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/50 text-[11px] text-teal-700 dark:text-teal-300">
            ✓ {uploadMsg}
          </div>
        )}

        {/* Course Materials Scope Selector */}
        {documents.length > 0 && (
          <div className="p-3 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] shadow-2xs">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
              Active Knowledge Scope
            </label>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
            >
              <option value="">All Uploaded Materials ({documents.length})</option>
              {documents.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.originalName} ({d.pageCount}p)
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Conversation History List */}
        <div className="flex-1 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-3 shadow-2xs overflow-y-auto hidden md:flex flex-col">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1 block">
            Recent Conversations
          </span>
          <div className="mt-1 space-y-1">
            {sessions.length === 0 ? (
              <p className="text-[11px] text-slate-400 p-3 text-center">
                No past sessions saved.
              </p>
            ) : (
              sessions.map((s) => (
                <button
                  key={s._id}
                  type="button"
                  onClick={() => loadSession(s._id)}
                  className={`w-full text-left p-2.5 rounded-xl text-xs font-semibold transition flex items-center gap-2 truncate ${
                    activeSessionId === s._id
                      ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  <span className="truncate">{s.title || "Study Session"}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: MAIN CHAT PANEL */}
      <div className="flex-1 flex flex-col rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] shadow-xs overflow-hidden">
        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg, i) => {
            const isUser = msg.role === "user";

            return (
              <div
                key={i}
                className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-full bg-[#243B80] dark:bg-[#6366F1] text-white flex items-center justify-center shrink-0 text-xs font-bold shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed shadow-2xs ${
                    isUser
                      ? "bg-[#243B80] dark:bg-[#6366F1] text-white"
                      : "bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                      {isUser ? "You" : "LearnView AI Tutor"}
                    </span>
                    {!isUser && msg.isGrounded && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-900/40">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Source Grounded</span>
                      </span>
                    )}
                  </div>

                  {/* Body Content */}
                  {isUser ? (
                    <div className="whitespace-pre-wrap font-medium">{msg.content}</div>
                  ) : (
                    <MarkdownRenderer content={msg.content} />
                  )}

                  {/* Source Citations with Expandable Reference Snippets */}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block">
                        📚 Verified Source Citations:
                      </span>
                      {msg.citations.map((c, ci) => {
                        const isExpanded = expandedCitation[`${i}_${ci}`];

                        return (
                          <div
                            key={ci}
                            className="p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-[11px]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCitation((prev) => ({
                                  ...prev,
                                  [`${i}_${ci}`]: !isExpanded,
                                }))
                              }
                              className="w-full flex items-center justify-between text-left font-semibold text-slate-800 dark:text-slate-200"
                            >
                              <span className="flex items-center gap-1.5">
                                <FileText className="w-3 h-3 text-indigo-500" />
                                <span>{c.documentName || "Course PDF"}</span>
                                <span className="text-slate-400">— Page {c.pageNumber}</span>
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                              )}
                            </button>

                            {isExpanded && c.snippet && (
                              <p className="mt-2 text-slate-600 dark:text-slate-300 italic border-l-2 border-indigo-400 pl-2">
                                "{c.snippet}"
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Related Learning Resources */}
                  {msg.relatedResources && msg.relatedResources.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 block">
                        📖 Related Verified Learning Resources:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                        {msg.relatedResources.map((res) => (
                          <div
                            key={res.id || res._id}
                            className="p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 text-[11px] flex items-center justify-between"
                          >
                            <div className="truncate mr-2">
                              <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">
                                {res.title}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {res.subject} • {res.topic}
                              </span>
                            </div>
                            <a
                              href={res.verifiedUrl || "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-600 dark:text-indigo-400 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Assistant Actions Bar: Copy, Retry & Feedback */}
                  {!isUser && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.content, i)}
                          title="Copy answer to clipboard"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition"
                        >
                          {copiedIndex === i ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                Copied
                              </span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span className="text-[10px]">Copy</span>
                            </>
                          )}
                        </button>

                        {i > 0 && (
                          <button
                            type="button"
                            onClick={() => handleRetry(i)}
                            title="Regenerate answer with Gemini"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span className="text-[10px]">Retry</span>
                          </button>
                        )}
                      </div>

                      {i > 0 && (
                        <div className="flex items-center gap-1">
                          {feedbackSent[i] ? (
                            <span className="text-teal-600 font-bold">✓ Feedback recorded</span>
                          ) : (
                            <>
                              <span className="mr-1">Helpful?</span>
                              <button
                                type="button"
                                onClick={() => submitFeedback(i, true)}
                                title="Helpful explanation"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => submitFeedback(i, false)}
                                title="Not helpful"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReportTarget(msg);
                                  setReportModalOpen(true);
                                }}
                                title="Report inaccurate or unsupported response"
                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500"
                              >
                                <Flag className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 p-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/40 w-fit animate-pulse shadow-2xs">
              <div className="w-7 h-7 rounded-full bg-[#243B80] dark:bg-[#6366F1] text-white flex items-center justify-center shadow-xs">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
              </div>
              <span className="font-medium">LearnView AI Tutor is reasoning with Google Gemini…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border-t border-red-200 dark:border-red-900/50 text-xs text-red-600 dark:text-red-400 space-y-2">
            {limitError && (
              <UpgradePromptBanner limitError={limitError} onDismiss={() => setLimitError(null)} />
            )}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const lastUser = [...messages].reverse().find((m) => m.role === "user");
                  if (lastUser) handleSendMessage(null, lastUser.content);
                }}
                className="px-2.5 py-1 rounded-lg bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 font-semibold text-[11px] hover:bg-red-200 dark:hover:bg-red-800 transition"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Quick Suggestion Pills */}
        {suggestions.length > 0 && (
          <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap gap-1.5">
            {suggestions.slice(0, 4).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setInput(s)}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Input Bar */}
        <form
          onSubmit={handleSendMessage}
          className="p-3 sm:p-4 border-t border-slate-200/90 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-[#1E293B]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              selectedDocId
                ? "Ask a doubt about selected material…"
                : "Ask anything about Java, DBMS, Python, or coursework…"
            }
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
          />

          <button
            type="button"
            onClick={toggleVoice}
            title={listening ? "Stop voice" : "Voice input"}
            className={`p-2.5 rounded-xl border transition ${
              listening
                ? "bg-red-500 border-red-500 text-white animate-pulse"
                : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#243B80] hover:bg-[#1A2B5E] dark:bg-[#6366F1] dark:hover:bg-[#4F46E5] text-white text-xs font-bold transition shadow-xs disabled:opacity-40"
          >
            <span>Send</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* REPORT INACCURACY MODAL */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <Flag className="w-4 h-4" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Report Inaccuracy / Unsupported Claim
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            {reportSuccess ? (
              <div className="p-4 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 text-xs text-teal-800 dark:text-teal-300 font-semibold text-center">
                ✓ Report logged successfully! Thank you for maintaining academic integrity.
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Please describe what information was incorrect or unsupported in the AI's explanation:
                </p>

                <textarea
                  rows="3"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g. In Java, interfaces can have default methods since Java 8, but the explanation claimed interfaces can never have concrete methods..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReport || !reportReason.trim()}
                    className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition shadow-xs disabled:opacity-50"
                  >
                    {submittingReport ? "Logging…" : "Submit Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
