from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Callable

from google import genai  # kept for test patching & compatibility

from .diagram_service import regenerate_mermaid_diagram, validate_mermaid
from .gemini_client import get_api_key, resolve_text_models, run_with_model_fallback
from .image_service import generate_educational_image
from .retriever import RetrievedChunk
from .schemas import (
    ChapterContentPayload,
    ChapterPlan,
    DifficultyLevel,
    ExamPointsSection,
    NoteBlock,
    NotesDepth,
    PracticeQuestionItem,
    QuickRevisionSection,
    SmartNotesPayload,
    StudyFinishPayload,
    TextbookOutlinePayload,
)

MAX_DIAGRAMS = 5
MAX_IMAGES = 3


def _build_context_text(chunks: list[RetrievedChunk]) -> str:
    if not chunks:
        return "(No relevant chunks matched this topic in the local knowledge base.)"
    parts = []
    for idx, ch in enumerate(chunks, start=1):
        parts.append(f"[Source {idx}: {ch.source} | chunk #{ch.chunk_index} | score={ch.score:.3f}]\n{ch.text}")
    return "\n\n---\n\n".join(parts)


def _build_client() -> genai.Client:
    return genai.Client(
        api_key=get_api_key(),
        http_options={"retry_options": {"attempts": 1}},
    )


def _classify_subject(subject: str, topic: str) -> tuple[str, str]:
    text = f"{subject} {topic}".lower()

    if any(
        kw in text
        for kw in (
            "c programming", "python", "java", "c++", "javascript", "typescript",
            "sql", "programming", "syntax", "pointer", "loop", "function", "oop",
            "html", "css", "react", "node", "rust", "golang", "coding",
        )
    ):
        return (
            "programming",
            "PROGRAMMING SUBJECT RULES:\n"
            "- Explain exact syntax clearly.\n"
            "- Include clean, runnable 'code' blocks with 'language' AND 'expectedOutput' populated.\n"
            "- Provide line-by-line / step-by-step code walkthroughs.\n"
            "- Highlight common compiler/runtime errors in 'callout' (variant='warning') blocks.\n"
            "- Show practical applications.",
        )

    if any(
        kw in text
        for kw in (
            "algorithm", "binary search", "sorting", "tree", "graph", "data structure",
            "dsa", "dbms", "database", "operating system", "os", "computer network",
            "tcp", "osi", "neural network", "machine learning", "artificial intelligence",
            "compiler", "automata", "toc", "cloud", "distributed", "software engineering",
        )
    ):
        return (
            "computer_science",
            "COMPUTER SCIENCE SUBJECT RULES:\n"
            "- Provide formal technical definitions and intuition.\n"
            "- Include step-by-step algorithm trace / dry run on concrete sample inputs.\n"
            "- Include flowcharts or architecture diagrams where they clarify control flow or system structure.\n"
            "- State exact Time Complexity (Best/Average/Worst) and Space Complexity.\n"
            "- Include real-world engineering examples and code/pseudocode with expected output.",
        )

    if any(
        kw in text
        for kw in (
            "math", "calculus", "algebra", "matrix", "matrices", "probability",
            "statistics", "discrete", "differential", "laplace", "fourier",
            "integration", "derivative", "eigen", "vector", "theorem", "numerical",
        )
    ):
        return (
            "mathematics",
            "MATHEMATICS SUBJECT RULES:\n"
            "- State exact formulas clearly using LaTeX ($...$ or $$...$$).\n"
            "- Show step-by-step derivations.\n"
            "- Include fully solved numerical problems with every calculation step explained.\n"
            "- Highlight common calculation pitfalls and boundary conditions.",
        )

    if any(
        kw in text
        for kw in (
            "electronic", "circuit", "digital", "logic gate", "flip flop", "vlsi",
            "microprocessor", "microcontroller", "arduino", "signal", "op-amp",
            "transistor", "mosfet", "diode", "hardware", "embedded", "sensor", "adc", "dac",
        )
    ):
        return (
            "electronics",
            "ELECTRONICS & HARDWARE SUBJECT RULES:\n"
            "- Explain all components, pins/terminals, and signal roles.\n"
            "- Include block diagrams or Mermaid signal/circuit flow diagrams where helpful.\n"
            "- Explain working principles under different operating states/inputs.\n"
            "- Include truth tables / timing / characteristic tables and practical hardware applications.",
        )

    return (
        "theory",
        "THEORY / ENGINEERING SUBJECT RULES:\n"
        "- Give clear definitions with key terminology highlighted.\n"
        "- Provide detailed structured explanations, characteristics, and real-world examples.\n"
        "- Include clear Advantages, Disadvantages, Applications, and Comparison Tables.",
    )


