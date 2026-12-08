import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";

const state = {
  currentNote: null,
  editMode: false,
  theme: "light",
  generating: false,
  allExpanded: true,
  showAnswers: false,
};

const els = {
  statusPill: document.getElementById("status-pill"),
  statusDetails: document.getElementById("status-details"),
  subjectInput: document.getElementById("subject-input"),
  unitInput: document.getElementById("unit-input"),
  topicInput: document.getElementById("topic-input"),
  levelSelect: document.getElementById("level-select"),
  depthSelect: document.getElementById("depth-select"),
  modelSelect: document.getElementById("model-select"),
  includeDiagrams: document.getElementById("include-diagrams"),
  includeImages: document.getElementById("include-images"),
  strictRag: document.getElementById("strict-rag"),
  generateBtn: document.getElementById("generate-btn"),
  progressBox: document.getElementById("progress-box"),
  progressText: document.getElementById("progress-text"),
  formError: document.getElementById("form-error"),
  docsList: document.getElementById("docs-list"),
  docUploadInput: document.getElementById("doc-upload-input"),
  savedNotesList: document.getElementById("saved-notes-list"),
  refreshNotesBtn: document.getElementById("refresh-notes-btn"),
  currentNoteMeta: document.getElementById("current-note-meta"),
  themeToggleBtn: document.getElementById("theme-toggle-btn"),
  collapseAllBtn: document.getElementById("collapse-all-btn"),
  copyNotesBtn: document.getElementById("copy-notes-btn"),
  editToggleBtn: document.getElementById("edit-toggle-btn"),
  saveEditsBtn: document.getElementById("save-edits-btn"),
  exportHtmlBtn: document.getElementById("export-html-btn"),
  exportPdfBtn: document.getElementById("export-pdf-btn"),
  emptyState: document.getElementById("empty-state"),
  notesDocument: document.getElementById("notes-document"),
};

function initMermaid(themeMode) {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    theme: themeMode === "dark" ? "dark" : "default",
    flowchart: { htmlLabels: false },
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatInlineText(raw) {
  let html = escapeHtml(raw);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  return html;
}

function showError(message) {
  if (!message) {
    els.formError.classList.add("hidden");
    els.formError.textContent = "";
    return;
  }
  els.formError.textContent = message;
  els.formError.classList.remove("hidden");
}

function setProgress(active, message = "") {
  state.generating = active;
  els.generateBtn.disabled = active;
  els.generateBtn.textContent = active ? "Generating Complete Notes..." : "Generate Complete Notes";
  if (active) {
    els.progressText.textContent = message;
    els.progressBox.classList.remove("hidden");
  } else {
    els.progressBox.classList.add("hidden");
  }
}

async function loadHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    if (data.geminiConfigured) {
      els.statusPill.textContent = "Ready";
      els.statusPill.className = "pill pill-ok";
    } else {
      els.statusPill.textContent = "Missing API Key";
      els.statusPill.className = "pill pill-warn";
    }
    els.statusDetails.innerHTML = `
      <span>RAG: <strong>${escapeHtml(data.ragBackend)}</strong> (${data.indexedChunks} chunks)</span>
      <span>Text: <code>${escapeHtml(data.textModel)}</code></span>
      <span>Image: <code>${escapeHtml(data.imageModel)}</code></span>
    `;
    renderDocsList(data.documents || []);
  } catch {
    els.statusPill.textContent = "Offline";
    els.statusPill.className = "pill pill-warn";
  }
}

function renderDocsList(docs) {
  if (!docs.length) {
    els.docsList.innerHTML = `<li class="muted">No .md/.txt files in docs/</li>`;
    return;
  }
  els.docsList.innerHTML = docs
    .map(
      (doc) => `
      <li>
        <span>${escapeHtml(doc.name)}</span>
        <span class="muted">${doc.chunks} chunks</span>
      </li>`
    )
    .join("");
}

async function loadSavedNotes() {
  try {
    const res = await fetch("/api/notes");
    const payload = await res.json();
    const items = payload.data || [];
    if (!items.length) {
      els.savedNotesList.innerHTML = `<li class="muted">No saved notes yet.</li>`;
      return;
    }
    els.savedNotesList.innerHTML = items
      .map((item) => {
        const isActive = state.currentNote?.id === item.id;
        return `
        <li class="saved-note-item ${isActive ? "active" : ""}" data-id="${escapeHtml(item.id)}">
          <div>
            <span class="saved-note-title">${escapeHtml(item.title)}</span>
            <span class="saved-note-sub">${escapeHtml(item.level)} · ${item.diagramCount} diagrams · ${item.imageCount} images</span>
          </div>
          <button class="btn btn-xs btn-ghost delete-note-btn" data-id="${escapeHtml(item.id)}" title="Delete note">✕</button>
        </li>`;
      })
      .join("");
  } catch {
    els.savedNotesList.innerHTML = `<li class="muted">Could not load saved notes.</li>`;
  }
}

