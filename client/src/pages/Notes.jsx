import { useEffect, useState, useMemo } from "react";
import api from "../api/client";
import { generateAcademicPdf } from "../lib/pdfGenerator";
import MarkdownRenderer from "../components/MarkdownRenderer";
import {
  Sparkles,
  Search,
  BookOpen,
  FileText,
  Download,
  Bookmark,
  Trash2,
  Edit3,
  RefreshCw,
  Save,
  Check,
  Copy,
  ExternalLink,
  ChevronRight,
  Filter,
  GraduationCap,
  Layers,
  Clock,
  Video,
  X,
  FileDown,
  Eye,
} from "lucide-react";

const POPULAR_TOPICS = [
  "Database Normalization (1NF, 2NF, 3NF, BCNF)",
  "QuickSort vs MergeSort Complexity",
  "TCP/IP vs OSI 7-Layer Architecture",
  "Process Synchronization & Semaphores",
  "Neural Networks Backpropagation",
  "Object-Oriented Design Patterns",
];

const SUBJECT_OPTIONS = [
  "General",
  "Computer Science & Engineering",
  "Information Technology",
  "Data Structures & Algorithms",
  "Database Management (DBMS)",
  "Operating Systems",
  "Computer Networks",
  "Artificial Intelligence & ML",
  "Software Engineering",
  "Mathematics & Statistics",
  "Physics",
  "Electrical Engineering",
  "Business & Management",
];