def _level_guidance(level: DifficultyLevel) -> str:
    if level == "Beginner":
        return (
            "BEGINNER LEVEL: Start from absolute fundamentals using very simple, intuitive language, "
            "everyday analogies, and basic step-by-step examples before introducing formal terminology."
        )
    if level == "Intermediate":
        return (
            "INTERMEDIATE LEVEL: Balance intuitive clarity with solid technical depth, formal definitions, "
            "internal mechanisms, edge cases, and practical engineering examples."
        )
    return (
        "ADVANCED LEVEL: Deliver deep internal working principles, algorithmic/architectural trade-offs, "
        "performance/complexity bounds, corner cases, and complex real-world engineering scenarios."
    )


def _rag_instruction(coverage: str, strict_rag: bool, has_sources: bool) -> str:
    if strict_rag:
        return (
            "STRICT RAG MODE: Rely ONLY on the supplied SOURCE MATERIAL.\n"
            "- If the source material is empty or does not cover the requested topic, clearly explain that limitation "
            "in 'ragNotice' and inside the notes instead of inventing unsupported facts.\n"
            "- NEVER invent citations, references, or previous exam question claims."
        )
    if has_sources:
        return (
            f"RAG GROUNDING (Coverage: {coverage.upper()}):\n"
            "- Prioritize verified facts, definitions, and terminology from the SOURCE MATERIAL.\n"
            "- Clearly distinguish in 'ragNotice' what came from the retrieved local knowledge base vs. additional explanatory examples.\n"
            "- NEVER invent citations, fake references, or claims about previous VTU exam papers."
        )
    return (
        "RAG STATUS: No relevant documents in docs/ matched this specific topic.\n"
        "- In 'ragNotice', clearly state: 'Local knowledge base (docs/) did not contain relevant material for this topic; "
        "these notes are generated from verified academic fundamentals without invented citations.'\n"
        "- NEVER invent citations, book page numbers, or claims about previous VTU examination questions."
    )


def _validate_and_repair_diagrams(notes: SmartNotesPayload) -> None:
    for block in notes.blocks:
        if block.type != "diagram":
            continue
        try:
            block.mermaid = validate_mermaid(block.mermaid or "")
            block.visualStatus = "ready"
            block.visualError = None
        except Exception as first_err:
            try:
                repaired = regenerate_mermaid_diagram(
                    topic=notes.title,
                    title=block.title or "Technical Diagram",
                    explanation=block.explanation or block.caption or "",
                    context="",
                    current_mermaid=block.mermaid,
                    text_model=notes.modelUsed,
                )
                block.mermaid = repaired.mermaid
                block.visualStatus = "ready"
                block.visualError = None
            except Exception:
                block.visualStatus = "failed"
                block.visualError = str(first_err)


def _deduplicate_blocks(blocks: list[NoteBlock]) -> list[NoteBlock]:
    deduped: list[NoteBlock] = []
    prev_sig: tuple[str, str] | None = None
    for block in blocks:
        sig = (block.type, (block.text or "").strip())
        if block.type in {"paragraph", "heading"} and sig[1] and sig == prev_sig:
            continue
        deduped.append(block)
        prev_sig = sig
    return deduped