async function openSavedNote(noteId) {
  try {
    const res = await fetch(`/api/notes/${encodeURIComponent(noteId)}`);
    const payload = await res.json();
    if (!res.ok || !payload.success) {
      throw new Error(payload.detail || "Failed to load note");
    }
    state.editMode = false;
    setCurrentNote(payload.data);
  } catch (err) {
    showError(err.message);
  }
}

async function deleteSavedNote(noteId) {
  try {
    await fetch(`/api/notes/${encodeURIComponent(noteId)}`, { method: "DELETE" });
    if (state.currentNote?.id === noteId) {
      state.currentNote = null;
      els.notesDocument.classList.add("hidden");
      els.emptyState.classList.remove("hidden");
      updateToolbarState();
    }
    await loadSavedNotes();
  } catch (err) {
    showError(err.message);
  }
}

function updateToolbarState() {
  const hasNote = Boolean(state.currentNote);
  els.collapseAllBtn.disabled = !hasNote || state.editMode;
  els.copyNotesBtn.disabled = !hasNote;
  els.editToggleBtn.disabled = !hasNote;
  els.exportHtmlBtn.disabled = !hasNote;
  els.exportPdfBtn.disabled = !hasNote;
  els.collapseAllBtn.textContent = state.allExpanded ? "Collapse All" : "Expand All";
  els.editToggleBtn.textContent = state.editMode ? "Cancel Edit" : "Edit Notes";
  els.saveEditsBtn.classList.toggle("hidden", !state.editMode);
  if (hasNote) {
    const unitLabel = state.currentNote.unit ? ` · ${state.currentNote.unit}` : "";
    els.currentNoteMeta.textContent = `${state.currentNote.subject || "General"}${unitLabel} · ${state.currentNote.level} · ID: ${state.currentNote.id}`;
  } else {
    els.currentNoteMeta.textContent = "No document loaded";
  }
}

function setCurrentNote(note) {
  state.currentNote = note;
  state.allExpanded = true;
  if (note.subject) els.subjectInput.value = note.subject;
  if (note.unit !== undefined) els.unitInput.value = note.unit || "";
  if (note.topic) els.topicInput.value = note.topic;
  if (note.level) els.levelSelect.value = note.level;

  els.emptyState.classList.add("hidden");
  els.notesDocument.classList.remove("hidden");
  updateToolbarState();
  renderNotesDocument();
  loadSavedNotes();
}

async function renderMermaidBlocks() {
  initMermaid(state.theme);
  const containers = els.notesDocument.querySelectorAll(".mermaid-diagram[data-source]");
  for (let i = 0; i < containers.length; i++) {
    const el = containers[i];
    const source = el.dataset.source;
    try {
      const renderId = `mermaid-svg-${Date.now()}-${i}`;
      const result = await mermaid.render(renderId, source);
      el.innerHTML = result.svg;
    } catch (err) {
      el.innerHTML = `<div class="visual-error"><span>Mermaid syntax error: ${escapeHtml(err?.message || "Could not render diagram.")}</span></div>`;
    }
  }
}

function renderMathInDocument() {
  if (typeof window.renderMathInElement === "function") {
    window.renderMathInElement(els.notesDocument, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true },
      ],
      throwOnError: false,
    });
  }
}

