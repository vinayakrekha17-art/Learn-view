import jsPDF from "jspdf";
import html2canvas from "html2canvas";

export async function generateAcademicPdf({
  title = "Lecture Notes",
  subject = "General",
  author = "Academic Instructor",
  date = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }),
  content = "",
  docType = "Video Lecture Notes",
  filename = "lecture-notes",
}) {
  if (!content || !content.trim()) return;

  // 1. Parse markdown lines into structured semantic blocks
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const rawBlocks = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i++;
      continue;
    }

    // Code block
    if (line.startsWith("```")) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      const codeText = codeLines.join("\n").trim();
      if (codeText) {
        rawBlocks.push({ type: "code", code: codeText });
      }
      continue;
    }

    // Markdown Image: ![alt](src)
    const imgMatch = line.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1] || "Lecture Graphic";
      const src = imgMatch[2];
      if (src) {
        rawBlocks.push({ type: "image", alt, src });
      }
      i++;
      continue;
    }

    // Headings
    if (line.startsWith("# ")) {
      rawBlocks.push({ type: "h1", text: line.slice(2).trim() });
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      rawBlocks.push({ type: "h2", text: line.slice(3).trim() });
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      rawBlocks.push({ type: "h3", text: line.slice(4).trim() });
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const qLines = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        qLines.push(lines[i].trim().slice(2).trim());
        i++;
      }
      const qText = qLines.join(" ").trim();
      if (qText) {
        rawBlocks.push({ type: "quote", text: qText });
      }
      continue;
    }

    // Markdown Table
    if (line.startsWith("|") && line.endsWith("|")) {
      const tLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tLines.push(lines[i].trim());
        i++;
      }
      if (tLines.length >= 2) {
        const rows = tLines
          .filter((tl) => !/^[\|\s\-:]+$/.test(tl))
          .map((tl) =>
            tl
              .slice(1, -1)
              .split("|")
              .map((c) => c.trim())
          );
        if (rows.length > 0) {
          rawBlocks.push({ type: "table", rows });
          continue;
        }
      }
    }

    // Bullet List
    if (/^[\*\-]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[\*\-]\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^[\*\-]\s+/, "").trim();
        if (itemText) items.push(itemText);
        i++;
      }
      if (items.length > 0) {
        rawBlocks.push({ type: "bullet_list", items });
      }
      continue;
    }

    // Numbered List
    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const itemText = lines[i].trim().replace(/^\d+\.\s+/, "").trim();
        if (itemText) items.push(itemText);
        i++;
      }
      if (items.length > 0) {
        rawBlocks.push({ type: "numbered_list", items });
      }
      continue;
    }

    // Horizontal Rule
    if (/^(\-\-\-|\*\*\*|___)$/.test(line)) {
      rawBlocks.push({ type: "hr" });
      i++;
      continue;
    }

    // Paragraph
    const pLines = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith("> ") &&
      !lines[i].trim().startsWith("|") &&
      !/^[\*\-]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().match(/^!\[(.*?)\]\((.*?)\)$/)
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    const pText = pLines.join(" ").trim();
    if (pText) {
      rawBlocks.push({ type: "p", text: pText });
    }
  }

  // 2. Filter out orphan or empty section headings (headings with no content before next heading/EOF)
  const blocks = [];
  for (let b = 0; b < rawBlocks.length; b++) {
    const cur = rawBlocks[b];
    if (cur.type === "h1" || cur.type === "h2" || cur.type === "h3") {
      let hasContent = false;
      for (let next = b + 1; next < rawBlocks.length; next++) {
        const nxt = rawBlocks[next];
        if (nxt.type === "h1" || nxt.type === "h2" || nxt.type === "h3") {
          break;
        }
        if (nxt.type !== "hr") {
          hasContent = true;
          break;
        }
      }
      if (!hasContent) {
        continue; // Skip empty heading
      }
    }
    blocks.push(cur);
  }

  if (blocks.length === 0) return;

  // 3. Render Blocks into HTML elements with exact typography & spacing
  const renderBlockHtml = (block) => {
    switch (block.type) {
      case "h1":
        return `<h1 style="color:#0F172A;font-size:18px;font-weight:800;margin:24px 0 10px 0;padding-bottom:6px;border-bottom:2px solid #E2E8F0;letter-spacing:-0.02em;">${formatInline(block.text)}</h1>`;
      case "h2":
        return `<h2 style="color:#4338CA;font-size:14px;font-weight:700;margin:20px 0 8px 0;letter-spacing:-0.01em;">${formatInline(block.text)}</h2>`;
      case "h3":
        return `<h3 style="color:#1E293B;font-size:12px;font-weight:700;margin:14px 0 6px 0;">${formatInline(block.text)}</h3>`;
      case "quote":
        return `<div style="border-left:4px solid #6366F1;background:#EEF2FF;color:#3730A3;font-size:11px;font-style:italic;padding:10px 14px;border-radius:0 8px 8px 0;margin:12px 0;line-height:1.6;">${formatInline(block.text)}</div>`;
      case "code":
        return `<div style="background:#0F172A;color:#E2E8F0;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:10px;line-height:1.55;padding:12px 16px;border-radius:8px;margin:12px 0;border:1px solid #334155;"><pre style="margin:0;white-space:pre-wrap;word-break:break-word;"><code>${escapeHtml(block.code)}</code></pre></div>`;
      case "image":
        return `<div style="margin:16px 0;text-align:center;"><img src="${block.src}" alt="${escapeHtml(block.alt)}" style="max-width:85%;max-height:300px;object-fit:contain;border-radius:8px;border:1px solid #CBD5E1;box-shadow:0 2px 4px rgba(0,0,0,0.05);" />${block.alt ? `<div style="font-size:9.5px;color:#64748B;font-style:italic;margin-top:5px;">Figure: ${escapeHtml(block.alt)}</div>` : ""}</div>`;
      case "table":
        return `<table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:10.5px;border:1px solid #CBD5E1;"><thead style="background:#F1F5F9;color:#0F172A;"><tr>${block.rows[0].map((c) => `<th style="border:1px solid #CBD5E1;padding:6px 8px;text-align:left;font-weight:700;">${formatInline(c)}</th>`).join("")}</tr></thead><tbody>${block.rows.slice(1).map((r, rIdx) => `<tr style="background:${rIdx % 2 === 0 ? "#FFFFFF" : "#F8FAFC"};">${r.map((c) => `<td style="border:1px solid #CBD5E1;padding:6px 8px;color:#334155;">${formatInline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
      case "bullet_list":
        return `<ul style="margin:6px 0 10px 0;padding-left:20px;color:#334155;font-size:11px;line-height:1.6;">${block.items.map((it) => `<li style="margin-bottom:4px;color:#1E293B;">${formatInline(it)}</li>`).join("")}</ul>`;
      case "numbered_list":
        return `<ol style="margin:6px 0 10px 0;padding-left:20px;color:#334155;font-size:11px;line-height:1.6;">${block.items.map((it) => `<li style="margin-bottom:4px;color:#1E293B;">${formatInline(it)}</li>`).join("")}</ol>`;
      case "hr":
        return `<hr style="border:0;border-top:1px solid #E2E8F0;margin:16px 0;" />`;
      case "p":
      default:
        return `<p style="color:#1E293B;font-size:11px;line-height:1.6;margin:6px 0;">${formatInline(block.text)}</p>`;
    }
  };

  // Estimate block heights to prevent orphan headings and cleanly paginate
  const estimateHeight = (b) => {
    switch (b.type) {
      case "h1":
        return 65;
      case "h2":
        return 50;
      case "h3":
        return 38;
      case "quote":
        return Math.ceil(b.text.length / 80) * 20 + 26;
      case "code":
        return b.code.split("\n").length * 16 + 32;
      case "image":
        return 260;
      case "table":
        return b.rows.length * 28 + 20;
      case "bullet_list":
      case "numbered_list":
        return b.items.length * 24 + 16;
      case "hr":
        return 20;
      case "p":
      default:
        return Math.ceil(b.text.length / 85) * 18 + 12;
    }
  };

  // 4. Distribute blocks across clean A4 pages (794px width x 1123px height at 96 DPI)
  const PAGE_USABLE_HEIGHT_P1 = 820; // Page 1 has top title banner & metadata card
  const PAGE_USABLE_HEIGHT_PN = 960; // Subsequent pages have compact running header

  const pages = [[]];
  let curPageHeight = 0;
  let curMaxHeight = PAGE_USABLE_HEIGHT_P1;

  for (let b = 0; b < blocks.length; b++) {
    const block = blocks[b];
    const bHeight = estimateHeight(block);

    // Orphan prevention: if it's a heading, ensure at least 90px remains on the page
    const isHeading = block.type === "h1" || block.type === "h2" || block.type === "h3";
    const requiredRoom = isHeading ? bHeight + 60 : bHeight;

    if (curPageHeight + requiredRoom > curMaxHeight && pages[pages.length - 1].length > 0) {
      // Start a new page
      pages.push([]);
      curPageHeight = 0;
      curMaxHeight = PAGE_USABLE_HEIGHT_PN;
    }

    pages[pages.length - 1].push(block);
    curPageHeight += bHeight;
  }

  // 5. Mount offscreen page containers and capture with high-resolution canvas
  const offscreenWrapper = document.createElement("div");
  offscreenWrapper.style.position = "absolute";
  offscreenWrapper.style.left = "-9999px";
  offscreenWrapper.style.top = "0";
  offscreenWrapper.style.width = "794px";
  document.body.appendChild(offscreenWrapper);

  try {
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
    });

    const pdfWidth = pdf.internal.pageSize.getWidth(); // 595.28 pt
    const pdfHeight = pdf.internal.pageSize.getHeight(); // 841.89 pt
    const totalPages = pages.length;

    for (let pIdx = 0; pIdx < totalPages; pIdx++) {
      const pageBlocks = pages[pIdx];
      const isFirstPage = pIdx === 0;

      const pageEl = document.createElement("div");
      pageEl.style.width = "794px";
      pageEl.style.height = "1123px";
      pageEl.style.maxHeight = "1123px";
      pageEl.style.background = "#FFFFFF";
      pageEl.style.color = "#0F172A";
      pageEl.style.fontFamily =
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Inter", "Noto Sans", "Noto Sans Kannada", "Segoe UI Symbol", sans-serif';
      pageEl.style.padding = "44px 50px";
      pageEl.style.boxSizing = "border-box";
      pageEl.style.display = "flex";
      pageEl.style.flexDirection = "column";
      pageEl.style.justifyContent = "space-between";
      pageEl.style.overflow = "hidden";
      pageEl.style.webkitFontSmoothing = "antialiased";

      // Top Header
      let headerHtml = "";
      if (isFirstPage) {
        headerHtml = `
          <div>
            <!-- Top University Banner Header -->
            <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #4F46E5;padding-bottom:12px;margin-bottom:18px;">
              <div style="display:flex;align-items:center;gap:10px;">
                <div style="width:34px;height:34px;border-radius:10px;background:#4F46E5;color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:16px;">S</div>
                <div>
                  <div style="font-size:16px;font-weight:900;color:#0F172A;letter-spacing:-0.02em;line-height:1.1;">StudySense AI</div>
                  <div style="font-size:9px;font-weight:700;color:#6366F1;text-transform:uppercase;letter-spacing:0.08em;">Academic Learning Assistant</div>
                </div>
              </div>
              <div style="text-align:right;">
                <span style="display:inline-block;padding:4px 10px;border-radius:6px;background:#EEF2FF;color:#4338CA;font-size:10px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;border:1px solid #C7D2FE;">${escapeHtml(docType)}</span>
              </div>
            </div>

            <!-- Metadata Card -->
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px 18px;margin-bottom:20px;">
              <h1 style="font-size:16px;font-weight:800;color:#0F172A;margin:0 0 10px 0;line-height:1.3;letter-spacing:-0.01em;">${escapeHtml(title)}</h1>
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;border-top:1px solid #E2E8F0;padding-top:10px;font-size:10.5px;">
                <div>
                  <span style="color:#64748B;display:block;font-size:8.5px;text-transform:uppercase;font-weight:700;">Subject / Domain</span>
                  <span style="color:#0F172A;font-weight:700;">${escapeHtml(subject)}</span>
                </div>
                <div>
                  <span style="color:#64748B;display:block;font-size:8.5px;text-transform:uppercase;font-weight:700;">Instructor / Channel</span>
                  <span style="color:#0F172A;font-weight:700;">${escapeHtml(author)}</span>
                </div>
                <div>
                  <span style="color:#64748B;display:block;font-size:8.5px;text-transform:uppercase;font-weight:700;">Date Recorded</span>
                  <span style="color:#0F172A;font-weight:700;">${escapeHtml(date)}</span>
                </div>
              </div>
            </div>
          </div>
        `;
      } else {
        headerHtml = `
          <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #E2E8F0;padding-bottom:8px;margin-bottom:16px;font-size:9.5px;color:#64748B;">
            <span style="font-weight:700;color:#4F46E5;">StudySense AI • ${escapeHtml(docType)}</span>
            <span style="max-width:350px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)}</span>
          </div>
        `;
      }

      // Page Content Body
      const bodyHtml = `
        <div style="flex:1;overflow:hidden;">
          ${pageBlocks.map((b) => renderBlockHtml(b)).join("")}
        </div>
      `;

      // Running Footer on every page
      const footerHtml = `
        <div style="border-top:1px solid #E2E8F0;padding-top:8px;display:flex;align-items:center;justify-content:space-between;font-size:9px;color:#94A3B8;">
          <span>StudySense AI  •  ${escapeHtml(docType)}</span>
          <span>Page ${pIdx + 1} of ${totalPages}</span>
        </div>
      `;

      pageEl.innerHTML = headerHtml + bodyHtml + footerHtml;
      offscreenWrapper.appendChild(pageEl);

      // Pre-wait for any images inside pageEl to decode or load
      const imgs = Array.from(pageEl.querySelectorAll("img"));
      if (imgs.length > 0) {
        await Promise.all(
          imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((res) => {
              img.onload = () => res();
              img.onerror = () => {
                img.style.display = "none";
                res();
              };
              setTimeout(res, 3000); // safety fallback timeout
            });
          })
        );
      }

      // Render page element to crisp 2x Canvas
      const pageCanvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#FFFFFF",
        logging: false,
      });

      offscreenWrapper.removeChild(pageEl);

      if (pIdx > 0) pdf.addPage();
      const imgData = pageCanvas.toDataURL("image/jpeg", 0.95);
      pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight);
    }

    const safeName = (filename || title || "lecture-notes").replace(/[^a-z0-9-_ ]/gi, "").trim() || "lecture-notes";
    pdf.save(`${safeName}.pdf`);
  } finally {
    if (document.body.contains(offscreenWrapper)) {
      document.body.removeChild(offscreenWrapper);
    }
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatInline(str) {
  if (!str) return "";
  let out = escapeHtml(str);

  // Checkboxes [x] and [ ]
  out = out.replace(/\[x\]/gi, '<span style="color:#4F46E5;font-weight:bold;">☑</span> ');
  out = out.replace(/\[ \]/g, '<span style="color:#94A3B8;font-weight:bold;">☐</span> ');

  // Bold **text**
  out = out.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#0F172A;font-weight:700;">$1</strong>');

  // Italic *text*
  out = out.replace(/\*(.*?)\*/g, '<em style="color:#334155;font-style:italic;">$1</em>');

  // Underline <u>text</u>
  out = out.replace(/&lt;u&gt;(.*?)&lt;\/u&gt;/gi, '<u style="text-decoration:underline;text-underline-offset:2px;">$1</u>');

  // Strikethrough ~~text~~
  out = out.replace(/~~(.*?)~~/g, '<s style="color:#94A3B8;">$1</s>');

  // Highlight <mark>text</mark>
  out = out.replace(
    /&lt;mark&gt;(.*?)&lt;\/mark&gt;/gi,
    '<mark style="background:#FEF3C7;color:#92400E;padding:1px 4px;border-radius:4px;font-weight:600;">$1</mark>'
  );

  // Inline code `code`
  out = out.replace(
    /`(.*?)`/g,
    '<code style="background:#EEF2FF;color:#4338CA;font-family:ui-monospace,monospace;font-size:10px;padding:1px 4px;border-radius:4px;border:1px solid #C7D2FE;">$1</code>'
  );

  return out;
}