def _ensure_study_sections_complete(
    *,
    client: genai.Client,
    models: list[str],
    notes: SmartNotesPayload,
    topic: str,
    subject: str,
    level: DifficultyLevel,
    on_progress: Callable[[str], None] | None,
) -> None:
    """Quality-control check: ensure Exam Points, Quick Revision, and 15 Practice Questions are populated."""
    questions = notes.practiceQuestions or []
    counts = {"short": 0, "conceptual": 0, "application": 0, "long": 0}
    for q in questions:
        if q.category in counts:
            counts[q.category] += 1

    exam_ok = bool(notes.examPoints and notes.examPoints.importantDefinitions and notes.examPoints.keyTechnicalPoints)
    rev_ok = bool(notes.quickRevision and notes.quickRevision.keywords and notes.quickRevision.keyPoints)
    q_ok = (
        counts["short"] >= 5
        and counts["conceptual"] >= 5
        and counts["application"] >= 3
        and counts["long"] >= 2
    )

    if exam_ok and rev_ok and q_ok:
        return

    if on_progress:
        on_progress("Running quality control: completing exam points, revision summary, and 15 practice questions...")

    qc_prompt = f"""You are performing final academic Quality Control on study notes for:
TOPIC: {topic}
SUBJECT: {subject or "General"}
LEVEL: {level}

Generate COMPLETE, strictly topic-relevant exam preparation sections:
1. examPoints:
   - importantDefinitions (4-6 crisp exam-ready definitions)
   - keyTechnicalPoints (6-8 high-yield technical points)
   - frequentlyAskedQuestions (4-5 common conceptual exam questions — NEVER claim specific past VTU paper years/dates)
   - shortAnswerPointers (4-5 concise 2-3 mark points)
   - longAnswerPointers (3-4 structured 8-10 mark answer outlines)
   - importantDifferences (3-5 key comparisons/differences)
2. quickRevision:
   - keywords (8-12 essential terms)
   - keyPoints (6-10 revision bullet points)
   - summary (concise 3-4 sentence recap)
   - formulasOrSyntax (key formulas, complexities, or syntax rules; empty list if none apply)
3. practiceQuestions (EXACTLY 15 items total, each with 'category', 'question', 'answer', and 'explanation'):
   - 5 items with category="short"
   - 5 items with category="conceptual"
   - 3 items with category="application"
   - 2 items with category="long"

Return ONLY valid JSON matching StudyFinishPayload.
"""
    try:
        interaction, _ = run_with_model_fallback(
            client,
            models,
            {
                "input": qc_prompt,
                "response_format": {
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": StudyFinishPayload.model_json_schema(),
                },
                "store": False,
            },
            timeout_seconds=35.0,
        )
        completed = StudyFinishPayload.model_validate_json(interaction.output_text)
        if not exam_ok:
            notes.examPoints = completed.examPoints
        if not rev_ok:
            notes.quickRevision = completed.quickRevision
            if not notes.keyPoints:
                notes.keyPoints = completed.quickRevision.keyPoints[:10]
        if not q_ok:
            notes.practiceQuestions = completed.practiceQuestions
    except Exception:
        pass