function renderSingleBlock(block, index, figCounterRef) {
  switch (block.type) {
    case "heading": {
      const tag = block.level === 3 ? "h3" : "h2";
      return `<${tag}>${formatInlineText(block.text)}</${tag}>`;
    }
    case "paragraph":
      return `<p>${formatInlineText(block.text)}</p>`;
    case "bullets":
      return `<ul>${(block.items || []).map((it) => `<li>${formatInlineText(it)}</li>`).join("")}</ul>`;
    case "numbered":
      return `<ol>${(block.items || []).map((it) => `<li>${formatInlineText(it)}</li>`).join("")}</ol>`;
    case "definition": {
      const kwHtml = (block.items || []).length
        ? `<div class="keyword-chips">${block.items.map((k) => `<span class="pill pill-neutral">${escapeHtml(k)}</span>`).join("")}</div>`
        : "";
      return `
        <div class="definition-card">
          <h4>Definition: ${escapeHtml(block.title || "Key Concept")}</h4>
          ${block.formalDefinition ? `<p><strong>Technical Definition:</strong> ${formatInlineText(block.formalDefinition)}</p>` : ""}
          ${block.text ? `<p><strong>In Simple Words:</strong> ${formatInlineText(block.text)}</p>` : ""}
          ${kwHtml}
        </div>`;
    }
    case "callout": {
      const variant = block.variant === "warning" ? "callout-warning" : block.variant === "exam" ? "callout-exam" : "";
      const itemsHtml = (block.items || []).length
        ? `<ul>${block.items.map((it) => `<li>${formatInlineText(it)}</li>`).join("")}</ul>`
        : "";
      return `
        <div class="callout-card ${variant}">
          <h4>${escapeHtml(block.title || "Important Note")}</h4>
          ${block.text ? `<p>${formatInlineText(block.text)}</p>` : ""}
          ${itemsHtml}
        </div>`;
    }
    case "code": {
      const lang = escapeHtml(block.language || "code");
      const caption = block.caption ? `<div class="visual-caption" style="padding:6px 12px;background:var(--surface-alt);margin:0;">${formatInlineText(block.caption)}</div>` : "";
      const outputHtml = block.expectedOutput
        ? `<div class="notes-code-output"><strong>Expected Output:</strong><br/>${escapeHtml(block.expectedOutput).replaceAll("\n", "<br/>")}</div>`
        : "";
      return `
        <div class="notes-code-block">
          <div class="notes-code-header">
            <span>${escapeHtml(block.title || lang)}</span>
            <span>${lang}</span>
          </div>
          <pre><code>${escapeHtml(block.text || "")}</code></pre>
          ${outputHtml}
          ${caption}
        </div>`;
    }
    case "table": {
      const headers = (block.headers || []).map((h) => `<th>${formatInlineText(h)}</th>`).join("");
      const rows = (block.rows || [])
        .map((row) => `<tr>${row.map((cell) => `<td>${formatInlineText(cell)}</td>`).join("")}</tr>`)
        .join("");
      return `
        <div class="notes-table-wrapper">
          <table>
            <thead><tr>${headers}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    }
    case "diagram": {
      figCounterRef.value += 1;
      const figNum = figCounterRef.value;
      const diagramBody =
        block.visualStatus === "ready" && block.mermaid
          ? `<div class="mermaid-diagram" id="diagram-box-${index}" data-source="${escapeHtml(block.mermaid)}"></div>`
          : `<div class="visual-error"><span>Diagram unavailable: ${escapeHtml(block.visualError || "Validation failed.")}</span></div>`;

      return `
        <figure class="visual-card" data-block-index="${index}">
          <div class="visual-card-header">
            <h4 class="visual-card-title">Figure ${figNum}: ${escapeHtml(block.title || "Technical Diagram")}</h4>
            <div class="visual-actions no-print">
              <button class="btn btn-xs btn-secondary regen-diagram-btn" data-index="${index}">Regenerate</button>
              <button class="btn btn-xs btn-secondary toggle-mermaid-btn" data-index="${index}">Edit Source</button>
              <button class="btn btn-xs btn-secondary dl-svg-btn" data-index="${index}" data-title="${escapeHtml(block.title || "diagram")}">SVG</button>
              <button class="btn btn-xs btn-secondary dl-diagram-png-btn" data-index="${index}" data-title="${escapeHtml(block.title || "diagram")}">PNG</button>
            </div>
          </div>
          ${diagramBody}
          <div class="mermaid-edit-wrap hidden no-print" id="mermaid-edit-wrap-${index}">
            <textarea class="mermaid-editor" id="mermaid-editor-${index}" rows="6">${escapeHtml(block.mermaid || "")}</textarea>
            <div style="margin-top:6px;display:flex;gap:8px;">
              <button class="btn btn-xs btn-primary apply-mermaid-btn" data-index="${index}">Apply &amp; Save Diagram</button>
            </div>
          </div>
          ${block.caption ? `<figcaption class="visual-caption">${formatInlineText(block.caption)}</figcaption>` : ""}
          ${block.explanation ? `<p class="visual-explanation">${formatInlineText(block.explanation)}</p>` : ""}
        </figure>`;
    }
    case "image": {
      figCounterRef.value += 1;
      const figNum = figCounterRef.value;
      const imgBody =
        block.visualStatus === "ready" && block.imageUrl
          ? `<div class="notes-image-wrap"><img src="${escapeHtml(block.imageUrl)}" alt="${escapeHtml(block.title || "Educational illustration")}" /></div>`
          : `<div class="visual-error">
              <span>Illustration unavailable: ${escapeHtml(block.visualError || "Provider unavailable.")}</span>
              <button class="btn btn-xs btn-primary regen-image-btn no-print" data-index="${index}">Retry Image</button>
            </div>`;

      return `
        <figure class="visual-card" data-block-index="${index}">
          <div class="visual-card-header">
            <h4 class="visual-card-title">Figure ${figNum}: ${escapeHtml(block.title || "Educational Illustration")}</h4>
            <div class="visual-actions no-print">
              <button class="btn btn-xs btn-secondary regen-image-btn" data-index="${index}">Regenerate</button>
              ${
                block.imageUrl
                  ? `<a class="btn btn-xs btn-secondary" href="${escapeHtml(block.imageUrl)}" download="${escapeHtml((block.title || "illustration").replace(/\s+/g, "_") + (block.imageUrl.endsWith(".svg") ? ".svg" : ".png"))}" style="text-decoration:none;">${block.imageUrl.endsWith(".svg") ? "SVG" : "PNG"}</a>`
                  : ""
              }
            </div>
          </div>
          ${imgBody}
          ${block.caption ? `<figcaption class="visual-caption">${formatInlineText(block.caption)}</figcaption>` : ""}
        </figure>`;
    }
    default:
      return "";
  }
}

function groupBlocksIntoSections(blocks) {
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

function renderExamPointsSection(exam) {
  if (!exam) return "";
  const listBlock = (title, items) =>
    items && items.length
      ? `<h3>${escapeHtml(title)}</h3><ul>${items.map((x) => `<li>${formatInlineText(x)}</li>`).join("")}</ul>`
      : "";
  return `
    <section class="study-pack-section" id="sec-exam-points">
      <h2>Important Exam Points</h2>
      ${listBlock("Important Definitions", exam.importantDefinitions)}
      ${listBlock("Key Technical Points", exam.keyTechnicalPoints)}
      ${listBlock("Frequently Asked Conceptual Questions", exam.frequentlyAskedQuestions)}
      ${listBlock("Short-Answer Pointers", exam.shortAnswerPointers)}
      ${listBlock("Long-Answer Pointers", exam.longAnswerPointers)}
      ${listBlock("Important Differences & Comparisons", exam.importantDifferences)}
    </section>`;
}

function renderQuickRevisionSection(rev, fallbackKeyPoints) {
  if (!rev && (!fallbackKeyPoints || !fallbackKeyPoints.length)) return "";
  const keywordsHtml = rev?.keywords?.length
    ? `<div class="keyword-chips">${rev.keywords.map((k) => `<span class="pill pill-neutral">${escapeHtml(k)}</span>`).join("")}</div>`
    : "";
  const points = rev?.keyPoints?.length ? rev.keyPoints : (fallbackKeyPoints || []);
  const formulasHtml = rev?.formulasOrSyntax?.length
    ? `<h3>Important Formulas / Syntax</h3><ul>${rev.formulasOrSyntax.map((f) => `<li><code>${escapeHtml(f)}</code></li>`).join("")}</ul>`
    : "";

  return `
    <section class="study-pack-section" id="sec-quick-revision">
      <h2>Quick Revision</h2>
      ${keywordsHtml}
      ${rev?.summary ? `<p style="margin-top:10px;">${formatInlineText(rev.summary)}</p>` : ""}
      ${points.length ? `<h3>Key Revision Points</h3><ul>${points.map((p) => `<li>${formatInlineText(p)}</li>`).join("")}</ul>` : ""}
      ${formulasHtml}
    </section>`;
}

function renderPracticeQuestionsSection(questions) {
  if (!questions || !questions.length) return "";
  const categories = [
    { key: "short", label: "Short-Answer Questions (5)" },
    { key: "conceptual", label: "Conceptual Questions (5)" },
    { key: "application", label: "Application-Based Questions (3)" },
    { key: "long", label: "Long-Answer Questions (2)" },
  ];

  const groupedHtml = categories
    .map((cat) => {
      const items = questions.filter((q) => q.category === cat.key);
      if (!items.length) return "";
      const cards = items
        .map(
          (q, idx) => `
          <div class="qa-card">
            <div><strong>Q${idx + 1}.</strong> ${formatInlineText(q.question)}</div>
            <div class="qa-answer-box ${state.showAnswers ? "" : "hidden"}">
              <div><strong>Answer:</strong> ${formatInlineText(q.answer)}</div>
              <div style="margin-top:4px;"><strong>Explanation:</strong> ${formatInlineText(q.explanation)}</div>
            </div>
          </div>`
        )
        .join("");
      return `<h3>${escapeHtml(cat.label)}</h3>${cards}`;
    })
    .join("");

  return `
    <section class="study-pack-section" id="sec-practice-questions">
      <div class="visual-card-header">
        <h2 style="margin:0;border:none;">Practice Questions &amp; Answer Key</h2>
        <button id="toggle-answers-btn" class="btn btn-xs btn-primary no-print">
          ${state.showAnswers ? "Hide Answers & Explanations" : "Show Answers & Explanations"}
        </button>
      </div>
      ${groupedHtml}
    </section>`;
}

function renderNotesDocument() {
  const note = state.currentNote;
  if (!note) return;

  if (state.editMode) {
    const blocksEditHtml = (note.blocks || []).map((block, index) => renderEditableBlock(block, index)).join("");
    els.notesDocument.innerHTML = `
      <header class="notes-header">
        <label class="field"><span>Title</span><input id="edit-title" value="${escapeHtml(note.title)}" /></label>
        <label class="field"><span>Overview</span><textarea id="edit-overview" rows="3">${escapeHtml(note.overview || "")}</textarea></label>
      </header>
      ${blocksEditHtml}
      <section class="notes-conclusion">
        <label class="field"><span>Key Points (one per line)</span><textarea id="edit-keypoints" rows="4">${escapeHtml((note.keyPoints || []).join("\n"))}</textarea></label>
        <label class="field"><span>Conclusion</span><textarea id="edit-conclusion" rows="3">${escapeHtml(note.conclusion || "")}</textarea></label>
      </section>`;
    return;
  }

  const figCounterRef = { value: 0 };
  const sections = groupBlocksIntoSections(note.blocks || []);

  const tocItems = sections
    .filter((s) => s.title)
    .map((s) => `<li><a href="#${s.id}">${escapeHtml(s.title)}</a></li>`)
    .join("");
  const extraToc = `
    ${note.examPoints ? `<li><a href="#sec-exam-points">Important Exam Points</a></li>` : ""}
    ${note.quickRevision || note.keyPoints?.length ? `<li><a href="#sec-quick-revision">Quick Revision</a></li>` : ""}
    ${note.practiceQuestions?.length ? `<li><a href="#sec-practice-questions">Practice Questions &amp; Answers</a></li>` : ""}
  `;
  const tocHtml = tocItems || extraToc
    ? `<nav class="toc-box"><h3>Table of Contents</h3><ol class="toc-list">${tocItems}${extraToc}</ol></nav>`
    : "";

  const sectionsHtml = sections
    .map((sec) => {
      const innerHtml = sec.items.map(({ block, index }) => renderSingleBlock(block, index, figCounterRef)).join("");
      if (sec.headingIndex === null) {
        return `<div>${innerHtml}</div>`;
      }
      return `
        <details class="note-section" id="${sec.id}" ${state.allExpanded ? "open" : ""}>
          <summary class="note-section-summary">
            <h2>${formatInlineText(sec.title)}</h2>
            <div class="visual-actions no-print">
              <button class="btn btn-xs btn-secondary regen-section-btn" data-section-index="${sec.headingIndex}" title="Regenerate only this section">↻ Regenerate Section</button>
            </div>
          </summary>
          <div class="note-section-body">${innerHtml}</div>
        </details>`;
    })
    .join("");

  const sourcesHtml = (note.sources || [])
    .map((src) => `<span class="pill pill-neutral">Verified Source: ${escapeHtml(src)}</span>`)
    .join("");
  const coverageClass = note.ragCoverage === "strong" ? "pill-ok" : "pill-warn";
  const lengthBadgeHtml = note.wordCount
    ? `<span class="pill pill-neutral">~${note.estimatedPages || 1} pages · ${note.wordCount.toLocaleString()} words</span>`
    : "";
  const unitBadgeHtml = note.unit
    ? `<span class="pill pill-neutral">${escapeHtml(note.unit)}</span>`
    : "";
  const modelBadgeHtml = note.modelUsed
    ? `<span class="pill pill-neutral">Model: ${escapeHtml(note.modelUsed)}</span>`
    : "";
  const ragNoticeHtml = note.ragNotice
    ? `<div class="rag-notice"><strong>Source Grounding Note:</strong> ${formatInlineText(note.ragNotice)}</div>`
    : "";

  const levelSwitcherHtml = ["Beginner", "Intermediate", "Advanced"]
    .map(
      (lvl) =>
        `<button class="level-pill-btn ${note.level === lvl ? "active" : ""}" data-switch-level="${lvl}">${lvl}</button>`
    )
    .join("");

  const headerHtml = `
    <header class="notes-header">
      <div class="notes-badges">
        <span class="pill pill-neutral">${escapeHtml(note.subject || "General")}</span>
        ${unitBadgeHtml}
        <span class="pill pill-ok">${escapeHtml(note.level || "Beginner")}</span>
        <span class="pill ${coverageClass}">RAG: ${escapeHtml(note.ragCoverage || "unknown")}</span>
        ${lengthBadgeHtml}
        ${modelBadgeHtml}
        ${sourcesHtml}
      </div>
      <h1>${escapeHtml(note.title)}</h1>
      <p>${formatInlineText(note.overview || "")}</p>
      <div class="level-switcher no-print">
        <span class="muted">Switch Level:</span>
        ${levelSwitcherHtml}
      </div>
      ${ragNoticeHtml}
    </header>`;

  const conclusionHtml = `
    ${renderExamPointsSection(note.examPoints)}
    ${renderQuickRevisionSection(note.quickRevision, note.keyPoints)}
    ${renderPracticeQuestionsSection(note.practiceQuestions)}
    <section class="notes-conclusion">
      <h2>Conclusion</h2>
      <p>${formatInlineText(note.conclusion || "")}</p>
    </section>`;

  els.notesDocument.innerHTML = `${headerHtml}${tocHtml}${sectionsHtml}${conclusionHtml}`;

  renderMermaidBlocks();
  renderMathInDocument();
}

function renderEditableBlock(block, index) {
  if (block.type === "heading" || block.type === "paragraph" || block.type === "code") {
    return `
      <label class="field">
        <span>${block.type.toUpperCase()} #${index + 1}</span>
        <textarea class="editable-block" data-index="${index}" data-field="text" rows="${block.type === "heading" ? 1 : 3}">${escapeHtml(block.text || "")}</textarea>
      </label>`;
  }
  if (block.type === "bullets" || block.type === "numbered") {
    return `
      <label class="field">
        <span>${block.type.toUpperCase()} #${index + 1} (one item per line)</span>
        <textarea class="editable-block" data-index="${index}" data-field="items" rows="4">${escapeHtml((block.items || []).join("\n"))}</textarea>
      </label>`;
  }
  if (block.type === "diagram") {
    return `
      <label class="field">
        <span>DIAGRAM MERMAID #${index + 1} (${escapeHtml(block.title || "")})</span>
        <textarea class="editable-block" data-index="${index}" data-field="mermaid" rows="5">${escapeHtml(block.mermaid || "")}</textarea>
      </label>`;
  }
  return `<div class="muted" style="margin:8px 0;">[${escapeHtml(block.type)} block preserved]</div>`;
}

async function generateNotes(overrideLevel = null) {
  const topic = els.topicInput.value.trim();
  const subject = els.subjectInput.value.trim() || "General";
  const unit = els.unitInput.value.trim();
  const level = overrideLevel || els.levelSelect.value;
  const depth = els.depthSelect?.value || "comprehensive";
  const textModel = els.modelSelect?.value || null;

  if (topic.length < 2) {
    showError("Please enter a valid topic (at least 2 characters).");
    return;
  }
  if (overrideLevel) {
    els.levelSelect.value = overrideLevel;
  }

  showError("");
  setProgress(true, "Connecting to RAG & Gemini pipeline...");
  state.editMode = false;

  try {
    const response = await fetch("/api/notes/generate-stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        subject,
        unit,
        level,
        depth,
        textModel,
        strictRag: els.strictRag.checked,
        includeDiagrams: els.includeDiagrams.checked,
        includeImages: els.includeImages.checked,
      }),
    });

    if (!response.ok || !response.body) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.detail || "Failed to generate notes.");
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
          setProgress(true, parsed.message || "Working...");
        } else if (eventName === "complete") {
          setCurrentNote(parsed.data);
        } else if (eventName === "error") {
          throw new Error(parsed.message || "Generation failed.");
        }
      }
    }
  } catch (err) {
    showError(err.message);
  } finally {
    setProgress(false);
  }
}

async function saveEdits() {
  if (!state.currentNote) return;
  const updatedBlocks = structuredClone(state.currentNote.blocks || []);

  els.notesDocument.querySelectorAll(".editable-block").forEach((input) => {
    const idx = Number(input.dataset.index);
    const field = input.dataset.field;
    if (!updatedBlocks[idx]) return;
    if (field === "items") {
      updatedBlocks[idx].items = input.value
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
    } else {
      updatedBlocks[idx][field] = input.value;
    }
  });

  const payload = {
    title: document.getElementById("edit-title")?.value ?? state.currentNote.title,
    overview: document.getElementById("edit-overview")?.value ?? state.currentNote.overview,
    keyPoints: (document.getElementById("edit-keypoints")?.value ?? "")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    conclusion: document.getElementById("edit-conclusion")?.value ?? state.currentNote.conclusion,
    blocks: updatedBlocks,
  };

  try {
    const res = await fetch(`/api/notes/${encodeURIComponent(state.currentNote.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await res.json();
    if (!res.ok || !result.success) {
      throw new Error(result.detail || "Could not save edits.");
    }
    state.editMode = false;
    setCurrentNote(result.data);
  } catch (err) {
    showError(err.message);
  }
}

async function regenerateVisual(kind, blockIndex, customMermaid = null) {
  if (!state.currentNote) return;
  showError("");
  try {
    if (customMermaid !== null) {
      const updatedBlocks = structuredClone(state.currentNote.blocks);
      updatedBlocks[blockIndex].mermaid = customMermaid;
      const res = await fetch(`/api/notes/${encodeURIComponent(state.currentNote.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocks: updatedBlocks }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) throw new Error(result.detail || "Failed to update diagram.");
      setCurrentNote(result.data);
      return;
    }

    const endpoint =
      kind === "diagram"
        ? `/api/notes/${encodeURIComponent(state.currentNote.id)}/regenerate-diagram`
        : `/api/notes/${encodeURIComponent(state.currentNote.id)}/regenerate-image`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ blockIndex }),
    });
    const result = await res.json();
    if (!res.ok || !result.success) throw new Error(result.detail || "Regeneration failed.");
    setCurrentNote(result.data);
  } catch (err) {
    showError(err.message);
  }
}

async function regenerateSection(sectionIndex) {
  if (!state.currentNote) return;
  const instruction = window.prompt("Optional instruction for regenerating this section (leave blank for general improvement):", "") ?? null;
  if (instruction === null) return;
  showError("");
  try {
    const res = await fetch(`/api/notes/${encodeURIComponent(state.currentNote.id)}/regenerate-section`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionIndex, instruction }),
    });
    const result = await res.json();
    if (!res.ok || !result.success) throw new Error(result.detail || "Section regeneration failed.");
    setCurrentNote(result.data);
  } catch (err) {
    showError(err.message);
  }
}

function copyNotesAsMarkdown() {
  if (!state.currentNote) return;
  const note = state.currentNote;
  const lines = [`# ${note.title}`, `Subject: ${note.subject} | Level: ${note.level}`, "", note.overview || "", ""];
  (note.blocks || []).forEach((b) => {
    if (b.type === "heading") lines.push(`${"#".repeat(b.level || 2)} ${b.text}`);
    else if (b.type === "paragraph") lines.push(b.text || "");
    else if (b.type === "definition") lines.push(`> **${b.title || "Definition"}**: ${b.formalDefinition || ""} (${b.text || ""})`);
    else if (b.type === "callout") lines.push(`> **${b.title || "Note"}**: ${b.text || ""}`);
    else if (b.type === "bullets") (b.items || []).forEach((it) => lines.push(`- ${it}`));
    else if (b.type === "numbered") (b.items || []).forEach((it, i) => lines.push(`${i + 1}. ${it}`));
    else if (b.type === "code") {
      lines.push(`\`\`\`${b.language || ""}`, b.text || "", "```");
      if (b.expectedOutput) lines.push(`Expected Output: ${b.expectedOutput}`);
    } else if (b.type === "diagram") {
      lines.push(`\`\`\`mermaid`, b.mermaid || "", "```");
    }
    lines.push("");
  });
  if (note.keyPoints?.length) {
    lines.push("## Key Points", ...note.keyPoints.map((k) => `- ${k}`), "");
  }
  if (note.conclusion) {
    lines.push("## Conclusion", note.conclusion);
  }
  navigator.clipboard.writeText(lines.join("\n")).then(() => {
    const prev = els.copyNotesBtn.textContent;
    els.copyNotesBtn.textContent = "Copied!";
    setTimeout(() => {
      els.copyNotesBtn.textContent = prev;
    }, 1500);
  });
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

function downloadDiagramSvg(index, title) {
  const svg = document.querySelector(`#diagram-box-${index} svg`);
  if (!svg) return;
  const serialized = new XMLSerializer().serializeToString(svg);
  downloadBlob(new Blob([serialized], { type: "image/svg+xml;charset=utf-8" }), `${title.replace(/\s+/g, "_")}.svg`);
}

function downloadDiagramPng(index, title) {
  const svg = document.querySelector(`#diagram-box-${index} svg`);
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  const width = Math.max(Math.ceil(rect.width), 600);
  const height = Math.max(Math.ceil(rect.height), 400);
  const serialized = new XMLSerializer().serializeToString(svg);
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
      if (blob) downloadBlob(blob, `${title.replace(/\s+/g, "_")}.png`);
    }, "image/png");
  };
  img.src = svgUrl;
}

async function exportPdf() {
  if (!state.currentNote) return;
  const wasDark = state.theme === "dark";
  const wasShowAnswers = state.showAnswers;
  state.showAnswers = true;
  els.notesDocument.querySelectorAll("details.note-section").forEach((d) => {
    d.open = true;
  });
  els.notesDocument.querySelectorAll(".qa-answer-box").forEach((box) => {
    box.classList.remove("hidden");
  });

  if (wasDark) {
    state.theme = "light";
    document.documentElement.setAttribute("data-theme", "light");
    await renderMermaidBlocks();
  }

  await document.fonts.ready;
  const imgs = Array.from(els.notesDocument.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.onload = resolve;
        img.onerror = resolve;
      });
    })
  );

  window.print();

  state.showAnswers = wasShowAnswers;
  if (wasDark) {
    state.theme = "dark";
    document.documentElement.setAttribute("data-theme", "dark");
    await renderMermaidBlocks();
  }
}

