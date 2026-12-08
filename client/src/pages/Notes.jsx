import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "../api/client";
import { useTheme } from "../context/ThemeContext";
import { useSubscription } from "../context/SubscriptionContext";
import UpgradePromptBanner, { QuotaPill } from "../components/UpgradePromptBanner";
import { generateAcademicPdf } from "../lib/pdfGenerator";
import { ragNoteToMarkdown } from "../lib/ragNotesMarkdown";
import {
  RagDiagramFigure,
  RagExamPointsSection,
  RagImageFigure,
  RagPracticeQuestionsSection,
  RagQuickRevisionSection,
  RagRichText,
} from "../components/RagNotesBlocks";
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Database,
  Download,
  Edit3,
  FileCode2,
  FileText,
  Layers,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

const SUBJECT_SUGGESTIONS = [
  "C Programming",
  "Python Programming",
  "Data Structures and Algorithms",
  "Database Management Systems (DBMS)",
  "Operating Systems",
  "Computer Networks",
  "Artificial Intelligence & Machine Learning",
  "Engineering Mathematics",
  "Digital Electronics",
  "Software Engineering",
];

const UNIT_SUGGESTIONS = [
  "Unit 1",
  "Unit 2",
  "Unit 3",
  "Unit 4",
  "Unit 5",
  "Module 1",
  "Module 2",
  "Module 3",
];

const SAMPLE_TOPICS = [
  {
    label: "Operators in C (in docs/)",
    subject: "C Programming",
    unit: "Module 2",
    topic: "Operators, Type Conversion and Type Casting in C",
  },
  {
    label: "Binary Search",
    subject: "Data Structures and Algorithms",
    unit: "Unit 2",
    topic: "Binary Search",
  },
  {
    label: "SQL Joins",
    subject: "Database Management Systems (DBMS)",
    unit: "Unit 3",
    topic: "SQL Joins and Subqueries",
  },
  {
    label: "Eigenvalues & Eigenvectors",
    subject: "Engineering Mathematics",
    unit: "Unit 1",
    topic: "Eigenvalues and Eigenvectors",
  },
  {
    label: "JK Flip-Flop",
    subject: "Digital Electronics",
    unit: "Unit 2",
    topic: "JK Flip-Flop and Sequential Circuits",
  },
];