def _generate_standard_notes(
    *,
    client: genai.Client,
    models: list[str],
    topic: str,
    subject: str,
    unit: str,
    level: DifficultyLevel,
    context_text: str,
    rag_rule: str,
    include_diagrams: bool,
    include_images: bool,
    on_progress: Callable[[str], None] | None,
) -> SmartNotesPayload:
    subject_category, subject_rules = _classify_subject(subject, topic)
    level_rules = _level_guidance(level)

    visual_rules = []
    if include_diagrams:
        visual_rules.append(
            "- Include 'diagram' blocks ONLY where a flowchart, block diagram, architecture, sequence, or state diagram genuinely improves understanding (0-3 max; never force diagrams)."
        )
        visual_rules.append(
            "- Mermaid syntax MUST be valid (flowchart TD/LR, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram). "
            'Quote labels containing parentheses/brackets/colons like A["Step (1)"].'
        )
    else:
        visual_rules.append("- Do NOT include any 'diagram' blocks.")

    if include_images:
        visual_rules.append(
            "- Include 0-1 'image' block ONLY where a conceptual textbook illustration genuinely aids intuition; never add decorative filler."
        )
    else:
        visual_rules.append("- Do NOT include any 'image' blocks.")

    unit_line = f"UNIT / MODULE: {unit}\n" if unit else ""

    prompt = f"""You are an experienced engineering lecturer creating complete, student-friendly study notes.

EXACT REQUESTED TOPIC (PRIMARY SCOPE): {topic}
OPTIONAL SUBJECT CONTEXT: {subject or "General"} (Category: {subject_category})
{unit_line}{level_rules}

STRICT TOPIC CONTROL RULES (MANDATORY):
- Set 'title' to "{topic}".
- Generate notes EXCLUSIVELY about "{topic}".
- Do NOT introduce unrelated subjects, default languages (such as Java Inheritance or C Operators), or off-topic KB material unless explicitly requested in "{topic}".
- The complexity level ("{level}") controls explanation depth ONLY — NEVER change or replace "{topic}".

{subject_rules}

{rag_rule}

SOURCE MATERIAL:
{context_text}

REQUIRED STRUCTURE (STRICT TOPIC RELEVANCE — NO UNRELATED TOPICS):
1. Topic Introduction in 'overview': explain what {topic} is, why it matters, and where/why it is used.
2. Start 'blocks' with a 'definition' block giving a technically accurate 'formalDefinition', simple student-friendly 'text', and key 'items' (keywords).
3. Divide into logical subtopics using level=2 and level=3 'heading' blocks. Explain every concept simply and step by step, defining tough terms.
4. EXAMPLES FOR EVERY SUBTOPIC (INLINE): Immediately after each concept/subtopic, include:
   - A simple example
   - A practical or real-world example
   - A technical / 'code' example (with 'language' and 'expectedOutput' where applicable) and step-by-step explanation.
5. Working Principle / Architecture section explaining internal working, step-by-step execution, components, input, and output.
6. Advantages & Disadvantages (with short descriptions/examples), Applications, and Comparison Table(s) where useful.
7. VISUAL PLACEMENT & NECESSITY:
{chr(10).join(visual_rules)}
   Place every visual IMMEDIATELY after the concept it illustrates.
8. Include 'examPoints', 'quickRevision', and 'practiceQuestions' (5 short, 5 conceptual, 3 application, 2 long with separate answers & explanations). Never claim specific past VTU exam papers.
9. Return valid JSON matching SmartNotesPayload.
"""

    schema = SmartNotesPayload.model_json_schema()
    schema.get("properties", {}).pop("modelUsed", None)

    interaction, used_model = run_with_model_fallback(
        client,
        models,
        {
            "input": prompt,
            "response_format": {
                "type": "text",
                "mime_type": "application/json",
                "schema": schema,
            },
            "store": False,
        },
        on_status=on_progress,
        timeout_seconds=45.0,
    )

    notes = SmartNotesPayload.model_validate_json(interaction.output_text)
    if not notes.blocks:
        raise ValueError("AI returned empty notes blocks.")

    if topic.strip() and topic.strip().lower() not in (notes.title or "").lower():
        notes.title = topic.strip()
    notes.subjectCategory = notes.subjectCategory or subject_category
    notes.modelUsed = used_model
    notes.blocks = _deduplicate_blocks(notes.blocks)
    notes = _enforce_visual_limits(notes, include_diagrams=include_diagrams, include_images=include_images)

    active_models = [used_model] + [m for m in models if m != used_model]
    _ensure_study_sections_complete(
        client=client,
        models=active_models,
        notes=notes,
        topic=topic,
        subject=subject,
        level=level,
        on_progress=on_progress,
    )
    return notes