async function exportStandaloneHtml() {
  if (!state.currentNote) return;
  const clone = els.notesDocument.cloneNode(true);
  clone.querySelectorAll(".no-print").forEach((el) => el.remove());
  clone.querySelectorAll("details").forEach((d) => d.setAttribute("open", ""));
  clone.querySelectorAll(".qa-answer-box").forEach((b) => b.classList.remove("hidden"));

  const imgs = Array.from(clone.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      try {
        const res = await fetch(img.getAttribute("src"));
        const blob = await res.blob();
        const dataUrl = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(blob);
        });
        if (typeof dataUrl === "string") {
          img.setAttribute("src", dataUrl);
        }
      } catch {
        // Keep original URL
      }
    })
  );

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(state.currentNote.title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; max-width: 880px; margin: 32px auto; padding: 0 20px; color: #111827; line-height: 1.65; }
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

  const filename = `${(state.currentNote.title || "study-notes").replace(/[^a-z0-9]+/gi, "_")}.html`;
  downloadBlob(new Blob([html], { type: "text/html;charset=utf-8" }), filename);
}

// Event Listeners
els.generateBtn.addEventListener("click", () => generateNotes());
els.refreshNotesBtn.addEventListener("click", loadSavedNotes);
els.copyNotesBtn.addEventListener("click", copyNotesAsMarkdown);
els.collapseAllBtn.addEventListener("click", () => {
  state.allExpanded = !state.allExpanded;
  els.notesDocument.querySelectorAll("details.note-section").forEach((d) => {
    d.open = state.allExpanded;
  });
  updateToolbarState();
});
els.editToggleBtn.addEventListener("click", () => {
  state.editMode = !state.editMode;
  updateToolbarState();
  renderNotesDocument();
});
els.saveEditsBtn.addEventListener("click", saveEdits);
els.exportPdfBtn.addEventListener("click", exportPdf);
els.exportHtmlBtn.addEventListener("click", exportStandaloneHtml);