export default function Notes() {
  const [activeTab, setActiveTab] = useState("generate"); // "generate" | "saved"

  // Generation state
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("Computer Science & Engineering");
  const [difficulty, setDifficulty] = useState("intermediate");
  const [generatedNotes, setGeneratedNotes] = useState("");
  const [activeNoteDoc, setActiveNoteDoc] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);

  // Edit generated note inline mode
  const [isEditingGenerated, setIsEditingGenerated] = useState(false);
  const [editableNotesContent, setEditableNotesContent] = useState("");

  // Saved notes state
  const [savedNotes, setSavedNotes] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedSearchQuery, setSavedSearchQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("All");
  const [filterDifficulty, setFilterDifficulty] = useState("All");
  const [filterType, setFilterType] = useState("All");

  // Modal view / edit for saved notes
  const [selectedNote, setSelectedNote] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    topic: "",
    subject: "",
    difficulty: "intermediate",
    content: "",
  });
  const [modalUpdating, setModalUpdating] = useState(false);

  // Load saved notes
  const fetchSavedNotes = async () => {
    try {
      setSavedLoading(true);
      const { data } = await api.get("/api/notes");
      setSavedNotes(data.notes || []);
    } catch (err) {
      console.error("Failed to load saved notes:", err);
    } finally {
      setSavedLoading(false);
    }
  };

  useEffect(() => {
    fetchSavedNotes();
  }, []);

  // Generate Notes Handler
  const handleGenerate = async (e, customTopic = null) => {
    if (e) e.preventDefault();
    const queryTopic = (customTopic || topic).trim();
    if (!queryTopic) {
      setError("Please enter a topic or concept to generate notes.");
      return;
    }

    if (customTopic) setTopic(customTopic);

    setError("");
    setLoading(true);
    setSaveSuccess(false);
    setIsEditingGenerated(false);

    try {
      const { data } = await api.post("/api/notes/generate", {
        topic: queryTopic,
        subject,
        difficulty,
        save: true,
      });

      setGeneratedNotes(data.notes);
      setActiveNoteDoc(data.note || null);
      setEditableNotesContent(data.notes);
      setSaveSuccess(true);
      await fetchSavedNotes();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.message ||
          "Failed to generate notes. Please check your connection or Gemini API key."
      );
    } finally {
      setLoading(false);
    }
  };

  // Save / Update Note to Database
  const handleSaveNotes = async () => {
    if (!generatedNotes.trim() && !editableNotesContent.trim()) return;
    try {
      const contentToSave = isEditingGenerated ? editableNotesContent : generatedNotes;
      if (activeNoteDoc?._id) {
        const { data } = await api.put(`/api/notes/${activeNoteDoc._id}`, {
          content: contentToSave,
          topic: activeNoteDoc.topic || topic,
          subject,
          difficulty,
        });
        setActiveNoteDoc(data.note);
      } else {
        const { data } = await api.post("/api/notes", {
          topic: topic.trim() || "Study Notes",
          content: contentToSave,
          subject,
          difficulty,
          noteType: "ai_generated",
        });
        setActiveNoteDoc(data.note);
      }
      setGeneratedNotes(contentToSave);
      setIsEditingGenerated(false);
      setSaveSuccess(true);
      await fetchSavedNotes();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save note.");
    }
  };

  // Copy Notes
  const handleCopy = () => {
    const text = isEditingGenerated ? editableNotesContent : generatedNotes;
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Download Academic PDF with Clean Multi-Page Flow
  const handleDownloadPdf = async (noteToExport = null) => {
    const title = noteToExport ? noteToExport.topic : activeNoteDoc?.topic || topic || "StudySense-Notes";
    const content = noteToExport ? noteToExport.content : isEditingGenerated ? editableNotesContent : generatedNotes;
    const sub = noteToExport ? noteToExport.subject : subject;
    const diff = noteToExport ? noteToExport.difficulty : difficulty;

    if (!content) return;

    try {
      setPdfExporting(true);
      await generateAcademicPdf({
        title: title || "Academic Study Notes",
        subject: sub || "General",
        author: `StudySense AI (Level: ${String(diff).toUpperCase()})`,
        date: new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
        content: content,
        docType: "AI Academic Notes",
        filename: (title || "studysense-notes").replace(/[^a-z0-9-_ ]/gi, "").trim() || "studysense-notes",
      });
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setPdfExporting(false);
    }
  };

  // Download Markdown
  const handleDownloadMarkdown = (noteToExport = null) => {
    const title = noteToExport ? noteToExport.topic : activeNoteDoc?.topic || topic || "notes";
    const content = noteToExport ? noteToExport.content : isEditingGenerated ? editableNotesContent : generatedNotes;
    if (!content) return;

    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9-_ ]/gi, "").trim() || "notes"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Toggle Bookmark
  const handleToggleBookmark = async (id, currentBookmark) => {
    try {
      await api.patch(`/api/notes/${id}/bookmark`, { bookmarked: !currentBookmark });
      await fetchSavedNotes();
    } catch (err) {
      console.error("Bookmark toggle failed:", err);
    }
  };

  // Delete Note
  const handleDeleteNote = async (id) => {
    if (!window.confirm("Are you sure you want to delete this note?")) return;
    try {
      await api.delete(`/api/notes/${id}`);
      if (activeNoteDoc?._id === id) setActiveNoteDoc(null);
      if (selectedNote?._id === id) setSelectedNote(null);
      await fetchSavedNotes();
    } catch (err) {
      alert("Failed to delete note: " + (err.response?.data?.error || err.message));
    }
  };

  // Open Edit Modal for Saved Note
  const handleOpenEditModal = (note) => {
    setEditFormData({
      id: note._id,
      topic: note.topic,
      subject: note.subject || "General",
      difficulty: note.difficulty || "intermediate",
      content: note.content,
    });
    setIsEditModalOpen(true);
  };

  // Save Modal Edit
  const handleSaveModalEdit = async (e) => {
    e.preventDefault();
    if (!editFormData.topic.trim()) return;
    setModalUpdating(true);
    try {
      const { data } = await api.put(`/api/notes/${editFormData.id}`, {
        topic: editFormData.topic.trim(),
        subject: editFormData.subject,
        difficulty: editFormData.difficulty,
        content: editFormData.content,
      });

      if (selectedNote?._id === editFormData.id) setSelectedNote(data.note);
      if (activeNoteDoc?._id === editFormData.id) {
        setActiveNoteDoc(data.note);
        setGeneratedNotes(data.note.content);
      }

      await fetchSavedNotes();
      setIsEditModalOpen(false);
    } catch (err) {
      alert("Failed to update note: " + (err.response?.data?.error || err.message));
    } finally {
      setModalUpdating(false);
    }
  };

  // Filtered saved notes
  const filteredNotes = useMemo(() => {
    return savedNotes.filter((n) => {
      const q = savedSearchQuery.toLowerCase();
      const matchSearch =
        !q ||
        n.topic?.toLowerCase().includes(q) ||
        n.content?.toLowerCase().includes(q) ||
        n.subject?.toLowerCase().includes(q) ||
        n.videoTitle?.toLowerCase().includes(q);

      const matchSubject = filterSubject === "All" || n.subject === filterSubject;
      const matchDiff = filterDifficulty === "All" || n.difficulty === filterDifficulty;
      const matchType =
        filterType === "All" ||
        (filterType === "personal_video" ? n.noteType === "personal_video" : n.noteType !== "personal_video");

      return matchSearch && matchSubject && matchDiff && matchType;
    });
  }, [savedNotes, savedSearchQuery, filterSubject, filterDifficulty, filterType]);

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Top Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                StudySense AI Notes
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                  Gemini Powered
                </span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Generate structured, student-friendly academic notes and revision guides for any curriculum topic.
              </p>
            </div>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab("generate")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === "generate"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Generate Notes
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("saved")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition ${
              activeTab === "saved"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            My Saved Notes
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {savedNotes.length}
            </span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: GENERATE NOTES */}
      {/* ========================================================================= */}
      {activeTab === "generate" && (
        <div className="space-y-6">
          {/* Generation Configuration Card */}
          <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 sm:p-7 shadow-xs">
            <form onSubmit={handleGenerate} className="space-y-5">
              {/* Main Topic Search Bar */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Academic Topic or Concept <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. Database Normalization (1NF to BCNF), QuickSort Algorithm, Photosynthesis..."
                    className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-11 pr-32 py-3 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500 transition"
                  />
                  <button
                    type="submit"
                    disabled={loading || !topic.trim()}
                    className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-600/25 hover:bg-indigo-500 disabled:opacity-50 transition"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        Generate Notes
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Subject & Difficulty Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Subject Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-500" />
                    Subject / Field (Optional)
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 transition"
                  >
                    {SUBJECT_OPTIONS.map((sub) => (
                      <option key={sub} value={sub} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Difficulty Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-purple-500" />
                    Complexity Level
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "beginner", label: "Beginner" },
                      { id: "intermediate", label: "Intermediate" },
                      { id: "advanced", label: "Advanced" },
                    ].map((lvl) => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setDifficulty(lvl.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border text-center transition ${
                          difficulty === lvl.id
                            ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 shadow-xs"
                            : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Popular Topic Pills */}
              <div>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-2">
                  Popular Topics:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_TOPICS.map((popTopic) => (
                    <button
                      key={popTopic}
                      type="button"
                      onClick={(e) => handleGenerate(e, popTopic)}
                      disabled={loading}
                      className="rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 px-3 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                    >
                      + {popTopic}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          </div>

          {/* Error Notice */}
          {error && (
            <div className="rounded-2xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300 flex items-start gap-2.5 font-medium">
              <span className="text-sm">⚠️</span>
              <div className="leading-relaxed">{error}</div>
            </div>
          )}

          {/* Loading Animation */}
          {loading && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-8 text-center space-y-4 animate-pulse">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <RefreshCw className="w-6 h-6 animate-spin" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Synthesizing Comprehensive Study Notes...</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Gemini is organizing explanations, definitions, real-world examples, and exam revision points.
                </p>
              </div>
              <div className="max-w-md mx-auto space-y-2 pt-2">
                <div className="h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full w-full"></div>
                <div className="h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full w-4/5 mx-auto"></div>
                <div className="h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full w-3/4 mx-auto"></div>
              </div>
            </div>
          )}

          {/* Generated Notes Display Area - Crystal Clear Visibility in Both Themes */}
          {!loading && generatedNotes && (
            <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 sm:p-8 shadow-sm space-y-6">
              {/* Action Toolbar Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Structured Study Guide
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {activeNoteDoc?.topic || topic}
                  </h2>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-300">
                      {subject}
                    </span>
                    <span>•</span>
                    <span className="capitalize font-semibold text-indigo-600 dark:text-indigo-400">
                      {difficulty} level
                    </span>
                    <span>•</span>
                    <span>{new Date().toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isEditingGenerated) {
                        setEditableNotesContent(generatedNotes);
                      }
                      setIsEditingGenerated(!isEditingGenerated);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      isEditingGenerated
                        ? "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                        : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {isEditingGenerated ? "View Rendered" : "Edit Notes"}
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                      saveSuccess
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "border-indigo-600 bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300 hover:bg-indigo-100"
                    }`}
                  >
                    {saveSuccess ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                    {saveSuccess ? "Saved to Library" : "Save Notes"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadPdf()}
                    disabled={pdfExporting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-500 transition disabled:opacity-50"
                  >
                    {pdfExporting ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    {pdfExporting ? "Generating PDF..." : "Download PDF"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadMarkdown()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                    title="Download Markdown file"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    .MD
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleGenerate(e)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition"
                    title="Regenerate notes"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* High Contrast Content Container */}
              {isEditingGenerated ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 px-3.5 py-2.5 rounded-xl">
                    <span>Editing generated notes markdown. Click "Save Notes" above to preserve changes.</span>
                    <button
                      type="button"
                      onClick={() => setIsEditingGenerated(false)}
                      className="underline font-bold hover:text-amber-950 dark:hover:text-white"
                    >
                      Done Editing
                    </button>
                  </div>
                  <textarea
                    rows={22}
                    value={editableNotesContent}
                    onChange={(e) => setEditableNotesContent(e.target.value)}
                    className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/50 p-6 sm:p-8">
                  <MarkdownRenderer content={generatedNotes} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MY SAVED NOTES */}
      {/* ========================================================================= */}
      {activeTab === "saved" && (
        <div className="space-y-6">
          {/* Search and Filters Bar */}
          <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row gap-3">
              {/* Search Bar */}
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={savedSearchQuery}
                  onChange={(e) => setSavedSearchQuery(e.target.value)}
                  placeholder="Search your saved notes by title, keyword, or video..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Subject Filter */}
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="All">All Subjects</option>
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>

              {/* Difficulty Filter */}
              <select
                value={filterDifficulty}
                onChange={(e) => setFilterDifficulty(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="All">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>

              {/* Type Filter */}
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="All">All Types</option>
                <option value="ai_generated">AI Generated Notes</option>
                <option value="personal_video">Video Learning Notes</option>
              </select>
            </div>
          </div>

          {/* Saved Notes Grid */}
          {savedLoading ? (
            <div className="py-16 text-center text-slate-500">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-500" />
              Loading saved notes...
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-12 text-center space-y-3 bg-white/50 dark:bg-slate-900/30">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-slate-400">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">No saved notes found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                {savedSearchQuery || filterSubject !== "All" || filterDifficulty !== "All"
                  ? "No notes matched your search criteria. Try adjusting your query."
                  : "You haven't generated or saved any study notes yet. Generate your first topic note in the Generate tab!"}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("generate")}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate New Note
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredNotes.map((note) => {
                const isVideo = note.noteType === "personal_video";
                return (
                  <div
                    key={note._id}
                    className="group relative flex flex-col justify-between rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-5 shadow-xs hover:border-indigo-500 transition"
                  >
                    <div>
                      {/* Top Badges & Bookmark */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                              isVideo
                                ? "bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30"
                                : "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30"
                            }`}
                          >
                            {isVideo ? "Video Note" : "AI Note"}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {note.difficulty || "standard"}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(note._id, note.bookmarked)}
                          className="text-slate-400 hover:text-amber-500 transition"
                          title={note.bookmarked ? "Remove Bookmark" : "Bookmark Note"}
                        >
                          <Bookmark
                            className={`w-4 h-4 ${note.bookmarked ? "fill-amber-400 text-amber-500" : ""}`}
                          />
                        </button>
                      </div>

                      {/* Topic Title */}
                      <h3
                        onClick={() => setSelectedNote(note)}
                        className="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 cursor-pointer transition line-clamp-2"
                      >
                        {note.topic}
                      </h3>

                      {/* Video Title Subtitle if Video Note */}
                      {isVideo && note.videoTitle && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-300/90 mt-1 flex items-center gap-1 truncate font-medium">
                          <Video className="w-3 h-3 flex-shrink-0" />
                          {note.videoTitle}
                        </p>
                      )}

                      {/* Content Snippet */}
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-2.5 line-clamp-3 leading-relaxed">
                        {note.content?.replace(/#+\s+/g, "").replace(/\*\*/g, "").replace(/!\[.*?\]\(.*?\)/g, "[Image]") || "No content."}
                      </p>
                    </div>

                    {/* Card Footer: Metadata and Actions */}
                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(note.updatedAt || note.createdAt).toLocaleDateString()}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedNote(note)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="View Full Note"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(note)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Edit Note"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(note)}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note._id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                          title="Delete Note"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: VIEW FULL NOTE (Crisp Light & Dark Contrast) */}
      {/* ========================================================================= */}
      {selectedNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-4xl max-h-[88vh] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                    {selectedNote.subject || "General"}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 capitalize">
                    {selectedNote.difficulty || "intermediate"} level
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  {selectedNote.topic}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selectedNote)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-500 transition shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadMarkdown(selectedNote)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition"
                  title="Download Markdown"
                >
                  <FileDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleOpenEditModal(selectedNote);
                    setSelectedNote(null);
                  }}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition"
                  title="Edit Note"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNote(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body with crisp background & typography */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-4 bg-white dark:bg-[#1E293B]">
              <div className="p-6 rounded-2xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                <MarkdownRenderer content={selectedNote.content} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: EDIT NOTE FORM */}
      {/* ========================================================================= */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="relative w-full max-w-3xl max-h-[90vh] rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Edit Study Note</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModalEdit} className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Topic Title</label>
                <input
                  type="text"
                  value={editFormData.topic}
                  onChange={(e) => setEditFormData({ ...editFormData, topic: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">Subject</label>
                  <select
                    value={editFormData.subject}
                    onChange={(e) => setEditFormData({ ...editFormData, subject: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    {SUBJECT_OPTIONS.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">Complexity</label>
                  <select
                    value={editFormData.difficulty}
                    onChange={(e) => setEditFormData({ ...editFormData, difficulty: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Note Content (Markdown)</label>
                <textarea
                  rows={14}
                  value={editFormData.content}
                  onChange={(e) => setEditFormData({ ...editFormData, content: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalUpdating}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-500 transition shadow-sm"
                >
                  {modalUpdating ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
