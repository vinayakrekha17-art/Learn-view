/**
 * Math & Markdown Preprocessor for LearnView Notes
 * Preserves LaTeX backslashes, normalizes Gemini math delimiters ($...$, $$...$$, \(...\), \[...\]),
 * protects fenced/inline code blocks, and avoids false-positive parsing on ordinary currency amounts.
 */

const LATEX_ENV_NAMES =
  "equation\\*?|align\\*?|gather\\*?|multline\\*?|bmatrix|pmatrix|vmatrix|matrix|smallmatrix|cases|array";

function isLikelyCurrencySpan(innerText) {
  const trimmed = innerText.trim();
  if (!trimmed) return true;

  // Contains explicit LaTeX or math operators -> definitely math, not currency
  if (/[\\^_=<>+*{}\[\]]/.test(trimmed)) return false;

  // Patterns like "50 and the textbook costs 100" or "50 per month" (digits + prose words)
  if (/^\d[\d,]*(?:\.\d+)?(?:\s+[a-zA-Z]{2,})+/.test(trimmed)) {
    return true;
  }

  return false;
}

function normalizeInlineDollarsOnLine(line) {
  if (!line || !line.includes("$")) return line;

  // Mask $$...$$ on a single line so inline scan skips display delimiters
  const displayMasks = [];
  const maskedLine = line.replace(/(?<!\\)\$\$([\s\S]*?)(?<!\\)\$\$/g, (full, inner) => {
    const token = `\u0001DMATH_${displayMasks.length}\u0001`;
    displayMasks.push(`$$${inner.trim()}$$`);
    return token;
  });

  // Tokenize single unescaped $ pairs on this line
  let out = "";
  let idx = 0;
  while (idx < maskedLine.length) {
    const ch = maskedLine[idx];
    if (ch === "\\" && maskedLine[idx + 1] === "$") {
      out += "\\$";
      idx += 2;
      continue;
    }

    if (ch !== "$") {
      out += ch;
      idx += 1;
      continue;
    }

    // Found an unescaped '$'. Look for next unescaped '$' on the same line.
    let closeIdx = -1;
    for (let j = idx + 1; j < maskedLine.length; j++) {
      if (maskedLine[j] === "\\" && maskedLine[j + 1] === "$") {
        j += 1;
        continue;
      }
      if (maskedLine[j] === "$") {
        closeIdx = j;
        break;
      }
    }

    if (closeIdx === -1) {
      // Unpaired '$' (e.g. "$50") -> escape so remark-math won't misparse
      out += "\\$";
      idx += 1;
      continue;
    }

    const inner = maskedLine.slice(idx + 1, closeIdx);
    const trimmedInner = inner.trim();

    if (!trimmedInner || isLikelyCurrencySpan(inner)) {
      // Treat as literal currency/text
      out += `\\$${inner}`;
      // Do NOT advance past closeIdx if closeIdx starts another currency like "$100"
      idx = closeIdx;
      continue;
    }

    out += `$${trimmedInner}$`;
    idx = closeIdx + 1;
  }

  return out.replace(/\u0001DMATH_(\d+)\u0001/g, (_, i) => displayMasks[Number(i)]);
}

function processProseSegment(segment) {
  if (!segment) return segment;

  let text = segment;

  // 1. Convert \[ ... \] block delimiters to $$ ... $$ blocks
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => {
    const cleaned = String(inner || "").trim();
    return cleaned ? `\n\n$$\n${cleaned}\n$$\n\n` : "";
  });

  // 2. Convert \( ... \) inline delimiters to $ ... $
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => {
    const cleaned = String(inner || "").trim();
    return cleaned ? `$${cleaned}$` : "";
  });

  // 3. Wrap standalone \begin{env}...\end{env} blocks if not already inside $$...$$
  const envRegex = new RegExp(
    `(\\\\begin\\{(?:${LATEX_ENV_NAMES})\\}[\\s\\S]*?\\\\end\\{(?:${LATEX_ENV_NAMES})\\})`,
    "g"
  );
  text = text.replace(envRegex, (match, envBlock, offset, fullStr) => {
    const before = fullStr.slice(Math.max(0, offset - 6), offset);
    if (/\$\$\s*$/.test(before) || /\$\s*$/.test(before)) {
      return match;
    }
    return `\n\n$$\n${envBlock.trim()}\n$$\n\n`;
  });

  // 4. Mask multi-line $$ ... $$ blocks before per-line single-$ currency handling
  const blockMathMasks = [];
  text = text.replace(/(?<!\\)\$\$([\s\S]*?)(?<!\\)\$\$/g, (_, inner) => {
    const token = `\u0002BMATH_${blockMathMasks.length}\u0002`;
    const trimmed = String(inner || "").trim();
    blockMathMasks.push(`\n\n$$\n${trimmed}\n$$\n\n`);
    return token;
  });

  // 5. Normalize inline $...$ vs currency per line and support ==highlight==
  const lines = text.split("\n").map((line) => {
    let processed = normalizeInlineDollarsOnLine(line);
    processed = processed.replace(/==([^=\n]+)==/g, "<mark>$1</mark>");
    return processed;
  });

  text = lines.join("\n");

  // 6. Restore multi-line $$...$$ display blocks
  text = text.replace(/\u0002BMATH_(\d+)\u0002/g, (_, i) => blockMathMasks[Number(i)]);

  // Collapse excessive blank lines created by block spacing
  return text.replace(/\n{3,}/g, "\n\n");
}

/**
 * Normalizes Gemini Markdown + LaTeX while leaving fenced code blocks and inline code untouched.
 */
export function preprocessNotesMarkdown(rawContent = "") {
  if (!rawContent || typeof rawContent !== "string") return "";

  const normalized = rawContent.replace(/\r\n/g, "\n");

  // Split by fenced code blocks (```...```) so code is never touched
  const fenceParts = normalized.split(/(```[\s\S]*?```)/g);

  return fenceParts
    .map((part) => {
      if (part.startsWith("```") && part.endsWith("```")) {
        return part;
      }

      // Split non-fenced prose by inline code (`...`)
      const inlineCodeParts = part.split(/(`[^`\n]+`)/g);
      return inlineCodeParts
        .map((subPart) => {
          if (subPart.startsWith("`") && subPart.endsWith("`") && subPart.length >= 2) {
            return subPart;
          }
          return processProseSegment(subPart);
        })
        .join("");
    })
    .join("");
}
