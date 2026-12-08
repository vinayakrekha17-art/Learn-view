/**
 * Converts a structured SmartNotesPayload from the integrated RAG service into clean Markdown
 * for clipboard copy and PDF export via generateAcademicPdf.
 */
export function ragNoteToMarkdown(note, { includeAnswers = true } = {}) {
  if (!note || typeof note !== "object") return "";
  const lines = [];
  lines.push(`# ${note.title || note.topic || "Study Notes"}`);
  lines.push("");
  if (note.overview) {
    lines.push(String(note.overview).trim());
    lines.push("");
  }

  const blocks = Array.isArray(note.blocks) ? note.blocks : [];
  for (const b of blocks) {
    if (!b || !b.type) continue;
    switch (b.type) {
      case "heading":
        lines.push(`${Number(b.level) === 3 ? "###" : "##"} ${(b.text || "").trim()}`);
        lines.push("");
        break;
      case "paragraph":
        if (b.text) {
          lines.push(b.text.trim());
          lines.push("");
        }
        break;
      case "bullets":
        (b.items || []).forEach((it) => it && lines.push(`- ${String(it).trim()}`));
        lines.push("");
        break;
      case "numbered":
        (b.items || []).forEach((it, idx) => it && lines.push(`${idx + 1}. ${String(it).trim()}`));
        lines.push("");
        break;
      case "definition":
        lines.push(`### Definition: ${b.title || "Key Concept"}`);
        if (b.formalDefinition) lines.push(`> **Technical Definition:** ${b.formalDefinition.trim()}`);
        if (b.text) lines.push(`> **In Simple Words:** ${b.text.trim()}`);
        lines.push("");
        break;
      case "callout":
        lines.push(`> **${b.title || "Note"}:** ${(b.text || "").trim()}`);
        (b.items || []).forEach((it) => lines.push(`> - ${String(it).trim()}`));
        lines.push("");
        break;
      case "code":
        lines.push("```" + (b.language || ""));
        lines.push(String(b.text || "").trimEnd());
        lines.push("```");
        if (b.expectedOutput) {
          lines.push("**Expected Output:**");
          lines.push("```text");
          lines.push(String(b.expectedOutput).trim());
          lines.push("```");
        }
        lines.push("");
        break;
      case "table":
        if (Array.isArray(b.headers) && b.headers.length > 0) {
          const clean = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\n+/g, " ").trim();
          lines.push(`| ${b.headers.map(clean).join(" | ")} |`);
          lines.push(`| ${b.headers.map(() => "---").join(" | ")} |`);
          (b.rows || []).forEach((row) => {
            lines.push(`| ${b.headers.map((_, i) => clean(row?.[i] ?? "")).join(" | ")} |`);
          });
          lines.push("");
        }
        break;
      case "diagram":
        if (b.title) lines.push(`### Figure: ${b.title}`);
        if (b.mermaid) {
          lines.push("```mermaid");
          lines.push(String(b.mermaid).trim());
          lines.push("```");
        }
        if (b.explanation) lines.push(b.explanation.trim());
        lines.push("");
        break;
      default:
        break;
    }
  }

  if (note.examPoints) {
    lines.push("## Important Exam Points");
    const pairs = [
      ["Important Definitions", note.examPoints.importantDefinitions],
      ["Key Technical Points", note.examPoints.keyTechnicalPoints],
      ["Frequently Asked Conceptual Questions", note.examPoints.frequentlyAskedQuestions],
      ["Short-Answer Pointers", note.examPoints.shortAnswerPointers],
      ["Long-Answer Pointers", note.examPoints.longAnswerPointers],
      ["Important Differences", note.examPoints.importantDifferences],
    ];
    for (const [label, arr] of pairs) {
      if (Array.isArray(arr) && arr.length > 0) {
        lines.push(`### ${label}`);
        arr.forEach((item) => lines.push(`- ${String(item).trim()}`));
        lines.push("");
      }
    }
  }

  const rev = note.quickRevision;
  const kp = rev?.keyPoints?.length ? rev.keyPoints : note.keyPoints || [];
  if (rev || kp.length > 0) {
    lines.push("## Quick Revision");
    if (rev?.summary) lines.push(rev.summary.trim());
    kp.forEach((p) => lines.push(`- ${String(p).trim()}`));
    if (rev?.formulasOrSyntax?.length) {
      lines.push("### Important Formulas / Syntax");
      rev.formulasOrSyntax.forEach((f) => lines.push(`- ${String(f).trim()}`));
    }
    lines.push("");
  }

  if (Array.isArray(note.practiceQuestions) && note.practiceQuestions.length > 0) {
    lines.push("## Practice Questions");
    note.practiceQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **(${q.category || "question"})** ${q.question}`);
      if (includeAnswers && q.answer) lines.push(`   - **Answer:** ${q.answer}`);
      if (includeAnswers && q.explanation) lines.push(`   - **Explanation:** ${q.explanation}`);
    });
    lines.push("");
  }

  if (note.conclusion) {
    lines.push("## Conclusion");
    lines.push(String(note.conclusion).trim());
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