def _generate_comprehensive_notes(
    *,
    client: genai.Client,
    models: list[str],
    topic: str,
    subject: str,
    unit: str,
    level: DifficultyLevel,
    context_text: str,
    rag_rule: str,
    include_diagrams: bool,
    include_images: bool,
    on_progress: Callable[[str], None] | None,
) -> SmartNotesPayload:
    """Two-stage parallel textbook generator with strict topic focus, inline examples, Q&A, and QC."""
    subject_category, subject_rules = _classify_subject(subject, topic)
    level_rules = _level_guidance(level)
    unit_line = f"UNIT / MODULE: {unit}\n" if unit else ""

    if on_progress:
        on_progress("Planning structured chapters, visual necessity, and exam preparation...")

    outline_prompt = f"""You are an experienced engineering lecturer designing an exhaustive, crystal-clear study guide (20-30 pages when expanded) strictly focused on one topic.

EXACT REQUESTED TOPIC (PRIMARY SCOPE): {topic}
OPTIONAL SUBJECT CONTEXT: {subject or "General"} (Category: {subject_category})
{unit_line}{level_rules}

STRICT TOPIC CONTROL RULES (MANDATORY):
- Set 'title' to "{topic}".
- Plan chapters EXCLUSIVELY about "{topic}".
- NEVER switch to Java Inheritance, C Operators, or any unrelated subject not requested by "{topic}".
- The complexity level ("{level}") controls explanation depth ONLY — NEVER change or replace "{topic}".

{subject_rules}

{rag_rule}

SOURCE MATERIAL:
{context_text}

STRICT TOPIC RELEVANCE & STRUCTURE RULES:
1. Stay 100% focused on "{topic}". Do NOT introduce unrelated sibling topics unless a brief comparison row genuinely clarifies "{topic}".
2. Plan 8 to 10 logically ordered chapters covering ALL required sections:
   - Chapter 1 (sectionKind="introduction_definition"): Topic Introduction, Technical & Student-Friendly Definition, Importance & Core Keywords.
   - Chapters 2..6 (sectionKind="subtopic" and "working_architecture"): Logical subtopics of "{topic}", step-by-step Working Principle / Internal Architecture, Components, Input/Output, Syntax/Derivations/Algorithms.
   - Next chapter (sectionKind="advantages_applications"): Advantages, Disadvantages (with examples), and Real-World Applications.
   - Final body chapter (sectionKind="comparison"): Comparison Tables & Trade-offs / Common Mistakes.
3. VISUAL NECESSITY (NEVER FORCE VISUALS):
   - Set needsDiagram=true ONLY on chapters (2 to 5 total) where a flowchart, architecture, block, sequence, or process diagram genuinely clarifies understanding.
   - Set needsImage=true ONLY on chapters (1 to 2 total) where a clean conceptual textbook illustration adds real intuition.
   - Respect includeDiagrams={include_diagrams} and includeImages={include_images}.
4. Also populate 'examPoints' (never claim past VTU exam dates/papers), 'quickRevision', and 'practiceQuestions' (EXACTLY 15: 5 short, 5 conceptual, 3 application, 2 long with separate answers & explanations).
5. Return valid JSON matching TextbookOutlinePayload.
"""

    outline_interaction, used_model = run_with_model_fallback(
        client,
        models,
        {
            "input": outline_prompt,
            "response_format": {
                "type": "text",
                "mime_type": "application/json",
                "schema": TextbookOutlinePayload.model_json_schema(),
            },
            "store": False,
        },
        on_status=on_progress,
        timeout_seconds=45.0,
    )

    outline = TextbookOutlinePayload.model_validate_json(outline_interaction.output_text)
    chapters = outline.chapters[:10]
    if not chapters:
        raise ValueError("Textbook outline returned zero chapters.")

    if on_progress:
        on_progress(f"Outline ready ({len(chapters)} sections via {used_model}). Writing in-depth explanations & inline examples...")

    chapter_models = [used_model] + [m for m in models if m != used_model]

    def _expand_chapter(ch: ChapterPlan) -> tuple[int, list[NoteBlock]]:
        want_diagram = include_diagrams and ch.needsDiagram
        want_image = include_images and ch.needsImage

        visual_guidance = []
        if want_diagram:
            visual_guidance.append(
                f"- Include EXACTLY 1 'diagram' block placed IMMEDIATELY AFTER the concept it explains ({ch.diagramReason or ch.title}).\n"
                '  Mermaid syntax MUST be valid (flowchart TD/LR, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram). Quote labels with special characters like A["Step (1)"].'
            )
        else:
            visual_guidance.append("- Do NOT include any 'diagram' block in this section.")

        if want_image:
            visual_guidance.append(
                f"- Include EXACTLY 1 'image' block placed IMMEDIATELY AFTER its related explanation ({ch.imageReason or ch.title}).\n"
                "  Give a specific, technically accurate illustration 'prompt' without dense text inside the image."
            )
        else:
            visual_guidance.append("- Do NOT include any 'image' block in this section.")

        def_rule = (
            "- Include a highlighted 'definition' block with 'title' (term), 'formalDefinition', simple student-friendly 'text', and 'items' (keywords).\n"
            if ch.sectionKind == "introduction_definition" or ch.chapterNumber == 1
            else ""
        )

        chapter_prompt = f"""You are writing Section {ch.chapterNumber} of complete student study notes on "{topic}" ({subject}, {unit_line.strip() or 'General'}, Level: {level}).

SECTION {ch.chapterNumber}: {ch.title} (Type: {ch.sectionKind})
FOCUS: {ch.focus}
SUBTOPICS TO COVER: {", ".join(ch.subtopics)}

{level_rules}
{subject_rules}
{rag_rule}

SOURCE MATERIAL:
{context_text}

MANDATORY WRITING & EXAMPLE RULES (AIM FOR 650-900 WORDS IN THIS SECTION):
1. Start with one 'heading' block (level=2, text="{ch.chapterNumber}. {ch.title}").
{def_rule}2. Cover EVERY listed subtopic using level=3 'heading' blocks followed by simple, clear, step-by-step explanations ('paragraph' blocks) that explain difficult terminology without drifting off "{topic}".
3. INLINE EXAMPLES FOR EVERY SUBTOPIC (CRITICAL):
   Immediately after explaining each subtopic (NEVER deferred to the end of the document), include:
   - A simple intuitive example
   - A practical or real-world example
   - Where applicable, a technical / 'code' block (with 'language' and 'expectedOutput' populated!) or step-by-step solved numerical derivation.
4. Include a highlighted 'callout' block (variant='exam' or 'warning') for key pitfalls or exam notes where helpful, and 'table' blocks for structured comparisons.
5. VISUALS FOR THIS SECTION:
{chr(10).join(visual_guidance)}
6. Use inline LaTeX ($...$) for formulas/notation.
7. Return valid JSON matching ChapterContentPayload.
"""
        ch_interaction, _ = run_with_model_fallback(
            client,
            chapter_models,
            {
                "input": chapter_prompt,
                "response_format": {
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": ChapterContentPayload.model_json_schema(),
                },
                "store": False,
            },
            timeout_seconds=45.0,
        )
        parsed = ChapterContentPayload.model_validate_json(ch_interaction.output_text)
        return ch.chapterNumber, parsed.blocks

    chapter_results: dict[int, list[NoteBlock]] = {}
    completed = 0
    total = len(chapters)

    with ThreadPoolExecutor(max_workers=5) as pool:
        future_map = {pool.submit(_expand_chapter, ch): ch for ch in chapters}
        for future in as_completed(future_map):
            ch = future_map[future]
            completed += 1
            try:
                num, blocks = future.result(timeout=60)
                chapter_results[num] = blocks
                if on_progress:
                    on_progress(f"Written section {completed}/{total}: {ch.title}")
            except Exception as exc:
                chapter_results[ch.chapterNumber] = [
                    NoteBlock(type="heading", level=2, text=f"{ch.chapterNumber}. {ch.title}"),
                    NoteBlock(
                        type="paragraph",
                        text=f"Section expansion encountered a temporary error ({exc}). Focus: {ch.focus}",
                    ),
                ]

    merged_blocks: list[NoteBlock] = []
    for ch in sorted(chapters, key=lambda c: c.chapterNumber):
        merged_blocks.extend(chapter_results.get(ch.chapterNumber, []))

    resolved_title = (
        outline.title
        if topic.strip().lower() in (outline.title or "").lower()
        else (topic.strip() or outline.title)
    )
    notes = SmartNotesPayload(
        title=resolved_title,
        level=outline.level,
        subjectCategory=outline.subjectCategory or subject_category,
        overview=outline.overview,
        ragNotice=outline.ragNotice,
        blocks=_deduplicate_blocks(merged_blocks),
        examPoints=outline.examPoints,
        quickRevision=outline.quickRevision,
        practiceQuestions=outline.practiceQuestions,
        keyPoints=outline.keyPoints or (outline.quickRevision.keyPoints if outline.quickRevision else []),
        conclusion=outline.conclusion,
        modelUsed=used_model,
    )

    notes = _enforce_visual_limits(notes, include_diagrams=include_diagrams, include_images=include_images)
    _ensure_study_sections_complete(
        client=client,
        models=chapter_models,
        notes=notes,
        topic=topic,
        subject=subject,
        level=level,
        on_progress=on_progress,
    )
    return notes


