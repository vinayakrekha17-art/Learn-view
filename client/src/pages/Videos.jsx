import { useEffect, useMemo, useState, useRef } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { generateAcademicPdf } from "../lib/pdfGenerator";
import MarkdownRenderer from "../components/MarkdownRenderer";
import {
  Search,
  Video,
  Play,
  Bookmark,
  BookmarkCheck,
  Download,
  Trash2,
  FileText,
  Sparkles,
  ArrowLeft,
  ExternalLink,
  Save,
  Check,
  AlertCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Image as ImageIcon,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Code,
  Quote,
  Eye,
  Edit3,
  X,
  Plus,
  RefreshCw,
  Table as TableIcon,
  Highlighter,
  Undo2,
  Redo2,
  CheckCircle2,
  Award,
  FileDown,
} from "lucide-react";

export default function Videos() {
  // Navigation & Search State
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("general");
  const [language, setLanguage] = useState("en");
  const [tab, setTab] = useState("search"); // "search" | "saved"
  const [items, setItems] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Active Video Workspace State (Split-Screen)
  const [activeVideo, setActiveVideo] = useState(null);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [videoCompleted, setVideoCompleted] = useState(false);
  const [splitRatio, setSplitRatio] = useState("split"); // "split" (50/50) | "video" (70/30) | "notes" (30/70)

  // Personal Notes Editor State
  const [noteContent, setNoteContent] = useState("");
  const [noteDocId, setNoteDocId] = useState(null);
  const [saveStatus, setSaveStatus] = useState("saved"); // "saving" | "saved" | "error"
  const [editorMode, setEditorMode] = useState("edit"); // "edit" | "preview"
  const textareaRef = useRef(null);
  const autoSaveTimeoutRef = useRef(null);

  // Undo / Redo history stacks
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Image Upload State
  const fileInputRef = useRef(null);
  const [pdfExporting, setPdfExporting] = useState(false);

  const savedIds = useMemo(() => new Set(saved.map((v) => v.videoId)), [saved]);

  // Extract all embedded images from note content for visual management
  const attachedImages = useMemo(() => {
    if (!noteContent) return [];
    const regex = /!\[(.*?)\]\((data:image\/[^;]+;base64,[^)]+|https?:\/\/[^)]+)\)/g;
    const matches = [];
    let m;
    while ((m = regex.exec(noteContent)) !== null) {
      matches.push({
        fullMatch: m[0],
        alt: m[1] || "Uploaded Graphic",
        src: m[2],
        index: m.index,
      });
    }
    return matches;
  }, [noteContent]);

  // Load Saved Videos
  async function refreshSaved() {
    try {
      const { data } = await api.get("/api/videos/saved", { params: { subject, language } });
      setSaved(data.videos || []);
    } catch (err) {
      console.error("Failed to load saved videos:", err);
    }
  }

  useEffect(() => {
    refreshSaved();
  }, [subject, language]);

  // Search Videos via backend
  async function handleSearch(e) {
    if (e) e.preventDefault();
    if (!q.trim()) return;
    setError("");
    setLoading(true);
    setItems([]);
    try {
      const { data } = await api.get("/api/videos/search", {
        params: { q: q.trim(), language },
      });
      setItems(data.items || []);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Failed to search videos.");
    } finally {
      setLoading(false);
    }
  }

  // Save / Bookmark Video
  async function saveVideo(item) {
    try {
      await api.post("/api/videos/saved", {
        videoId: item.id,
        title: item.title || "",
        channelTitle: item.channelTitle || "",
        thumbnail: item.thumbnail || "",
        subject,
        language,
      });
      await refreshSaved();
    } catch (e) {
      setError(e.response?.data?.error || "Failed to save video");
    }
  }

  // Remove Video from Saved
  async function removeVideo(videoId) {
    try {
      await api.delete(`/api/videos/saved/${videoId}`);
      await refreshSaved();
    } catch (e) {
      setError(e.response?.data?.error || "Failed to remove video");
    }
  }

  // Select Video & Open Split-Screen Learning Workspace
  async function handleSelectVideo(video) {
    setActiveVideo(video);
    setNoteContent("");
    setNoteDocId(null);
    setSaveStatus("saving");
    setDescriptionExpanded(false);
    setVideoCompleted(false);

    try {
      // 1. Check video progress
      const progressRes = await api.get(`/api/videos/progress/${video.id}`).catch(() => ({ data: { video: null } }));
      if (progressRes.data?.video?.completed) {
        setVideoCompleted(true);
      }

      // 2. Fetch existing personal note for this video
      const { data } = await api.get("/api/notes", {
        params: { videoId: video.id, noteType: "personal_video" },
      });

      if (data.notes && data.notes.length > 0) {
        const existingNote = data.notes[0];
        setNoteDocId(existingNote._id);
        setNoteContent(existingNote.content);
        setHistory([existingNote.content]);
        setHistoryIndex(0);
        setSaveStatus("saved");
      } else {
        // Initialize clean starter note
        const initialText = `# 📚 Lecture Notes: ${video.title}\n\n**Instructor / Channel:** ${video.channelTitle || "Academic"}\n**Date:** ${new Date().toLocaleDateString()}\n\n---\n\n## 🎯 Key Takeaways & Core Concepts\n- \n\n## 📝 Lecture Notes & Timestamps\n- **00:00** - Introduction\n- \n\n## 💡 Summary & Exam Points\n- \n`;
        setNoteContent(initialText);
        setHistory([initialText]);
        setHistoryIndex(0);

        const createRes = await api.post("/api/notes", {
          topic: video.title,
          videoTitle: video.title,
          videoId: video.id,
          noteType: "personal_video",
          content: initialText,
          subject,
        });

        if (createRes.data.note) {
          setNoteDocId(createRes.data.note._id);
        }
        setSaveStatus("saved");
      }
    } catch (err) {
      console.error("Failed to load video workspace:", err);
      setSaveStatus("error");
    }
  }

  // Auto-Save Note with Debounce
  const triggerAutoSave = (newContent, recordHistory = true) => {
    setNoteContent(newContent);
    setSaveStatus("saving");

    if (recordHistory) {
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), newContent]);
      setHistoryIndex((prev) => prev + 1);
    }

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    autoSaveTimeoutRef.current = setTimeout(async () => {
      if (!activeVideo) return;
      try {
        await api.post("/api/notes", {
          topic: activeVideo.title,
          videoTitle: activeVideo.title,
          videoId: activeVideo.id,
          noteType: "personal_video",
          content: newContent,
          subject,
        });
        setSaveStatus("saved");
      } catch (err) {
        console.error("Auto-save failed:", err);
        setSaveStatus("error");
      }
    }, 1200);
  };

  // Undo & Redo Handlers
  const handleUndo = () => {
    if (historyIndex > 0) {
      const nextIdx = historyIndex - 1;
      setHistoryIndex(nextIdx);
      triggerAutoSave(history[nextIdx], false);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      setHistoryIndex(nextIdx);
      triggerAutoSave(history[nextIdx], false);
    }
  };

  // Manual Save Note
  async function handleManualSave() {
    if (!activeVideo) return;
    setSaveStatus("saving");
    try {
      await api.post("/api/notes", {
        topic: activeVideo.title,
        videoTitle: activeVideo.title,
        videoId: activeVideo.id,
        noteType: "personal_video",
        content: noteContent,
        subject,
      });
      setSaveStatus("saved");
    } catch (err) {
      console.error("Manual save failed:", err);
      setSaveStatus("error");
    }
  }

  // Toggle Completed Status
  async function handleToggleCompleted() {
    if (!activeVideo) return;
    const nextCompleted = !videoCompleted;
    setVideoCompleted(nextCompleted);

    try {
      await api.post("/api/videos/progress", {
        videoId: activeVideo.id,
        completed: nextCompleted,
        progressPercent: nextCompleted ? 100 : 50,
        title: activeVideo.title,
        channelTitle: activeVideo.channelTitle,
        thumbnail: activeVideo.thumbnail,
        subject,
      });
    } catch (err) {
      console.error("Failed to update video progress:", err);
    }
  }

  // Rich Text Toolbar Actions
  const insertFormatting = (prefix, suffix = "", defaultPlaceholder = "text") => {
    const el = textareaRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = noteContent.substring(start, end) || defaultPlaceholder;

    const replacement = `${prefix}${selected}${suffix}`;
    const nextContent = noteContent.substring(0, start) + replacement + noteContent.substring(end);

    triggerAutoSave(nextContent);

    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    }, 50);
  };

  // Table Insertion
  const handleInsertTable = () => {
    const tableTemplate = `\n\n| Concept / Metric | Description & Properties | Real-world Example |\n| :--- | :--- | :--- |\n| Feature A | High throughput, scalable | Production cluster |\n| Feature B | Low latency, in-memory | Redis cache |\n\n`;
    const el = textareaRef.current;
    const insertPos = el ? el.selectionStart : noteContent.length;
    const nextContent =
      noteContent.substring(0, insertPos) + tableTemplate + noteContent.substring(insertPos);
    triggerAutoSave(nextContent);
  };

  // Image Upload Action with Validation & Inline Insertion
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Invalid file: Please select an image file (PNG, JPG, WebP, GIF).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("File too large: Please select an image under 5 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Data = event.target?.result;
      if (base64Data) {
        const defaultCaption = file.name.replace(/\.[^/.]+$/, "");
        const caption = prompt("Enter an optional caption for this image:", defaultCaption) || defaultCaption;
        const imageMarkdown = `\n\n![${caption}](${base64Data})\n\n`;

        const el = textareaRef.current;
        const insertPos = el ? el.selectionStart : noteContent.length;
        const nextContent =
          noteContent.substring(0, insertPos) + imageMarkdown + noteContent.substring(insertPos);

        triggerAutoSave(nextContent);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Remove specific attached image from note content
  const handleRemoveAttachedImage = (imageMatch) => {
    if (!window.confirm(`Remove image "${imageMatch.alt}" from this note?`)) return;
    const nextContent = noteContent.replace(imageMatch.fullMatch, "");
    triggerAutoSave(nextContent);
  };

  // Download Note as Academic PDF with Embedded Images
  const handleDownloadPdf = async () => {
    if (!noteContent.trim() || !activeVideo) return;

    try {
      setPdfExporting(true);
      await generateAcademicPdf({
        title: activeVideo.title || "Video Lecture Notes",
        subject: subject === "general" ? "General Studies" : subject,
        author: activeVideo.channelTitle || "Academic Instructor",
        date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
        content: noteContent,
        docType: "Video Lecture Notes",
        filename: (activeVideo.title || "video-notes").replace(/[^a-z0-9-_ ]/gi, "").trim() || "video-notes",
      });
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setPdfExporting(false);
    }
  };

  // Download Note as Markdown
  const handleDownloadMarkdown = () => {
    if (!noteContent.trim() || !activeVideo) return;
    const blob = new Blob([noteContent], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeVideo.title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "video-notes"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Related Videos
  const relatedVideos = useMemo(() => {
    if (!activeVideo) return [];
    return items.filter((v) => v.id !== activeVideo.id).slice(0, 5);
  }, [items, activeVideo]);

  // Compute dynamic split layout columns
  const getColSpanClasses = () => {
    if (splitRatio === "video") return { left: "lg:col-span-8", right: "lg:col-span-4" };
    if (splitRatio === "notes") return { left: "lg:col-span-4", right: "lg:col-span-8" };
    return { left: "lg:col-span-6", right: "lg:col-span-6" };
  };

  const colClasses = getColSpanClasses();

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Hidden File Picker for Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleImageUpload}
        className="hidden"
      />

      {/* ========================================================================= */}
      {/* VIEW 1: ACTIVE VIDEO SPLIT-SCREEN WORKSPACE */}
      {/* ========================================================================= */}
      {activeVideo ? (
        <div className="space-y-4 animate-fade-in">
          {/* Top Workspace Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 shadow-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Search
              </button>
              <div className="hidden sm:block h-5 w-px bg-slate-200 dark:bg-slate-800" />
              <div className="max-w-md truncate">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block">
                  Interactive Learning Workspace
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                  {activeVideo.title}
                </span>
              </div>
            </div>

            {/* Layout Resizing & Split Controls */}
            <div className="flex items-center gap-2">
              <div className="hidden md:flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setSplitRatio("split")}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold transition ${
                    splitRatio === "split"
                      ? "bg-indigo-600 text-white"
                      : "hover:text-slate-900 dark:hover:text-white"
                  }`}
                  title="50% Video / 50% Notes"
                >
                  50 / 50
                </button>
                <button
                  type="button"
                  onClick={() => setSplitRatio("video")}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold transition ${
                    splitRatio === "video"
                      ? "bg-indigo-600 text-white"
                      : "hover:text-slate-900 dark:hover:text-white"
                  }`}
                  title="Large Video (70% Video / 30% Notes)"
                >
                  70 / 30
                </button>
                <button
                  type="button"
                  onClick={() => setSplitRatio("notes")}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold transition ${
                    splitRatio === "notes"
                      ? "bg-indigo-600 text-white"
                      : "hover:text-slate-900 dark:hover:text-white"
                  }`}
                  title="Large Notes (30% Video / 70% Notes)"
                >
                  30 / 70
                </button>
              </div>

              {/* Bookmark Video */}
              {savedIds.has(activeVideo.id) ? (
                <button
                  type="button"
                  onClick={() => removeVideo(activeVideo.id)}
                  className="flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition"
                >
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  Saved
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => saveVideo(activeVideo)}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  Save Video
                </button>
              )}
            </div>
          </div>

          {/* SPLIT-SCREEN WORKSPACE GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* ------------------------------------------------------------- */}
            {/* LEFT COLUMN: EMBEDDED YOUTUBE PLAYER & METADATA */}
            {/* ------------------------------------------------------------- */}
            <div className={`${colClasses.left} space-y-4`}>
              {/* Embedded YouTube Iframe Player */}
              <div className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-black shadow-lg">
                <div className="aspect-video w-full">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${activeVideo.id}?enablejsapi=1&autoplay=1&rel=0`}
                    title={activeVideo.title}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </div>

              {/* Fallback Notice if Embed Restricted */}
              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Embedding restricted or unavailable?</span>
                <a
                  href={`https://www.youtube.com/watch?v=${activeVideo.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Watch on YouTube <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {/* Video Information & Completion Card */}
              <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white leading-snug flex-1">
                    {activeVideo.title}
                  </h2>
                  <button
                    type="button"
                    onClick={handleToggleCompleted}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition flex-shrink-0 ${
                      videoCompleted
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200"
                    }`}
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 ${videoCompleted ? "text-emerald-600 dark:text-emerald-400" : ""}`} />
                    {videoCompleted ? "Completed" : "Mark as Completed"}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {activeVideo.channelTitle || "Educational Channel"}
                  </span>
                  <span>•</span>
                  <span>{activeVideo.publishedAt ? new Date(activeVideo.publishedAt).toLocaleDateString() : "Educational Lesson"}</span>
                  <span>•</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                    StudySense Verified
                  </span>
                </div>

                {/* Description */}
                {activeVideo.description && (
                  <div>
                    <p className={`text-xs text-slate-600 dark:text-slate-300 leading-relaxed ${descriptionExpanded ? "" : "line-clamp-2"}`}>
                      {activeVideo.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => setDescriptionExpanded(!descriptionExpanded)}
                      className="mt-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
                    >
                      {descriptionExpanded ? "Show less" : "Show full description"}
                      {descriptionExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  </div>
                )}

                {/* Video Completion Celebration & AI Practice Quiz Recommendation */}
                {videoCompleted && (
                  <div className="rounded-2xl border border-purple-200 dark:border-purple-900/50 bg-purple-50 dark:bg-purple-950/30 p-4 space-y-2.5 animate-fade-in">
                    <div className="flex items-center gap-2 text-purple-900 dark:text-purple-300 font-bold text-xs">
                      <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      Lecture Completed! Reinforce Your Learning:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/quiz?topic=${encodeURIComponent(activeVideo.title)}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-600 text-xs font-bold text-white shadow hover:bg-purple-500 transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Take Practice Quiz
                      </Link>
                      <Link
                        to={`/notes`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-purple-300 dark:border-purple-800 bg-white dark:bg-purple-900/30 text-xs font-bold text-purple-700 dark:text-purple-200 hover:bg-purple-50 transition"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Generate AI Revision Notes
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Related Recommended Videos */}
              {relatedVideos.length > 0 && (
                <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 space-y-3 shadow-xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-indigo-500" />
                    Related Learning Lessons
                  </h3>
                  <div className="space-y-2">
                    {relatedVideos.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleSelectVideo(item)}
                        className="flex items-center gap-3 p-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                      >
                        {item.thumbnail && (
                          <img
                            src={item.thumbnail}
                            alt=""
                            className="h-12 w-20 rounded-xl object-cover flex-shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1 hover:text-indigo-600">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {item.channelTitle}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ------------------------------------------------------------- */}
            {/* RIGHT COLUMN: PERSONAL NOTES EDITOR (High Contrast & Clear) */}
            {/* ------------------------------------------------------------- */}
            <div className={`${colClasses.right} rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs flex flex-col space-y-3`}>
              {/* Editor Header: Title and Save Status Indicator */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">Lecture Notes Workspace</h3>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      {saveStatus === "saving" && (
                        <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Auto-saving...
                        </span>
                      )}
                      {saveStatus === "saved" && (
                        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <Check className="w-3 h-3" /> All changes saved
                        </span>
                      )}
                      {saveStatus === "error" && (
                        <span className="flex items-center gap-1 text-red-500 font-semibold">
                          <AlertCircle className="w-3 h-3" /> Save failed
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Mode Selector and Action Controls */}
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0.5">
                    <button
                      type="button"
                      onClick={() => setEditorMode("edit")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                        editorMode === "edit"
                          ? "bg-indigo-600 text-white"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                      }`}
                      title="Edit note"
                    >
                      <Edit3 className="w-3 h-3 inline mr-1" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode("preview")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                        editorMode === "preview"
                          ? "bg-indigo-600 text-white"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                      }`}
                      title="Preview rendered note with images"
                    >
                      <Eye className="w-3 h-3 inline mr-1" /> Preview
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleManualSave}
                    className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 transition"
                    title="Save Note"
                  >
                    <Save className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={pdfExporting}
                    className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition disabled:opacity-50"
                    title={pdfExporting ? "Generating Academic PDF..." : "Export as Academic PDF"}
                  >
                    {pdfExporting ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Rich Text Toolbar (Diagram Option Completely Removed) */}
              {editorMode === "edit" && (
                <div className="flex flex-wrap items-center gap-1 p-2 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                  {/* Undo & Redo */}
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={historyIndex <= 0}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 transition"
                    title="Undo"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={historyIndex >= history.length - 1}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 transition"
                    title="Redo"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>

                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-800 mx-0.5" />

                  {/* Formatting */}
                  <button
                    type="button"
                    onClick={() => insertFormatting("**", "**", "bold text")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Bold"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("*", "*", "italic text")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Italic"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("<u>", "</u>", "underlined text")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Underline"
                  >
                    <Underline className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("~~", "~~", "strikethrough text")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Strikethrough"
                  >
                    <Strikethrough className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("<mark>", "</mark>", "highlighted text")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-amber-500 transition"
                    title="Highlight"
                  >
                    <Highlighter className="w-3.5 h-3.5" />
                  </button>

                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-800 mx-0.5" />

                  {/* Headings */}
                  <button
                    type="button"
                    onClick={() => insertFormatting("\n# ", "\n", "Heading 1")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition text-xs font-black font-mono"
                    title="Heading 1"
                  >
                    H1
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("\n## ", "\n", "Heading 2")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition text-xs font-black font-mono"
                    title="Heading 2"
                  >
                    H2
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("\n### ", "\n", "Heading 3")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition text-xs font-black font-mono"
                    title="Heading 3"
                  >
                    H3
                  </button>

                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-800 mx-0.5" />

                  {/* Lists & Blocks */}
                  <button
                    type="button"
                    onClick={() => insertFormatting("\n- ", "\n", "Bullet point")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Bullet list"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("\n1. ", "\n", "Numbered item")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Numbered list"
                  >
                    <ListOrdered className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("\n```javascript\n// code snippet\n", "\n```\n", "")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Code block"
                  >
                    <Code className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting("\n> ", "\n", "Key theorem or quote")}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Quote"
                  >
                    <Quote className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleInsertTable}
                    className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition"
                    title="Insert comparison table"
                  >
                    <TableIcon className="w-3.5 h-3.5" />
                  </button>

                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-800 mx-0.5" />

                  {/* Upload Image Button with persistent embedding */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/40 border border-purple-200 dark:border-purple-800 text-xs font-bold transition"
                    title="Upload image from computer (PNG, JPG, WebP)"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    + Insert Image
                  </button>
                </div>
              )}

              {/* Attached Images Management Bar (visible if images are present in the note) */}
              {attachedImages.length > 0 && editorMode === "edit" && (
                <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                      Attached Images in Note ({attachedImages.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditorMode("preview")}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Preview Full Note
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {attachedImages.map((img, idx) => (
                      <div
                        key={idx}
                        className="group relative flex items-center gap-2 p-1.5 pr-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs"
                      >
                        <img
                          src={img.src}
                          alt={img.alt}
                          className="h-10 w-14 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                        />
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 max-w-[120px] truncate">
                          {img.alt}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachedImage(img)}
                          className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                          title="Remove this image from note"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Editor Workspace Area */}
              {editorMode === "edit" ? (
                <textarea
                  ref={textareaRef}
                  value={noteContent}
                  onChange={(e) => triggerAutoSave(e.target.value)}
                  placeholder="Type your lecture takeaways, equations, code, or click '+ Insert Image' above to embed diagrams and graphics..."
                  className="w-full flex-1 min-h-[460px] rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 font-mono text-xs sm:text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition"
                />
              ) : (
                <div className="w-full flex-1 min-h-[460px] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-6 sm:p-8">
                  <MarkdownRenderer content={noteContent} />
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* VIEW 2: VIDEO SEARCH & BROWSE LIST */
        /* ========================================================================= */
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30">
                  <Video className="w-5 h-5" />
                </span>
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                    Learning Videos
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                      In-App Player & Notes
                    </span>
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Watch university video lectures inside StudySense and capture structured personal notes side-by-side.
                  </p>
                </div>
              </div>
            </div>

            {/* Tab switch */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTab("search")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  tab === "search"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                Search YouTube
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("saved");
                  refreshSaved();
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
                  tab === "saved"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                Saved Videos
                <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {saved.length}
                </span>
              </button>
            </div>
          </div>

          {/* Search Bar Form */}
          {tab === "search" && (
            <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 sm:p-6 shadow-xs">
              <form onSubmit={handleSearch} className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search any university lecture, e.g. 'Operating Systems Paging and Virtual Memory', 'B-Trees'..."
                    className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-11 pr-32 py-3 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500 transition"
                  />
                  <button
                    type="submit"
                    disabled={loading || !q.trim()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-50 transition"
                  >
                    {loading ? "Searching..." : "Search"}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Subject:</span>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                    >
                      {["general", "cs", "math", "physics", "chemistry", "biology", "history"].map((s) => (
                        <option key={s} value={s} className="bg-white dark:bg-slate-900">
                          {s.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Language:</span>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                    >
                      {[
                        ["en", "English"],
                        ["hi", "Hindi"],
                        ["te", "Telugu"],
                        ["ta", "Tamil"],
                        ["kn", "Kannada"],
                        ["ml", "Malayalam"],
                      ].map(([id, name]) => (
                        <option key={id} value={id} className="bg-white dark:bg-slate-900">
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </form>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300 font-medium">
              {error}
            </div>
          )}

          {/* Videos Grid */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(tab === "saved"
              ? saved.map((v) => ({
                  id: v.videoId,
                  title: v.title,
                  channelTitle: v.channelTitle,
                  thumbnail: v.thumbnail,
                  _saved: true,
                }))
              : items
            ).map((item) =>
              item.id ? (
                <div
                  key={item.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] shadow-xs hover:border-indigo-500 transition"
                >
                  {/* Thumbnail Container */}
                  <div
                    onClick={() => handleSelectVideo(item)}
                    className="relative aspect-video w-full cursor-pointer overflow-hidden bg-slate-950"
                  >
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt=""
                        className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-600">
                        <Video className="w-10 h-10" />
                      </div>
                    )}
                    {/* Hover Play Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition backdrop-blur-xs">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xl shadow-indigo-600/40">
                        <Play className="w-5 h-5 fill-white" />
                      </span>
                    </div>
                  </div>

                  {/* Video Metadata */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3
                        onClick={() => handleSelectVideo(item)}
                        className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 cursor-pointer line-clamp-2 leading-snug"
                      >
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.channelTitle || "Educational Channel"}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleSelectVideo(item)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Watch & Take Notes
                      </button>

                      {savedIds.has(item.id) || item._saved ? (
                        <button
                          type="button"
                          onClick={() => removeVideo(item.id)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                          title="Remove from Saved"
                        >
                          <BookmarkCheck className="w-4 h-4 fill-current" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => saveVideo(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Save Video"
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : null
            )}
          </div>

          {!loading && items.length === 0 && tab !== "saved" && !error && (
            <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-12 text-center text-slate-500 space-y-2 bg-white/50 dark:bg-slate-900/30">
              <Video className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Search for educational videos above</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Videos will play directly inside StudySense AI with an interactive notes editor.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
