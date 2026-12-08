import { Component, useEffect, useId, useMemo, useState } from "react";
import mermaid from "mermaid";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeRaw from "rehype-raw";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Check, Copy, ExternalLink, Image as ImageIcon } from "lucide-react";
import { preprocessNotesMarkdown } from "../lib/mathMarkdown";

export function sanitizeMermaidClient(src) {
  const cleaned = String(src || "").trim();
  const lines = cleaned.split(/\r?\n/);
  const first = lines.find((l) => l.trim() && !l.trim().startsWith("%%"))?.trim() || "";
  if (!first.startsWith("flowchart") && !first.startsWith("graph")) return cleaned;
  return lines
    .map((raw) => {
      let line = raw.replace(/,\s*$/, "");
      line = line.replace(/\|([^|\n]+)\|/g, (_, inner) => {
        const t = inner.trim().replace(/^"|"$/g, "").replace(/"/g, "'");
        return `|"${t}"|`;
      });
      line = line.replace(/\b([A-Za-z_][A-Za-z0-9_-]*)\[([^\]\n]+)\]/g, (full, id, inner) => {
        const t = inner.trim();
        if (!t || ['"', "[", "(", "/", "\\", "{"].includes(t[0])) return full;
        if (/[():,'&#]/.test(t)) return `${id}["${t.replace(/"/g, "'")}"]`;
        return full;
      });
      return line;
    })
    .join("\n");
}

export function MermaidBlock({ code }) {
  const uid = useId().replace(/:/g, "_");
  const [svg, setSvg] = useState("");
  const [renderError, setRenderError] = useState("");
  const [showSource, setShowSource] = useState(false);

  const safeCode = useMemo(() => sanitizeMermaidClient(code), [code]);

  useEffect(() => {
    let cancelled = false;
    const isDark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: isDark ? "dark" : "default",
      flowchart: { htmlLabels: false },
    });

    mermaid
      .render(`lv_mermaid_${uid}`, safeCode)
      .then((res) => {
        if (!cancelled) {
          setSvg(res.svg || "");
          setRenderError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSvg("");
          setRenderError(err?.message || "Invalid diagram syntax");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [safeCode, uid]);

  return (
    <div className="my-4 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-mono">
        <span className="font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
          Mermaid Diagram
        </span>
        <button
          type="button"
          onClick={() => setShowSource((v) => !v)}
          className="px-2 py-0.5 rounded font-sans text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
        >
          {showSource ? "View Diagram" : "View Source"}
        </button>
      </div>
      {showSource || renderError || !svg ? (
        <div className="p-4 space-y-2">
          {renderError && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 px-2.5 py-1.5 rounded-lg">
              Diagram preview unavailable ({renderError}). Showing source:
            </div>
          )}
          <pre className="overflow-x-auto text-[12px] font-mono leading-relaxed text-slate-800 dark:text-slate-200">
            <code>{safeCode}</code>
          </pre>
        </div>
      ) : (
        <div
          className="p-4 overflow-x-auto flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      )}
    </div>
  );
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3.5 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700/80 bg-slate-900 text-slate-100 shadow-md">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-slate-800/90 border-b border-slate-700/80 text-[11px] text-slate-300 font-mono">
        <span className="font-semibold uppercase tracking-wider text-indigo-300">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-sans text-slate-300 hover:text-white hover:bg-slate-700 transition"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 font-medium">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[12px] font-mono leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ImageBlock({ alt, src }) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div className="my-3 p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-center text-xs text-slate-500 flex flex-col items-center gap-1.5">
        <ImageIcon className="w-6 h-6 text-slate-400" />
        <span>Image unavailable: {alt || "Embedded Image"}</span>
      </div>
    );
  }

  return (
    <figure className="my-4 flex flex-col items-center">
      <div className="relative group max-w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950 shadow-md">
        <img
          src={src}
          alt={alt || "Lecture Graphic"}
          onError={() => setHasError(true)}
          className="max-h-[500px] w-auto max-w-full object-contain mx-auto transition-transform duration-200"
          loading="lazy"
        />
      </div>
      {alt && (
        <figcaption className="mt-1.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 italic">
          {alt}
        </figcaption>
      )}
    </figure>
  );
}

class MarkdownErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps) {
    if (prevProps.content !== this.props.content && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="whitespace-pre-wrap text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200">
          {this.props.content}
        </div>
      );
    }
    return this.props.children;
  }
}

const markdownComponents = {
  h1: ({ children }) => (
    <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-5 mb-2 pb-1.5 border-b border-slate-200 dark:border-slate-800 tracking-tight">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-base sm:text-lg font-bold text-indigo-900 dark:text-indigo-300 mt-4 mb-1.5 tracking-tight">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mt-3 mb-1">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 mt-2.5 mb-1">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="text-slate-800 dark:text-slate-200 leading-relaxed font-normal my-2">
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong className="font-extrabold text-slate-900 dark:text-white">{children}</strong>
  ),
  em: ({ children }) => (
    <em className="italic text-slate-800 dark:text-slate-200">{children}</em>
  ),
  del: ({ children }) => (
    <s className="line-through text-slate-400 dark:text-slate-500">{children}</s>
  ),
  mark: ({ children }) => (
    <mark className="px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-500/30 text-amber-950 dark:text-amber-200 font-semibold">
      {children}
    </mark>
  ),
  u: ({ children }) => (
    <u className="underline decoration-indigo-500 underline-offset-2">{children}</u>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3 p-3.5 rounded-r-xl border-l-4 border-indigo-600 dark:border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/40 text-slate-800 dark:text-indigo-200 text-xs sm:text-sm font-medium shadow-xs">
      {children}
    </blockquote>
  ),
  ul: ({ children }) => (
    <ul className="my-2 space-y-1.5 pl-5 list-disc marker:text-indigo-600 dark:marker:text-indigo-400">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 space-y-1.5 pl-5 list-decimal marker:text-indigo-600 dark:marker:text-indigo-400 font-medium">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="text-slate-800 dark:text-slate-200 leading-normal">{children}</li>
  ),
  hr: () => <hr className="my-4 border-slate-200 dark:border-slate-800" />,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline inline-flex items-center gap-0.5"
    >
      {children}
      <ExternalLink className="w-3 h-3 inline" />
    </a>
  ),
  img: ({ alt, src }) => <ImageBlock alt={alt} src={src} />,
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs">
      <table className="w-full text-left text-xs sm:text-sm border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white border-b border-slate-300 dark:border-slate-700">
      {children}
    </thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900/60">
      {children}
    </tbody>
  ),
  tr: ({ children }) => (
    <tr className="even:bg-slate-50/60 dark:even:bg-slate-800/30">{children}</tr>
  ),
  th: ({ children }) => <th className="px-4 py-2.5 font-bold">{children}</th>,
  td: ({ children }) => (
    <td className="px-4 py-2 text-slate-800 dark:text-slate-200">{children}</td>
  ),
  pre: ({ children }) => {
    const child = Array.isArray(children) ? children[0] : children;
    if (child && typeof child === "object" && child.props) {
      const className = child.props.className || "";
      const match = /language-([\w-]+)/.exec(className);
      const lang = match ? match[1].toLowerCase() : "";
      const rawCode = String(child.props.children || "").replace(/\n$/, "");
      if (lang === "mermaid") {
        return <MermaidBlock code={rawCode} />;
      }
      return <CodeBlock language={match ? match[1] : ""} code={rawCode} />;
    }
    return <pre className="p-4 overflow-x-auto text-xs font-mono">{children}</pre>;
  },
  code: ({ className, children, ...props }) => {
    // If inside a block element or math-rendered span, keep clean inline code style
    if (className && className.includes("language-")) {
      return (
        <code className={className} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60"
        {...props}
      >
        {children}
      </code>
    );
  },
};

export function renderInlineText(text) {
  if (!text) return null;
  const processed = preprocessNotesMarkdown(String(text));
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeRaw, [rehypeKatex, { throwOnError: false, strict: false }]]}
      components={{
        ...markdownComponents,
        p: ({ children }) => <>{children}</>,
      }}
    >
      {processed}
    </ReactMarkdown>
  );
}

export default function MarkdownRenderer({ content = "" }) {
  const processedContent = useMemo(
    () => preprocessNotesMarkdown(content),
    [content]
  );

  if (!processedContent) return null;

  return (
    <MarkdownErrorBoundary content={content}>
      <div className="learnview-markdown space-y-2.5 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200">
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[
            rehypeRaw,
            [rehypeKatex, { throwOnError: false, strict: false }],
          ]}
          components={markdownComponents}
        >
          {processedContent}
        </ReactMarkdown>
      </div>
    </MarkdownErrorBoundary>
  );
}
