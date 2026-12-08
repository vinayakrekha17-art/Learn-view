import { useEffect, useId, useMemo, useRef, useState } from "react";
import mermaid from "mermaid";
import { Download, Edit3, Image as ImageIcon, RefreshCw, Save } from "lucide-react";
import { renderInlineText, sanitizeMermaidClient } from "./MarkdownRenderer";

export function RagRichText({ text }) {
  if (!text) return null;
  return <>{renderInlineText(String(text))}</>;
}

function downloadBlobFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function RagDiagramFigure({
  block,
  index,
  figNum,
  darkTheme,
  onRegenerate,
  onSaveCustomMermaid,
}) {
  const uid = useId().replace(/:/g, "_");
  const containerRef = useRef(null);
  const [svg, setSvg] = useState("");
  const [renderError, setRenderError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [draftMermaid, setDraftMermaid] = useState(block.mermaid || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraftMermaid(block.mermaid || "");
  }, [block.mermaid]);

  const safeCode = useMemo(() => sanitizeMermaidClient(block.mermaid || ""), [block.mermaid]);

  useEffect(() => {
    let cancelled = false;
    if (block.visualStatus !== "ready" || !safeCode) {
      setSvg("");
      setRenderError(block.visualError || "Diagram unavailable.");
      return undefined;
    }

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: darkTheme ? "dark" : "default",
      flowchart: { htmlLabels: false },
    });

    mermaid
      .render(`rag_diag_${uid}_${index}`, safeCode)
      .then((res) => {
        if (!cancelled) {
          setSvg(res.svg || "");
          setRenderError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSvg("");
          setRenderError(err?.message || "Could not render Mermaid diagram.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [block.visualStatus, block.visualError, safeCode, uid, index, darkTheme]);

  const handleRegen = async () => {
    setBusy(true);
    try {
      await onRegenerate(index);
    } finally {
      setBusy(false);
    }
  };

  const handleApply = async () => {
    setBusy(true);
    try {
      await onSaveCustomMermaid(index, draftMermaid);
      setIsEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadSvg = () => {
    const svgEl = containerRef.current?.querySelector("svg");
    if (!svgEl) return;
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const filename = `${(block.title || "diagram").replace(/\s+/g, "_")}.svg`;
    downloadBlobFile(new Blob([serialized], { type: "image/svg+xml;charset=utf-8" }), filename);
  };

  const handleDownloadPng = () => {
    const svgEl = containerRef.current?.querySelector("svg");
    if (!svgEl) return;
    const rect = svgEl.getBoundingClientRect();
    const width = Math.max(Math.ceil(rect.width), 600);
    const height = Math.max(Math.ceil(rect.height), 400);
    const serialized = new XMLSerializer().serializeToString(svgEl);
    const svgUrl = URL.createObjectURL(new Blob([serialized], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(svgUrl);
      canvas.toBlob((blob) => {
        if (blob) {
          downloadBlobFile(blob, `${(block.title || "diagram").replace(/\s+/g, "_")}.png`);
        }
      }, "image/png");
    };
    img.src = svgUrl;
  };

  return (
    <figure className="my-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/70 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
          Figure {figNum}: {block.title || "Technical Diagram"}
        </h4>
        <div className="flex flex-wrap items-center gap-1.5 print:hidden">
          <button
            type="button"
            disabled={busy}
            onClick={handleRegen}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} />
            {busy ? "Regenerating..." : "Regenerate"}
          </button>
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Edit3 className="w-3 h-3" />
            {isEditing ? "Hide Source" : "Edit Source"}
          </button>
          <button
            type="button"
            disabled={!svg}
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
          >
            <Download className="w-3 h-3" />
            SVG
          </button>
          <button
            type="button"
            disabled={!svg}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
          >
            <Download className="w-3 h-3" />
            PNG
          </button>
        </div>
      </div>

      {svg && !renderError ? (
        <div
          ref={containerRef}
          className="overflow-x-auto flex justify-center py-2 [&_svg]:max-w-full [&_svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-200">
          Mermaid diagram unavailable: {renderError}
        </div>
      )}

      {isEditing && (
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 print:hidden">
          <textarea
            rows={6}
            value={draftMermaid}
            onChange={(e) => setDraftMermaid(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            Apply &amp; Save Diagram
          </button>
        </div>
      )}

      {block.caption && (
        <figcaption className="text-center text-[11px] italic text-slate-500 dark:text-slate-400">
          <RagRichText text={block.caption} />
        </figcaption>
      )}
      {block.explanation && (
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          <RagRichText text={block.explanation} />
        </p>
      )}
    </figure>
  );
}

export function RagImageFigure({ block, index, figNum, apiBase, onRegenerate }) {
  const [busy, setBusy] = useState(false);
  const [imgSrc, setImgSrc] = useState("");
  const [imgErr, setImgErr] = useState(false);

  const rawUrl = block.imageUrl || "";
  const proxiedUrl = rawUrl.startsWith("/generated/")
    ? `${apiBase}/api/rag-studio${rawUrl}`
    : rawUrl;

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";
    setImgErr(false);
    if (block.visualStatus !== "ready" || !proxiedUrl) {
      setImgSrc("");
      return undefined;
    }

    const token = localStorage.getItem("sa_token");
    fetch(proxiedUrl, {
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load visual");
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImgSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setImgErr(true);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [block.visualStatus, proxiedUrl]);

  const handleRegen = async () => {
    setBusy(true);
    try {
      await onRegenerate(index);
    } finally {
      setBusy(false);
    }
  };

  const extLabel = rawUrl.endsWith(".svg") ? "SVG" : "PNG";

  return (
    <figure className="my-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/70 p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
          Figure {figNum}: {block.title || "Educational Illustration"}
        </h4>
        <div className="flex items-center gap-1.5 print:hidden">
          <button
            type="button"
            disabled={busy}
            onClick={handleRegen}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} />
            {busy ? "Generating..." : "Regenerate"}
          </button>
          {imgSrc && (
            <a
              href={imgSrc}
              download={`${(block.title || "illustration").replace(/\s+/g, "_")}.${extLabel.toLowerCase()}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Download className="w-3 h-3" />
              {extLabel}
            </a>
          )}
        </div>
      </div>

      {block.visualStatus === "ready" && imgSrc && !imgErr ? (
        <div className="flex justify-center overflow-hidden rounded-xl bg-slate-50 dark:bg-slate-950 p-2">
          <img
            src={imgSrc}
            alt={block.title || "Educational illustration"}
            className="max-h-[440px] w-auto max-w-full object-contain"
          />
        </div>
      ) : (
        <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
          <ImageIcon className="w-6 h-6 text-slate-400" />
          <span>Illustration unavailable: {block.visualError || "Could not load visual."}</span>
          <button
            type="button"
            disabled={busy}
            onClick={handleRegen}
            className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 disabled:opacity-50"
          >
            Retry Image
          </button>
        </div>
      )}

      {block.caption && (
        <figcaption className="text-center text-[11px] italic text-slate-500 dark:text-slate-400">
          <RagRichText text={block.caption} />
        </figcaption>
      )}
    </figure>
  );
}

export function RagExamPointsSection({ exam }) {
  if (!exam) return null;
  const groups = [
    ["Important Definitions", exam.importantDefinitions],
    ["Key Technical Points", exam.keyTechnicalPoints],
    ["Frequently Asked Conceptual Questions", exam.frequentlyAskedQuestions],
    ["Short-Answer Pointers", exam.shortAnswerPointers],
    ["Long-Answer Pointers", exam.longAnswerPointers],
    ["Important Differences & Comparisons", exam.importantDifferences],
  ].filter(([, items]) => Array.isArray(items) && items.length > 0);

  if (groups.length === 0) return null;

  return (
    <section
      id="sec-exam-points"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 space-y-4"
    >
      <h2 className="text-base sm:text-lg font-extrabold text-indigo-900 dark:text-indigo-300 border-b border-slate-200 dark:border-slate-800 pb-2">
        Important Exam Points
      </h2>
      {groups.map(([title, items]) => (
        <div key={title} className="space-y-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 marker:text-indigo-500">
            {items.map((item, idx) => (
              <li key={idx}>
                <RagRichText text={item} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function RagQuickRevisionSection({ rev, fallbackKeyPoints }) {
  const points = rev?.keyPoints?.length ? rev.keyPoints : fallbackKeyPoints || [];
  if (!rev && points.length === 0) return null;

  return (
    <section
      id="sec-quick-revision"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 space-y-3"
    >
      <h2 className="text-base sm:text-lg font-extrabold text-indigo-900 dark:text-indigo-300 border-b border-slate-200 dark:border-slate-800 pb-2">
        Quick Revision
      </h2>
      {rev?.keywords?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {rev.keywords.map((kw, i) => (
            <span
              key={i}
              className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300"
            >
              {kw}
            </span>
          ))}
        </div>
      )}
      {rev?.summary && (
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
          <RagRichText text={rev.summary} />
        </p>
      )}
      {points.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">Key Revision Points</h3>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 marker:text-indigo-500">
            {points.map((pt, idx) => (
              <li key={idx}>
                <RagRichText text={pt} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {rev?.formulasOrSyntax?.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
            Important Formulas / Syntax
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
            {rev.formulasOrSyntax.map((f, idx) => (
              <li key={idx}>
                <RagRichText text={f} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function RagPracticeQuestionsSection({ questions, showAnswers, onToggleAnswers }) {
  if (!Array.isArray(questions) || questions.length === 0) return null;

  const categories = [
    { key: "short", label: "Short-Answer Questions" },
    { key: "conceptual", label: "Conceptual Questions" },
    { key: "application", label: "Application-Based Questions" },
    { key: "long", label: "Long-Answer Questions" },
  ];

  return (
    <section
      id="sec-practice-questions"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
        <h2 className="text-base sm:text-lg font-extrabold text-indigo-900 dark:text-indigo-300">
          Practice Questions &amp; Answer Key
        </h2>
        <button
          type="button"
          onClick={onToggleAnswers}
          className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 transition print:hidden"
        >
          {showAnswers ? "Hide Answers & Explanations" : "Show Answers & Explanations"}
        </button>
      </div>

      {categories.map((cat) => {
        const items = questions.filter((q) => q.category === cat.key);
        if (items.length === 0) return null;
        return (
          <div key={cat.key} className="space-y-2.5">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              {cat.label} ({items.length})
            </h3>
            <div className="space-y-2">
              {items.map((q, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 space-y-2 text-xs sm:text-sm"
                >
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    <strong>Q{idx + 1}.</strong> <RagRichText text={q.question} />
                  </div>
                  {showAnswers && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                      <div>
                        <strong className="text-emerald-700 dark:text-emerald-400">Answer:</strong>{" "}
                        <RagRichText text={q.answer} />
                      </div>
                      <div>
                        <strong className="text-indigo-700 dark:text-indigo-400">Explanation:</strong>{" "}
                        <RagRichText text={q.explanation} />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