function groupBlocksIntoSections(blocks = []) {
  const sections = [];
  let current = { id: "section-intro", headingIndex: null, title: null, items: [] };

  blocks.forEach((block, index) => {
    if (block.type === "heading" && (block.level || 2) === 2) {
      if (current.items.length > 0 || current.headingIndex !== null) {
        sections.push(current);
      }
      current = {
        id: `sec-${index}`,
        headingIndex: index,
        title: block.text || `Section ${sections.length + 1}`,
        items: [],
      };
    } else {
      current.items.push({ block, index });
    }
  });

  if (current.items.length > 0 || current.headingIndex !== null) {
    sections.push(current);
  }
  return sections;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function Notes() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const { usage, refreshSubscription } = useSubscription();
  const [limitError, setLimitError] = useState(null);

  // System status & KB
  const [health, setHealth] = useState(null);
  const [healthState, setHealthState] = useState("checking"); // "checking" | "ready" | "warn" | "offline"
  const [docs, setDocs] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Generation controls
  const [subject, setSubject] = useState("");
  const [unit, setUnit] = useState("");
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("Beginner");
  const [depth, setDepth] = useState("comprehensive");
  const [textModel, setTextModel] = useState("");
  const [includeDiagrams, setIncludeDiagrams] = useState(true);
  const [includeImages, setIncludeImages] = useState(true);
  const [strictRag, setStrictRag] = useState(false);

  // Generation progress & error
  const [generating, setGenerating] = useState(false);
  const [progressMsg, setProgressMsg] = useState("");
  const [error, setError] = useState("");

  // Active note & Saved notes
  const [currentNote, setCurrentNote] = useState(null);
  const [savedNotes, setSavedNotes] = useState([]);
  const [allExpanded, setAllExpanded] = useState(true);
  const [showAnswers, setShowAnswers] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [regenSectionIdx, setRegenSectionIdx] = useState(null);

  // Inline Edit Mode
  const [editMode, setEditMode] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editOverview, setEditOverview] = useState("");
  const [editKeyPoints, setEditKeyPoints] = useState("");
  const [editConclusion, setEditConclusion] = useState("");
  const [editBlocks, setEditBlocks] = useState([]);
  const [savingEdits, setSavingEdits] = useState(false);

  const documentRef = useRef(null);

  const loadHealth = useCallback(async () => {
    try {
      const { data } = await api.get("/api/rag-studio/health");
      setHealth(data);
      setDocs(data.documents || []);
      setHealthState(data.geminiConfigured ? "ready" : "warn");
    } catch {
      setHealth(null);
      setHealthState("offline");
    }
  }, []);

  const loadSavedNotes = useCallback(async () => {
    try {
      const { data } = await api.get("/api/rag-studio/notes");
      setSavedNotes(data.data || []);
    } catch {
      setSavedNotes([]);
    }
  }, []);

  useEffect(() => {
    loadHealth();
    loadSavedNotes();
  }, [loadHealth, loadSavedNotes]);

  const applyNoteState = useCallback(
    (note) => {
      setCurrentNote(note);
      setEditMode(false);
      setAllExpanded(true);
      if (note?.subject) setSubject(note.subject);
      if (note?.unit !== undefined) setUnit(note.unit || "");
      if (note?.topic) setTopic(note.topic);
      if (note?.level) setLevel(note.level);
      loadSavedNotes();
    },
    [loadSavedNotes]
  );

  const openSavedNote = async (noteId) => {
    setError("");
    try {
      const { data } = await api.get(`/api/rag-studio/notes/${encodeURIComponent(noteId)}`);
      if (!data.success) throw new Error(data.detail || "Failed to load note.");
      applyNoteState(data.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to load note.");
    }
  };

  const deleteSavedNote = async (noteId) => {
    setError("");
    try {
      await api.delete(`/api/rag-studio/notes/${encodeURIComponent(noteId)}`);
      if (currentNote?.id === noteId) {
        setCurrentNote(null);
        setEditMode(false);
      }
      await loadSavedNotes();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to delete note.");
    }
  };

  const handleGenerate = async (overrideLevel = null) => {
    const cleanTopic = topic.trim();
    const targetLevel = overrideLevel || level;
    if (cleanTopic.length < 2) {
      setError("Please enter a valid topic (at least 2 characters).");
      return;
    }
    if (overrideLevel) setLevel(overrideLevel);

    setError("");
    setLimitError(null);
    setEditMode(false);
    setGenerating(true);
    setProgressMsg("Connecting to RAG & Gemini pipeline...");

    try {
      const token = localStorage.getItem("sa_token");
      const response = await fetch(`${API_BASE}/api/rag-studio/notes/generate-stream`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          topic: cleanTopic,
          subject: subject.trim() || "General",
          unit: unit.trim(),
          level: targetLevel,
          depth,
          textModel: textModel || null,
          strictRag,
          includeDiagrams,
          includeImages,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => ({}));
        if (response.status === 402 || errData.code === "PLAN_LIMIT_REACHED") {
          setLimitError({
            message: errData.detail || errData.error,
            recommendedUpgradePlan: errData.recommendedUpgradePlan || "pro",
          });
        }
        throw new Error(errData.detail || errData.error || "Failed to generate notes.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";

        for (const frame of frames) {
          const lines = frame.split("\n");
          let eventName = "message";
          let dataStr = "";
          for (const line of lines) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            if (line.startsWith("data:")) dataStr += line.slice(5).trim();
          }
          if (!dataStr) continue;
          const parsed = JSON.parse(dataStr);

          if (eventName === "progress") {
            setProgressMsg(parsed.message || "Working...");
          } else if (eventName === "complete") {
            applyNoteState(parsed.data);
            refreshSubscription();
          } else if (eventName === "error") {
            throw new Error(parsed.message || "Generation failed.");
          }
        }
      }
    } catch (err) {
      setError(err.message || "Failed to generate notes.");
    } finally {
      setGenerating(false);
      setProgressMsg("");
    }
  };

  const handleDocUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setLimitError(null);
    setUploadingDoc(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const { data } = await api.post("/api/rag-studio/docs/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (!data.success) throw new Error(data.detail || "Upload failed");
      await loadHealth();
      refreshSubscription();
    } catch (err) {
      const errData = err.response?.data;
      if (err.response?.status === 402 || errData?.code === "PLAN_LIMIT_REACHED") {
        setLimitError({
          message: errData.detail || errData.error,
          recommendedUpgradePlan: errData.recommendedUpgradePlan || "pro",
        });
      }
      setError(errData?.detail || errData?.error || err.message || "Document upload failed.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDocDelete = async (docName) => {
    setError("");
    try {
      await api.delete(`/api/rag-studio/docs/${encodeURIComponent(docName)}`);
      await loadHealth();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to remove document.");
    }
  };

  const enterEditMode = () => {
    if (!currentNote) return;
    setEditTitle(currentNote.title || "");
    setEditOverview(currentNote.overview || "");
    setEditKeyPoints((currentNote.keyPoints || []).join("\n"));
    setEditConclusion(currentNote.conclusion || "");
    setEditBlocks(structuredClone(currentNote.blocks || []));
    setEditMode(true);
  };

  const handleSaveEdits = async () => {
    if (!currentNote) return;
    setSavingEdits(true);
    setError("");
    try {
      const { data } = await api.put(`/api/rag-studio/notes/${encodeURIComponent(currentNote.id)}`, {
        title: editTitle,
        overview: editOverview,
        keyPoints: editKeyPoints
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        conclusion: editConclusion,
        blocks: editBlocks,
      });
      if (!data.success) throw new Error(data.detail || "Could not save edits.");
      applyNoteState(data.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Could not save edits.");
    } finally {
      setSavingEdits(false);
    }
  };

  const handleRegenerateSection = async (sectionIndex) => {
    if (!currentNote) return;
    const instruction = window.prompt(
      "Optional instruction for regenerating this section (leave blank for general improvement):",
      ""
    );
    if (instruction === null) return;
    setError("");
    setRegenSectionIdx(sectionIndex);
    try {
      const { data } = await api.post(
        `/api/rag-studio/notes/${encodeURIComponent(currentNote.id)}/regenerate-section`,
        { sectionIndex, instruction }
      );
      if (!data.success) throw new Error(data.detail || "Section regeneration failed.");
      applyNoteState(data.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Section regeneration failed.");
    } finally {
      setRegenSectionIdx(null);
    }
  };

  const handleRegenerateDiagram = async (blockIndex) => {
    if (!currentNote) return;
    setError("");
    try {
      const { data } = await api.post(
        `/api/rag-studio/notes/${encodeURIComponent(currentNote.id)}/regenerate-diagram`,
        { blockIndex }
      );
      if (!data.success) throw new Error(data.detail || "Diagram regeneration failed.");
      applyNoteState(data.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Diagram regeneration failed.");
    }
  };

  const handleSaveCustomMermaid = async (blockIndex, customMermaid) => {
    if (!currentNote) return;
    setError("");
    const updatedBlocks = structuredClone(currentNote.blocks || []);
    if (!updatedBlocks[blockIndex]) return;
    updatedBlocks[blockIndex].mermaid = customMermaid;
    try {
      const { data } = await api.put(`/api/rag-studio/notes/${encodeURIComponent(currentNote.id)}`, {
        blocks: updatedBlocks,
      });
      if (!data.success) throw new Error(data.detail || "Failed to update diagram.");
      applyNoteState(data.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to update diagram.");
    }
  };

  const handleRegenerateImage = async (blockIndex) => {
    if (!currentNote) return;
    setError("");
    try {
      const { data } = await api.post(
        `/api/rag-studio/notes/${encodeURIComponent(currentNote.id)}/regenerate-image`,
        { blockIndex }
      );
      if (!data.success) throw new Error(data.detail || "Illustration regeneration failed.");
      applyNoteState(data.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Illustration regeneration failed.");
    }
  };

  const handleCopyMarkdown = () => {
    if (!currentNote) return;
    navigator.clipboard.writeText(ragNoteToMarkdown(currentNote));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExportHtml = async () => {
    if (!currentNote || !documentRef.current) return;
    const clone = documentRef.current.cloneNode(true);
    clone.querySelectorAll(".print\\:hidden").forEach((el) => el.remove());
    clone.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${currentNote.title || "LearnView Study Notes"}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 900px; margin: 32px auto; padding: 0 20px; color: #111827; line-height: 1.65; }
  h1, h2, h3 { color: #0f172a; }
  figure { margin: 20px 0; padding: 14px; border: 1px solid #cbd5e1; border-radius: 10px; background: #f8fafc; break-inside: avoid; }
  img, svg { max-width: 100%; height: auto; }
  pre { background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 8px; overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; margin: 16px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; }
</style>
</head>
<body>${clone.innerHTML}</body>
</html>`;
    const filename = `${(currentNote.title || "learnview-rag-notes").replace(/[^a-z0-9]+/gi, "_")}.html`;
    downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), filename);
  };

  const handleDownloadPdf = async () => {
    if (!currentNote) return;
    setPdfExporting(true);
    try {
      const mdContent = ragNoteToMarkdown(currentNote, { includeAnswers: true });
      await generateAcademicPdf({
        title: currentNote.title || currentNote.topic || "LearnView Study Notes",
        subject: currentNote.subject || "General",
        author: `LearnView RAG Notes (${currentNote.level || "Intermediate"})`,
        date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
        content: mdContent,
        docType: "RAG Academic Notes",
        filename: (currentNote.title || "learnview-notes").replace(/[^a-z0-9-_ ]/gi, "").trim() || "learnview-notes",
      });
    } finally {
      setPdfExporting(false);
    }
  };

  const sections = useMemo(() => groupBlocksIntoSections(currentNote?.blocks || []), [currentNote]);
  let figCounter = 0;

  const renderBlock = (block, index) => {
    switch (block.type) {
      case "heading":
        return block.level === 3 ? (
          <h3 key={index} className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mt-3 mb-1">
            <RagRichText text={block.text} />
          </h3>
        ) : (
          <h2 key={index} className="text-base sm:text-lg font-bold text-indigo-900 dark:text-indigo-300 mt-4 mb-1.5">
            <RagRichText text={block.text} />
          </h2>
        );
      case "paragraph":
        return (
          <p key={index} className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed my-2">
            <RagRichText text={block.text} />
          </p>
        );
      case "bullets":
        return (
          <ul key={index} className="list-disc pl-5 space-y-1 my-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 marker:text-indigo-500">
            {(block.items || []).map((it, i) => (
              <li key={i}>
                <RagRichText text={it} />
              </li>
            ))}
          </ul>
        );
      case "numbered":
        return (
          <ol key={index} className="list-decimal pl-5 space-y-1 my-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 marker:text-indigo-500">
            {(block.items || []).map((it, i) => (
              <li key={i}>
                <RagRichText text={it} />
              </li>
            ))}
          </ol>
        );
      case "definition":
        return (
          <div
            key={index}
            className="my-3 rounded-2xl border-l-4 border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 space-y-1.5 text-xs sm:text-sm"
          >
            <h4 className="font-bold text-indigo-950 dark:text-indigo-200">
              Definition: {block.title || "Key Concept"}
            </h4>
            {block.formalDefinition && (
              <p className="text-slate-800 dark:text-slate-200">
                <strong>Technical Definition:</strong> <RagRichText text={block.formalDefinition} />
              </p>
            )}
            {block.text && (
              <p className="text-slate-700 dark:text-slate-300">
                <strong>In Simple Words:</strong> <RagRichText text={block.text} />
              </p>
            )}
            {Array.isArray(block.items) && block.items.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {block.items.map((kw, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      case "callout": {
        const isWarn = block.variant === "warning";
        const isExam = block.variant === "exam";
        const tone = isWarn
          ? "border-amber-500 bg-amber-50/80 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100"
          : isExam
            ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100"
            : "border-sky-500 bg-sky-50/70 dark:bg-sky-950/30 text-sky-950 dark:text-sky-100";
        return (
          <div key={index} className={`my-3 rounded-2xl border-l-4 p-4 space-y-1.5 text-xs sm:text-sm ${tone}`}>
            <h4 className="font-bold">{block.title || "Important Note"}</h4>
            {block.text && (
              <p className="leading-relaxed">
                <RagRichText text={block.text} />
              </p>
            )}
            {Array.isArray(block.items) && block.items.length > 0 && (
              <ul className="list-disc pl-5 space-y-1">
                {block.items.map((it, i) => (
                  <li key={i}>
                    <RagRichText text={it} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      }
      case "code":
        return (
          <div
            key={index}
            className="my-3.5 rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-900 text-slate-100 shadow-sm"
          >
            <div className="flex items-center justify-between px-3.5 py-1.5 bg-slate-800 border-b border-slate-700 text-[11px] font-mono">
              <span className="font-semibold text-slate-200">{block.title || block.language || "code"}</span>
              <span className="uppercase text-indigo-300">{block.language || "code"}</span>
            </div>
            <pre className="p-4 overflow-x-auto text-xs font-mono leading-relaxed">
              <code>{block.text || ""}</code>
            </pre>
            {block.expectedOutput && (
              <div className="px-4 py-2.5 bg-slate-950/90 border-t border-slate-800 text-xs font-mono text-emerald-300 whitespace-pre-wrap">
                <strong className="text-slate-300">Expected Output:</strong>
                {"\n"}
                {block.expectedOutput}
              </div>
            )}
            {block.caption && (
              <div className="px-4 py-2 bg-slate-800/60 border-t border-slate-800 text-[11px] italic text-slate-300">
                <RagRichText text={block.caption} />
              </div>
            )}
          </div>
        );
      case "table":
        return (
          <div key={index} className="my-4 overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-b border-slate-300 dark:border-slate-700">
                <tr>
                  {(block.headers || []).map((h, i) => (
                    <th key={i} className="px-3.5 py-2 font-bold">
                      <RagRichText text={h} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900/60">
                {(block.rows || []).map((row, rIdx) => (
                  <tr key={rIdx} className="even:bg-slate-50/60 dark:even:bg-slate-800/30">
                    {(row || []).map((cell, cIdx) => (
                      <td key={cIdx} className="px-3.5 py-2 text-slate-800 dark:text-slate-200">
                        <RagRichText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case "diagram": {
        figCounter += 1;
        return (
          <RagDiagramFigure
            key={index}
            block={block}
            index={index}
            figNum={figCounter}
            darkTheme={isDark}
            onRegenerate={handleRegenerateDiagram}
            onSaveCustomMermaid={handleSaveCustomMermaid}
          />
        );
      }
      case "image": {
        figCounter += 1;
        return (
          <RagImageFigure
            key={index}
            block={block}
            index={index}
            figNum={figCounter}
            apiBase={API_BASE}
            onRegenerate={handleRegenerateImage}
          />
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5 pb-12 animate-fade-in">
      {/* Header Banner inside LearnView Layout */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4 print:hidden">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/25">
            <Sparkles className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              AI Notes
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                RAG + Gemini Studio
              </span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              In-depth context-grounded study notes, Mermaid diagrams, illustrations, exam points, and practice quizzes.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QuotaPill label="AI Notes" quota={usage?.quotas?.aiNotes} />
          <QuotaPill label="Uploads" quota={usage?.quotas?.documentUploads} />
        </div>
      </div>

      <UpgradePromptBanner limitError={limitError} onDismiss={() => setLimitError(null)} />

      {/* Main 2-column RAG Studio Workspace inside LearnView */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-5 items-start">
        {/* LEFT CONTROL PANEL */}
        <aside className="space-y-4 print:hidden">
          {/* System Status */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 shadow-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">System Status</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  healthState === "ready"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : healthState === "checking"
                      ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                }`}
              >
                {healthState === "ready"
                  ? "Ready"
                  : healthState === "warn"
                    ? "Missing API Key"
                    : healthState === "offline"
                      ? "Offline"
                      : "Checking..."}
              </span>
            </div>
            {health && (
              <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                <div>
                  RAG: <strong className="text-slate-900 dark:text-slate-200">{health.ragBackend}</strong> (
                  {health.indexedChunks} chunks)
                </div>
                <div>
                  Text: <code className="text-indigo-600 dark:text-indigo-400">{health.textModel}</code>
                </div>
                <div>
                  Image: <code className="text-indigo-600 dark:text-indigo-400">{health.imageModel}</code>
                </div>
              </div>
            )}
          </section>

          {/* Generate Study Notes Form */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 shadow-xs space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
              Generate Study Notes
            </h2>

            <div className="space-y-2.5">
              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Subject
                </span>
                <input
                  type="text"
                  list="rag-subject-options"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Select or type subject (e.g., DSA, DBMS, C Programming)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
                <datalist id="rag-subject-options">
                  {SUBJECT_SUGGESTIONS.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Unit / Module (Optional)
                </span>
                <input
                  type="text"
                  list="rag-unit-options"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g., Unit 1, Module 2, Chapter 3"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
                <datalist id="rag-unit-options">
                  {UNIT_SUGGESTIONS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </label>

              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Topic / Subtopic
                </span>
                <textarea
                  rows={2}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Enter exact topic (e.g., Binary Search, SQL Joins, Eigenvalues)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Learning Level
                  </span>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </label>

                <label className="block">
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Notes Depth
                  </span>
                  <select
                    value={depth}
                    onChange={(e) => setDepth(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="comprehensive">Comprehensive</option>
                    <option value="standard">Standard</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Text Model
                </span>
                <select
                  value={textModel}
                  onChange={(e) => setTextModel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Auto (Default + Fallbacks)</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast)</option>
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
                  <option value="gemini-4-neon">gemini-4-neon</option>
                  <option value="gemini-4-carbon">gemini-4-carbon</option>
                </select>
              </label>

              <div className="space-y-1.5 pt-1 text-xs text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeDiagrams}
                    onChange={(e) => setIncludeDiagrams(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Relevant Mermaid Diagrams</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeImages}
                    onChange={(e) => setIncludeImages(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Conceptual Illustrations</span>
                </label>
                <label
                  className="flex items-center gap-2 cursor-pointer"
                  title="Only use facts from docs/ files and report gaps explicitly"
                >
                  <input
                    type="checkbox"
                    checked={strictRag}
                    onChange={(e) => setStrictRag(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>Strict RAG Mode (docs/ only)</span>
                </label>
              </div>

              <button
                type="button"
                disabled={generating}
                onClick={() => handleGenerate()}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-500 disabled:opacity-50 transition"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Generating Complete Notes...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    Generate Complete Notes
                  </>
                )}
              </button>

              {generating && progressMsg && (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/70 dark:bg-indigo-950/30 p-2.5 text-[11px] text-indigo-800 dark:text-indigo-200 flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>{progressMsg}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-2.5 text-[11px] text-red-700 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </section>

          {/* Knowledge Base (docs/) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-indigo-500" />
                Knowledge Base (docs/)
              </span>
              <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
                <Upload className="w-3 h-3" />
                <span>{uploadingDoc ? "Uploading..." : "+ Upload"}</span>
                <input
                  type="file"
                  accept=".md,.txt,.docx,.pdf"
                  disabled={uploadingDoc}
                  onChange={handleDocUpload}
                  className="hidden"
                />
              </label>
            </div>
            <ul className="space-y-1.5 text-[11px]">
              {docs.length === 0 ? (
                <li className="text-slate-400">No documents indexed yet.</li>
              ) : (
                docs.map((doc) => (
                  <li
                    key={doc.name}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-2.5 py-1.5"
                  >
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200" title={doc.displayName || doc.name}>
                      {doc.displayName || doc.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-slate-400">{doc.chunks} chunks</span>
                      {doc.ownedByUser && (
                        <button
                          type="button"
                          onClick={() => handleDocDelete(doc.name)}
                          className="text-slate-400 hover:text-red-500"
                          title="Delete uploaded file"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </li>
                ))
              )}
            </ul>
          </section>

          {/* Saved Notes */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                Saved Notes
              </span>
              <button
                type="button"
                onClick={loadSavedNotes}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white"
                title="Refresh list"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <ul className="space-y-1.5 max-h-64 overflow-y-auto text-[11px]">
              {savedNotes.length === 0 ? (
                <li className="text-slate-400">No saved notes yet.</li>
              ) : (
                savedNotes.map((item) => {
                  const isActive = currentNote?.id === item.id;
                  return (
                    <li
                      key={item.id}
                      onClick={() => openSavedNote(item.id)}
                      className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 cursor-pointer transition ${
                        isActive
                          ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40"
                          : "border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-slate-300"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                          {item.title}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {item.level} · {item.diagramCount} diagrams · {item.imageCount} images
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSavedNote(item.id);
                        }}
                        className="text-slate-400 hover:text-red-500 shrink-0"
                        title="Delete note"
                      >
                        ✕
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        </aside>

        {/* RIGHT WORKSPACE */}
        <main className="space-y-4 min-w-0">
          {/* Toolbar */}
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] px-4 py-3 shadow-xs print:hidden">
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {currentNote
                ? `${currentNote.subject || "General"}${currentNote.unit ? ` · ${currentNote.unit}` : ""} · ${currentNote.level} · ID: ${currentNote.id}`
                : "No document loaded"}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!currentNote || editMode}
                onClick={() => setAllExpanded((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${allExpanded ? "rotate-180" : ""}`} />
                {allExpanded ? "Collapse All" : "Expand All"}
              </button>
              <button
                type="button"
                disabled={!currentNote}
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied!" : "Copy Notes"}
              </button>
              <button
                type="button"
                disabled={!currentNote}
                onClick={() => (editMode ? setEditMode(false) : enterEditMode())}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {editMode ? "Cancel Edit" : "Edit Notes"}
              </button>
              {editMode && (
                <button
                  type="button"
                  disabled={savingEdits}
                  onClick={handleSaveEdits}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingEdits ? "Saving..." : "Save Changes"}
                </button>
              )}
              <button
                type="button"
                disabled={!currentNote}
                onClick={handleExportHtml}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Export HTML
              </button>
              <button
                type="button"
                disabled={!currentNote || pdfExporting}
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                {pdfExporting ? "Exporting..." : "Download PDF"}
              </button>
            </div>
          </header>

          {/* Empty State vs Document Workspace */}
          {!currentNote ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-8 sm:p-10 shadow-xs space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <FileText className="w-6 h-6" />
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                Complete Academic Student Notes System
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                Select your Subject, optional Unit, Topic, and Learning Level. Your local RAG index retrieves
                verified study material, and Gemini generates student-friendly explanations, highlighted definitions,
                inline simple + practical + technical examples, Mermaid diagrams, exam points, quick revision,
                and practice questions with separate answers.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Try quick topics:</span>
                {SAMPLE_TOPICS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setSubject(sample.subject);
                      setUnit(sample.unit);
                      setTopic(sample.topic);
                    }}
                    className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          ) : editMode ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 space-y-4 shadow-xs">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Title</span>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Overview</span>
                <textarea
                  rows={3}
                  value={editOverview}
                  onChange={(e) => setEditOverview(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </label>

              {editBlocks.map((b, idx) => {
                if (b.type === "heading" || b.type === "paragraph" || b.type === "code") {
                  return (
                    <label key={idx} className="block space-y-1">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        {b.type} #{idx + 1}
                      </span>
                      <textarea
                        rows={b.type === "heading" ? 1 : 3}
                        value={b.text || ""}
                        onChange={(e) => {
                          const next = [...editBlocks];
                          next[idx] = { ...next[idx], text: e.target.value };
                          setEditBlocks(next);
                        }}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                  );
                }
                if (b.type === "bullets" || b.type === "numbered") {
                  return (
                    <label key={idx} className="block space-y-1">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        {b.type} #{idx + 1} (one item per line)
                      </span>
                      <textarea
                        rows={4}
                        value={(b.items || []).join("\n")}
                        onChange={(e) => {
                          const next = [...editBlocks];
                          next[idx] = {
                            ...next[idx],
                            items: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean),
                          };
                          setEditBlocks(next);
                        }}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                  );
                }
                if (b.type === "diagram") {
                  return (
                    <label key={idx} className="block space-y-1">
                      <span className="text-[11px] font-bold uppercase text-slate-500">
                        DIAGRAM MERMAID #{idx + 1} ({b.title || ""})
                      </span>
                      <textarea
                        rows={5}
                        value={b.mermaid || ""}
                        onChange={(e) => {
                          const next = [...editBlocks];
                          next[idx] = { ...next[idx], mermaid: e.target.value };
                          setEditBlocks(next);
                        }}
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                  );
                }
                return (
                  <div key={idx} className="text-[11px] text-slate-400">
                    [{b.type} block preserved]
                  </div>
                );
              })}

              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Key Points (one per line)</span>
                <textarea
                  rows={4}
                  value={editKeyPoints}
                  onChange={(e) => setEditKeyPoints(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Conclusion</span>
                <textarea
                  rows={3}
                  value={editConclusion}
                  onChange={(e) => setEditConclusion(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </label>
            </div>
          ) : (
            <article
              ref={documentRef}
              className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-8 shadow-xs space-y-6"
            >
              {/* Note Header & Badges */}
              <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-5">
                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    {currentNote.subject || "General"}
                  </span>
                  {currentNote.unit && (
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                      {currentNote.unit}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {currentNote.level || "Beginner"}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full ${
                      currentNote.ragCoverage === "strong"
                        ? "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    RAG: {currentNote.ragCoverage || "unknown"}
                  </span>
                  {currentNote.wordCount ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      ~{currentNote.estimatedPages || 1} pages · {currentNote.wordCount.toLocaleString()} words
                    </span>
                  ) : null}
                  {currentNote.modelUsed && (
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                      Model: {currentNote.modelUsed}
                    </span>
                  )}
                  {(currentNote.sources || []).map((src) => (
                    <span
                      key={src}
                      className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                    >
                      Verified Source: {src}
                    </span>
                  ))}
                </div>

                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {currentNote.title}
                </h1>

                {currentNote.overview && (
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    <RagRichText text={currentNote.overview} />
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" />
                    Switch Level:
                  </span>
                  {["Beginner", "Intermediate", "Advanced"].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      disabled={generating || currentNote.level === lvl}
                      onClick={() => handleGenerate(lvl)}
                      className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                        currentNote.level === lvl
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-400"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>

                {currentNote.ragNotice && (
                  <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 dark:border-amber-800/50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
                    <strong>Source Grounding Note:</strong> <RagRichText text={currentNote.ragNotice} />
                  </div>
                )}
              </header>

              {/* Table of Contents */}
              {(sections.some((s) => s.title) ||
                currentNote.examPoints ||
                currentNote.quickRevision ||
                currentNote.practiceQuestions?.length) && (
                <nav className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-4 space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    Table of Contents
                  </h3>
                  <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-xs list-decimal pl-5 text-indigo-600 dark:text-indigo-400">
                    {sections
                      .filter((s) => s.title)
                      .map((s) => (
                        <li key={s.id}>
                          <a href={`#${s.id}`} className="hover:underline">
                            {s.title}
                          </a>
                        </li>
                      ))}
                    {currentNote.examPoints && (
                      <li>
                        <a href="#sec-exam-points" className="hover:underline">
                          Important Exam Points
                        </a>
                      </li>
                    )}
                    {(currentNote.quickRevision || currentNote.keyPoints?.length) && (
                      <li>
                        <a href="#sec-quick-revision" className="hover:underline">
                          Quick Revision
                        </a>
                      </li>
                    )}
                    {currentNote.practiceQuestions?.length > 0 && (
                      <li>
                        <a href="#sec-practice-questions" className="hover:underline">
                          Practice Questions &amp; Answers
                        </a>
                      </li>
                    )}
                  </ol>
                </nav>
              )}

              {/* Structured Sections */}
              <div className="space-y-4">
                {sections.map((sec) => {
                  const inner = sec.items.map(({ block, index }) => renderBlock(block, index));
                  if (sec.headingIndex === null) {
                    return <div key={sec.id}>{inner}</div>;
                  }
                  return (
                    <details
                      key={`${sec.id}_${allExpanded}`}
                      id={sec.id}
                      open={allExpanded}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30 p-4 space-y-3"
                    >
                      <summary className="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none list-none">
                        <h2 className="text-base sm:text-lg font-extrabold text-indigo-900 dark:text-indigo-300">
                          <RagRichText text={sec.title} />
                        </h2>
                        <button
                          type="button"
                          disabled={regenSectionIdx === sec.headingIndex}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRegenerateSection(sec.headingIndex);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 print:hidden disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${regenSectionIdx === sec.headingIndex ? "animate-spin" : ""}`}
                          />
                          {regenSectionIdx === sec.headingIndex ? "Regenerating..." : "↻ Regenerate Section"}
                        </button>
                      </summary>
                      <div className="pt-2 space-y-2">{inner}</div>
                    </details>
                  );
                })}
              </div>

              {/* Exam Points, Quick Revision, Practice Questions, Conclusion */}
              <RagExamPointsSection exam={currentNote.examPoints} />
              <RagQuickRevisionSection rev={currentNote.quickRevision} fallbackKeyPoints={currentNote.keyPoints} />
              <RagPracticeQuestionsSection
                questions={currentNote.practiceQuestions}
                showAnswers={showAnswers}
                onToggleAnswers={() => setShowAnswers((v) => !v)}
              />

              {currentNote.conclusion && (
                <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-5 space-y-2">
                  <h2 className="text-base sm:text-lg font-extrabold text-indigo-900 dark:text-indigo-300">
                    Conclusion
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    <RagRichText text={currentNote.conclusion} />
                  </p>
                </section>
              )}
            </article>
          )}
        </main>
      </div>
    </div>
  );
}