def generate_structured_notes(
    *,
    topic: str,
    subject: str,
    unit: str = "",
    level: DifficultyLevel,
    chunks: list[RetrievedChunk],
    coverage: str,
    depth: NotesDepth = "comprehensive",
    strict_rag: bool = False,
    include_diagrams: bool = True,
    include_images: bool = True,
    text_model: str | None = None,
    on_progress: Callable[[str], None] | None = None,
) -> SmartNotesPayload:
    """Generate structured student study notes with strict topic relevance, inline examples, and QC."""
    client = _build_client()
    models = resolve_text_models(text_model)
    context_text = _build_context_text(chunks)
    rag_rule = _rag_instruction(coverage, strict_rag, has_sources=bool(chunks))

    if depth == "standard":
        return _generate_standard_notes(
            client=client,
            models=models,
            topic=topic,
            subject=subject,
            unit=unit,
            level=level,
            context_text=context_text,
            rag_rule=rag_rule,
            include_diagrams=include_diagrams,
            include_images=include_images,
            on_progress=on_progress,
        )

    return _generate_comprehensive_notes(
        client=client,
        models=models,
        topic=topic,
        subject=subject,
        unit=unit,
        level=level,
        context_text=context_text,
        rag_rule=rag_rule,
        include_diagrams=include_diagrams,
        include_images=include_images,
        on_progress=on_progress,
    )


