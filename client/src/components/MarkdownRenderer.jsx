import { useState } from "react";
import { Check, Copy, ExternalLink, Image as ImageIcon } from "lucide-react";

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

function TableBlock({ rows }) {
  if (!rows || rows.length === 0) return null;
  const headerRow = rows[0];
  const bodyRows = rows.slice(1);

  return (
    <div className="my-4 overflow-x-auto rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs">
      <table className="w-full text-left text-xs sm:text-sm border-collapse">
        <thead className="bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white border-b border-slate-300 dark:border-slate-700">
          <tr>
            {headerRow.map((cell, idx) => (
              <th key={idx} className="px-4 py-2.5 font-bold">
                {renderInlineText(cell.trim())}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900/60">
          {bodyRows.map((row, rIdx) => (
            <tr
              key={rIdx}
              className={rIdx % 2 === 0 ? "bg-transparent" : "bg-slate-50/60 dark:bg-slate-800/30"}
            >
              {row.map((cell, cIdx) => (
                <td key={cIdx} className="px-4 py-2 text-slate-800 dark:text-slate-200">
                  {renderInlineText(cell.trim())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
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

export function renderInlineText(text) {
  if (!text) return null;

  const parts = [];
  let remaining = text;
  let keyIdx = 0;

  while (remaining.length > 0) {
    // 1. Inline Image: ![alt](url)
    const imgMatch = remaining.match(/^!\[([^\]]*)\]\(([^)]+)\)/);
    if (imgMatch) {
      parts.push(
        <span key={keyIdx++} className="block my-2">
          <ImageBlock alt={imgMatch[1]} src={imgMatch[2]} />
        </span>
      );
      remaining = remaining.slice(imgMatch[0].length);
      continue;
    }

    // 2. Inline Code `code`
    const codeMatch = remaining.match(/^`([^`]+)`/);
    if (codeMatch) {
      parts.push(
        <code
          key={keyIdx++}
          className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60"
        >
          {codeMatch[1]}
        </code>
      );
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    // 3. Highlight <mark>text</mark> or ==text==
    const markMatch =
      remaining.match(/^<mark>([\s\S]*?)<\/mark>/i) ||
      remaining.match(/^==([^=]+)==/);
    if (markMatch) {
      parts.push(
        <mark
          key={keyIdx++}
          className="px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-500/30 text-amber-950 dark:text-amber-200 font-semibold"
        >
          {markMatch[1]}
        </mark>
      );
      remaining = remaining.slice(markMatch[0].length);
      continue;
    }

    // 4. Bold **text**
    const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/);
    if (boldMatch) {
      parts.push(
        <strong key={keyIdx++} className="font-extrabold text-slate-900 dark:text-white">
          {boldMatch[1]}
        </strong>
      );
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // 5. Italic *text* or _text_
    const italicMatch = remaining.match(/^(\*|_)([^*_]+)\1/);
    if (italicMatch) {
      parts.push(
        <em key={keyIdx++} className="italic text-slate-800 dark:text-slate-200">
          {italicMatch[2]}
        </em>
      );
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // 6. Underline <u>text</u>
    const underlineMatch = remaining.match(/^<u>([\s\S]*?)<\/u>/i);
    if (underlineMatch) {
      parts.push(
        <u key={keyIdx++} className="underline decoration-indigo-500 underline-offset-2">
          {underlineMatch[1]}
        </u>
      );
      remaining = remaining.slice(underlineMatch[0].length);
      continue;
    }

    // 7. Strikethrough ~~text~~
    const strikeMatch = remaining.match(/^~~([^~]+)~~/);
    if (strikeMatch) {
      parts.push(
        <s key={keyIdx++} className="line-through text-slate-400 dark:text-slate-500">
          {strikeMatch[1]}
        </s>
      );
      remaining = remaining.slice(strikeMatch[0].length);
      continue;
    }

    // 8. Markdown Link: [label](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      parts.push(
        <a
          key={keyIdx++}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline inline-flex items-center gap-0.5"
        >
          {linkMatch[1]}
          <ExternalLink className="w-3 h-3 inline" />
        </a>
      );
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    // Next match delimiter
    const nextSpecial = remaining.search(/[`*!_~<=[]/);
    if (nextSpecial === -1) {
      parts.push(remaining);
      break;
    } else if (nextSpecial === 0) {
      parts.push(remaining[0]);
      remaining = remaining.slice(1);
    } else {
      parts.push(remaining.slice(0, nextSpecial));
      remaining = remaining.slice(nextSpecial);
    }
  }

  return parts;
}

export default function MarkdownRenderer({ content = "" }) {
  if (!content) return null;

  const lines = String(content).replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 1. Fenced Code Block
    const codeFence = line.match(/^```(\w*)/);
    if (codeFence) {
      const language = codeFence[1] || "";
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({
        type: "code",
        language,
        code: codeLines.join("\n"),
      });
      continue;
    }

    // 2. Standalone Markdown Image on its own line: ![alt](src)
    const imgMatch = line.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      blocks.push({
        type: "image",
        alt: imgMatch[1],
        src: imgMatch[2],
      });
      i++;
      continue;
    }

    // 3. Headings (#, ##, ###, ####)
    if (line.startsWith("#### ")) {
      blocks.push({ type: "h4", text: line.slice(5) });
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push({ type: "h3", text: line.slice(4) });
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push({ type: "h2", text: line.slice(3) });
      i++;
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push({ type: "h1", text: line.slice(2) });
      i++;
      continue;
    }

    // 4. Blockquote
    if (line.startsWith("> ")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].startsWith("> ")) {
        quoteLines.push(lines[i].slice(2));
        i++;
      }
      blocks.push({ type: "quote", text: quoteLines.join("\n") });
      continue;
    }

    // 5. Markdown Table (contains | and header divider |---|)
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }
      if (tableLines.length >= 2) {
        // Parse rows and skip divider line (e.g. |---|---|)
        const parsedRows = tableLines
          .filter((tLine) => !/^[\|\s\-:]+$/.test(tLine))
          .map((tLine) =>
            tLine
              .slice(1, -1)
              .split("|")
              .map((cell) => cell.trim())
          );
        if (parsedRows.length > 0) {
          blocks.push({ type: "table", rows: parsedRows });
          continue;
        }
      }
    }

    // 6. Bullet List item (- or *)
    if (/^[\*\-]\s+/.test(line)) {
      const listItems = [];
      while (i < lines.length && /^[\*\-]\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^[\*\-]\s+/, ""));
        i++;
      }
      blocks.push({ type: "bullet_list", items: listItems });
      continue;
    }

    // 7. Numbered List item (1. )
    if (/^\d+\.\s+/.test(line)) {
      const listItems = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "numbered_list", items: listItems });
      continue;
    }

    // 8. Horizontal Rule
    if (/^(\-\-\-|\*\*\*|___)$/.test(line.trim())) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // 9. Empty line
    if (!line.trim()) {
      i++;
      continue;
    }

    // 10. Regular paragraph
    const pLines = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith("#") &&
      !lines[i].startsWith("```") &&
      !lines[i].startsWith("> ") &&
      !lines[i].trim().startsWith("|") &&
      !/^[\*\-]\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i]) &&
      !lines[i].trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/)
    ) {
      pLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: "p", text: pLines.join(" ") });
  }

  return (
    <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case "code":
            return <CodeBlock key={idx} language={block.language} code={block.code} />;

          case "image":
            return <ImageBlock key={idx} alt={block.alt} src={block.src} />;

          case "table":
            return <TableBlock key={idx} rows={block.rows} />;

          case "h1":
            return (
              <h1
                key={idx}
                className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-5 mb-2 pb-1.5 border-b border-slate-200 dark:border-slate-800 tracking-tight"
              >
                {renderInlineText(block.text)}
              </h1>
            );

          case "h2":
            return (
              <h2
                key={idx}
                className="text-base sm:text-lg font-bold text-indigo-900 dark:text-indigo-300 mt-4 mb-1.5 tracking-tight flex items-center gap-1.5"
              >
                {renderInlineText(block.text)}
              </h2>
            );

          case "h3":
            return (
              <h3
                key={idx}
                className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mt-3 mb-1"
              >
                {renderInlineText(block.text)}
              </h3>
            );

          case "h4":
            return (
              <h4
                key={idx}
                className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-800 dark:text-slate-300 mt-2.5 mb-1"
              >
                {renderInlineText(block.text)}
              </h4>
            );

          case "quote":
            return (
              <blockquote
                key={idx}
                className="my-3 p-3.5 rounded-r-xl border-l-4 border-indigo-600 dark:border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/40 text-slate-800 dark:text-indigo-200 text-xs sm:text-sm font-medium shadow-xs"
              >
                {renderInlineText(block.text)}
              </blockquote>
            );

          case "bullet_list":
            return (
              <ul
                key={idx}
                className="my-2 space-y-1.5 pl-5 list-disc marker:text-indigo-600 dark:marker:text-indigo-400"
              >
                {block.items.map((item, liIdx) => (
                  <li key={liIdx} className="text-slate-800 dark:text-slate-200 leading-normal">
                    {renderInlineText(item)}
                  </li>
                ))}
              </ul>
            );

          case "numbered_list":
            return (
              <ol
                key={idx}
                className="my-2 space-y-1.5 pl-5 list-decimal marker:text-indigo-600 dark:marker:text-indigo-400 font-medium"
              >
                {block.items.map((item, liIdx) => (
                  <li key={liIdx} className="text-slate-800 dark:text-slate-200 leading-normal">
                    {renderInlineText(item)}
                  </li>
                ))}
              </ol>
            );

          case "hr":
            return (
              <hr
                key={idx}
                className="my-4 border-slate-200 dark:border-slate-800"
              />
            );

          case "p":
          default:
            return (
              <p
                key={idx}
                className="text-slate-800 dark:text-slate-200 leading-relaxed font-normal"
              >
                {renderInlineText(block.text)}
              </p>
            );
        }
      })}
    </div>
  );
}