els.themeToggleBtn.addEventListener("click", () => {
  state.theme = state.theme === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", state.theme);
  els.themeToggleBtn.textContent = state.theme === "light" ? "Dark Theme" : "Light Theme";
  if (state.currentNote && !state.editMode) {
    renderMermaidBlocks();
  }
});

els.docUploadInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const form = new FormData();
  form.append("file", file);
  try {
    const res = await fetch("/api/docs/upload", { method: "POST", body: form });
    const result = await res.json();
    if (!res.ok || !result.success) throw new Error(result.detail || "Upload failed");
    await loadHealth();
  } catch (err) {
    showError(err.message);
  } finally {
    e.target.value = "";
  }
});

els.savedNotesList.addEventListener("click", (e) => {
  const delBtn = e.target.closest(".delete-note-btn");
  if (delBtn) {
    e.stopPropagation();
    deleteSavedNote(delBtn.dataset.id);
    return;
  }
  const item = e.target.closest(".saved-note-item");
  if (item) {
    openSavedNote(item.dataset.id);
  }
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    els.subjectInput.value = chip.dataset.subject || "";
    els.unitInput.value = chip.dataset.unit || "";
    els.topicInput.value = chip.dataset.topic || "";
  });
});

els.notesDocument.addEventListener("click", async (e) => {
  const switchLvl = e.target.closest("[data-switch-level]");
  if (switchLvl) {
    const targetLevel = switchLvl.dataset.switchLevel;
    if (targetLevel && targetLevel !== state.currentNote?.level && !state.generating) {
      generateNotes(targetLevel);
    }
    return;
  }

  const toggleAnswers = e.target.closest("#toggle-answers-btn");
  if (toggleAnswers) {
    state.showAnswers = !state.showAnswers;
    toggleAnswers.textContent = state.showAnswers ? "Hide Answers & Explanations" : "Show Answers & Explanations";
    els.notesDocument.querySelectorAll(".qa-answer-box").forEach((box) => {
      box.classList.toggle("hidden", !state.showAnswers);
    });
    return;
  }

  const regenSec = e.target.closest(".regen-section-btn");
  if (regenSec) {
    e.preventDefault();
    e.stopPropagation();
    const prev = regenSec.textContent;
    regenSec.disabled = true;
    regenSec.textContent = "Regenerating...";
    await regenerateSection(Number(regenSec.dataset.sectionIndex));
    if (document.body.contains(regenSec)) {
      regenSec.disabled = false;
      regenSec.textContent = prev;
    }
    return;
  }

  const regenDiagram = e.target.closest(".regen-diagram-btn");
  if (regenDiagram) {
    const prevText = regenDiagram.textContent;
    regenDiagram.disabled = true;
    regenDiagram.textContent = "Regenerating...";
    await regenerateVisual("diagram", Number(regenDiagram.dataset.index));
    if (document.body.contains(regenDiagram)) {
      regenDiagram.disabled = false;
      regenDiagram.textContent = prevText;
    }
    return;
  }

  const regenImage = e.target.closest(".regen-image-btn");
  if (regenImage) {
    const prevText = regenImage.textContent;
    regenImage.disabled = true;
    regenImage.textContent = "Generating...";
    await regenerateVisual("image", Number(regenImage.dataset.index));
    if (document.body.contains(regenImage)) {
      regenImage.disabled = false;
      regenImage.textContent = prevText;
    }
    return;
  }

  const toggleMermaid = e.target.closest(".toggle-mermaid-btn");
  if (toggleMermaid) {
    const wrap = document.getElementById(`mermaid-edit-wrap-${toggleMermaid.dataset.index}`);
    wrap?.classList.toggle("hidden");
    return;
  }

  const applyMermaid = e.target.closest(".apply-mermaid-btn");
  if (applyMermaid) {
    const idx = Number(applyMermaid.dataset.index);
    const editor = document.getElementById(`mermaid-editor-${idx}`);
    await regenerateVisual("diagram", idx, editor?.value || "");
    return;
  }

  const dlSvg = e.target.closest(".dl-svg-btn");
  if (dlSvg) {
    downloadDiagramSvg(Number(dlSvg.dataset.index), dlSvg.dataset.title || "diagram");
    return;
  }

  const dlPng = e.target.closest(".dl-diagram-png-btn");
  if (dlPng) {
    downloadDiagramPng(Number(dlPng.dataset.index), dlPng.dataset.title || "diagram");
  }
});

initMermaid(state.theme);
loadHealth();
loadSavedNotes();
