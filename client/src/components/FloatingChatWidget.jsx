import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";

function getEducationalTutorFallback(query) {
  const q = query.toLowerCase();
  if (q.includes("normalization") || q.includes("3nf") || q.includes("bcnf")) {
    return `### 💡 Database Normalization (3NF vs BCNF)
- **3NF (Third Normal Form):** For every functional dependency $X \\to Y$, either:
  1. $X$ is a super key, OR
  2. $Y$ is a prime attribute (part of candidate key).
- **BCNF (Boyce-Codd Normal Form):** Stricter than 3NF. For every non-trivial $X \\to Y$, $X$ **must** be a super key.
- **Rule of Thumb:** Every BCNF is in 3NF, but BCNF eliminates all functional redundancy.`;
  }
  if (q.includes("acid") || q.includes("transaction")) {
    return `### 💡 ACID Properties in DBMS
1. **Atomicity:** All operations succeed or all are rolled back (All-or-Nothing).
2. **Consistency:** Database remains valid before and after transaction.
3. **Isolation:** Concurrent transactions execute without interference.
4. **Durability:** Committed updates persist permanently even through power failure.`;
  }
  if (q.includes("eigenvalue") || q.includes("matrix") || q.includes("linear algebra")) {
    return `### 💡 Eigenvalues & Eigenvectors
For matrix $A$: $A v = \\lambda v \\iff (A - \\lambda I)v = 0$.
- **Finding Eigenvalues:** Solve characteristic equation $\\det(A - \\lambda I) = 0$.
- **Finding Eigenvectors:** Find null space solutions for each $\\lambda_i$.`;
  }
  if (q.includes("process") || q.includes("thread") || q.includes("os") || q.includes("operating system")) {
    return `### 💡 Processes vs. Threads
- **Process:** Executing program instance with independent address space (code, data, heap, stack). High context switch overhead.
- **Thread:** Lightweight execution unit within a process. Shares memory space and heap; separate registers and stack. Low overhead.`;
  }
  if (q.includes("tcp") || q.includes("udp") || q.includes("network")) {
    return `### 💡 TCP vs UDP
- **TCP:** Connection-oriented, 3-way handshake, reliable (ACKs, retransmissions, ordering), flow & congestion control. Slower.
- **UDP:** Connectionless, unreliable (best-effort), lightweight (8-byte header), low latency. Best for streaming, DNS, VoIP.`;
  }
  if (q.includes("gradient") || q.includes("descent") || q.includes("ml")) {
    return `### 💡 Gradient Descent
Parameter update: $\\theta := \\theta - \\alpha \\nabla J(\\theta)$
- **Learning rate ($\\alpha$):** Too high causes oscillation/divergence; too low converges slowly.
- **Tip:** Use adaptive optimizers like Adam for robust training.`;
  }
  return `### 🤖 LearnView Academic Tutor
Here is a structured explanation for **"${query}"**:
1. **Definition & Core Law:** Formulate the fundamental principle and assumptions.
2. **Key Formulas / Architecture:** Examine boundary conditions, time/space trade-offs.
3. **Practice Next Step:** Log a 45-minute focused session in your **Study Timer** to master this concept!`;
}

export default function FloatingChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I'm your LearnView AI Tutor. Ask me any doubt on Math, DBMS, OS, Networks, or Machine Learning!",
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const bottomRef = useRef(null);

  // Auto-scroll inside chat
  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  // Expose global open helper so any card or button can trigger the floating chatbot
  useEffect(() => {
    window.openLearnViewChat = window.openLearnWeaveChat = window.openStudySenseChat = (initialPrompt = "") => {
      setIsOpen(true);
      if (initialPrompt) {
        setInput(initialPrompt);
      }
    };
    return () => {
      delete window.openLearnViewChat;
      delete window.openLearnWeaveChat;
      delete window.openStudySenseChat;
    };
  }, []);

  const handleSend = async (textToSend) => {
    const text = (textToSend || input).trim();
    if (!text || loading) return;

    const userMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const { data } = await api.post("/api/chat/send", { message: text });
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      console.warn("Widget chat error:", err.message);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `⚠️ Could not reach Gemini AI tutor: ${err.response?.data?.error || err.message || "Please check your network and try again."}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const startVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input is not supported in this browser.");
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0]?.transcript || "").join("");
      setInput(text);
    };
    rec.start();
  };

  return (
    <>
      {/* Floating Action Button */}
      <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2">
        {!isOpen && (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="group flex items-center gap-2.5 rounded-full border border-blue-500/40 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-4 py-3 text-xs font-bold text-white shadow-2xl shadow-blue-500/40 transition-all hover:scale-105 hover:shadow-blue-500/60 active:scale-95"
            title="Ask AI Doubt Solver"
          >
            <span className="text-base animate-bounce">💬</span>
            <span className="hidden sm:inline">Ask AI Doubt Solver</span>
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-emerald-300/40 animate-pulse" />
          </button>
        )}
      </div>

      {/* Floating Chat Drawer / Popup */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 flex h-[560px] w-[95vw] max-w-[420px] flex-col overflow-hidden rounded-3xl border border-indigo-500/30 bg-slate-950/95 shadow-2xl shadow-indigo-950/80 backdrop-blur-2xl transition-all">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-blue-950/60 via-slate-900 to-indigo-950/60 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white shadow-md">
                💬
              </span>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  LearnView AI Tutor
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <div className="text-[10px] text-slate-400">Ask any academic concept or doubt</div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Link
                to="/chat"
                onClick={() => setIsOpen(false)}
                title="Open in Full Screen Chat"
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white text-xs px-2 font-semibold"
              >
                Full Screen ↗
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                title="Minimize Chatbot"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Quick Prompts Bar */}
          <div className="border-b border-white/5 bg-slate-900/50 px-3 py-1.5">
            <div className="flex items-center gap-1.5 overflow-x-auto text-[10px] no-scrollbar">
              <span className="text-slate-500 uppercase font-bold text-[9px]">Try:</span>
              {[
                "3NF vs BCNF",
                "ACID Properties",
                "Eigenvalues",
                "Process vs Thread",
                "TCP 3-way handshake",
                "Gradient Descent",
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSend(`Explain ${chip}`)}
                  className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-slate-300 hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-white whitespace-nowrap"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Message Thread */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs leading-relaxed">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-3 ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white rounded-br-none shadow-md shadow-indigo-600/30"
                      : "border border-white/10 bg-slate-900 text-slate-200 rounded-bl-none shadow-md"
                  }`}
                >
                  <div className="text-[9px] uppercase font-bold tracking-wider mb-1 text-slate-400">
                    {m.role === "user" ? "You" : "AI Tutor"}
                  </div>
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-white/10 bg-slate-900 p-3 text-indigo-300 flex items-center gap-2">
                  <span className="animate-spin text-sm">⏳</span>
                  <span>Synthesizing explanation...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-white/10 bg-slate-900/90 p-2.5 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask an academic doubt..."
              className="flex-1 rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={startVoice}
              className={`rounded-xl border p-2 text-xs transition ${
                listening
                  ? "border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse"
                  : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
              }`}
              title="Voice input"
            >
              🎤
            </button>
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-indigo-500 disabled:opacity-40"
            >
              Ask
            </button>
          </form>
        </div>
      )}
    </>
  );
}