def regenerate_single_section(
    *,
    topic: str,
    subject: str,
    unit: str,
    level: DifficultyLevel,
    section_title: str,
    current_blocks: list[dict],
    chunks: list[RetrievedChunk],
    coverage: str,
    strict_rag: bool = False,
    instruction: str | None = None,
    text_model: str | None = None,
) -> list[dict]:
    """Regenerate one h2 section without regenerating the entire notes document."""
    client = _build_client()
    models = resolve_text_models(text_model)
    subject_category, subject_rules = _classify_subject(subject, topic)
    level_rules = _level_guidance(level)
    rag_rule = _rag_instruction(coverage, strict_rag, has_sources=bool(chunks))
    context_text = _build_context_text(chunks)

    had_diagram = any(b.get("type") == "diagram" for b in current_blocks)
    had_image = any(b.get("type") == "image" for b in current_blocks)

    prompt = f"""Regenerate ONLY this single section of student study notes so it is clearer, more complete, and strictly accurate.

TOPIC: {topic}
SUBJECT: {subject or "General"} ({subject_category}) | UNIT: {unit or "N/A"} | LEVEL: {level}
SECTION TITLE: {section_title}
USER REFINEMENT INSTRUCTION: {instruction or "Improve clarity, depth, step-by-step explanation, and inline examples."}

{level_rules}
{subject_rules}
{rag_rule}

SOURCE MATERIAL:
{context_text}

REQUIREMENTS:
1. Start with one 'heading' block (level=2, text="{section_title}").
2. Provide simple, clear subtopic explanations with inline simple, practical, and technical/code examples (with 'expectedOutput' for code).
3. Include at most 1 Mermaid 'diagram' ONLY if genuinely helpful (had_diagram={had_diagram}); omit images unless strictly needed (had_image={had_image}).
4. Return ONLY valid JSON matching ChapterContentPayload.
"""

    interaction, used_model = run_with_model_fallback(
        client,
        models,
        {
            "input": prompt,
            "response_format": {
                "type": "text",
                "mime_type": "application/json",
                "schema": ChapterContentPayload.model_json_schema(),
            },
            "store": False,
        },
        timeout_seconds=40.0,
    )
    parsed = ChapterContentPayload.model_validate_json(interaction.output_text)
    temp_notes = SmartNotesPayload(
        title=topic,
        level=level,
        overview="",
        blocks=_deduplicate_blocks(parsed.blocks),
        keyPoints=[],
        conclusion="",
        modelUsed=used_model,
    )
    enriched = enrich_notes_with_visuals(temp_notes)
    return [b.model_dump() for b in enriched.blocks]


def _enforce_visual_limits(
    notes: SmartNotesPayload,
    *,
    include_diagrams: bool,
    include_images: bool,
) -> SmartNotesPayload:
    diagram_count = 0
    image_count = 0
    filtered: list[NoteBlock] = []

    for block in notes.blocks:
        if block.type == "diagram":
            if not include_diagrams or diagram_count >= MAX_DIAGRAMS:
                continue
            diagram_count += 1
        elif block.type == "image":
            if not include_images or image_count >= MAX_IMAGES:
                continue
            image_count += 1
        filtered.append(block)

    notes.blocks = filtered
    return notes


def enrich_notes_with_visuals(
    notes: SmartNotesPayload,
    on_progress: Callable[[str], None] | None = None,
) -> SmartNotesPayload:
    """Validate/repair Mermaid diagrams and generate AI illustrations concurrently without failing text notes."""
    _validate_and_repair_diagrams(notes)

    image_indices = [idx for idx, b in enumerate(notes.blocks) if b.type == "image"]
    if not image_indices:
        return notes

    if on_progress:
        on_progress(f"Generating {len(image_indices)} educational illustration(s)...")

    def _run_image(block_idx: int) -> tuple[int, dict[str, str]]:
        prompt_text = (notes.blocks[block_idx].prompt or notes.blocks[block_idx].title or notes.title).strip()
        result = generate_educational_image(prompt_text)
        return block_idx, result

    completed = 0
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = {pool.submit(_run_image, idx): idx for idx in image_indices}
        for future in as_completed(futures):
            idx = futures[future]
            completed += 1
            block = notes.blocks[idx]
            try:
                _, generated = future.result(timeout=45)
                block.imageUrl = generated["imageUrl"]
                block.mimeType = generated["mimeType"]
                block.visualStatus = "ready"
                block.visualError = None
            except Exception as exc:
                block.visualStatus = "failed"
                block.visualError = str(exc)
            if on_progress:
                on_progress(f"Processed educational illustration {completed} of {len(image_indices)}")

    return notes
