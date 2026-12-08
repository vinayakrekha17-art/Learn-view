from __future__ import annotations

import re
from .gemini_client import build_client, resolve_text_models, run_with_model_fallback
from .schemas import DiagramRegenPayload

ALLOWED_DIAGRAM_TYPES = (
    "flowchart",
    "graph",
    "sequenceDiagram",
    "classDiagram",
    "stateDiagram-v2",
    "stateDiagram",
    "erDiagram",
    "mindmap",
    "timeline",
)

UNSAFE_PATTERNS = (
    re.compile(r"<\s*script", re.IGNORECASE),
    re.compile(r"javascript\s*:", re.IGNORECASE),
    re.compile(r"\bon(?:error|load|click|mouseover)\s*=", re.IGNORECASE),
)


def _sanitize_flowchart_lines(lines: list[str]) -> list[str]:
    """Fix common LLM Mermaid v11 flowchart syntax issues without altering diagram meaning."""
    sanitized: list[str] = []
    for raw_line in lines:
        line = re.sub(r",\s*$", "", raw_line.rstrip())

        # Quote edge labels |...| containing special symbols (e.g. parentheses) that break Mermaid v11
        def _fix_edge_label(match: re.Match[str]) -> str:
            inner = match.group(1).strip()
            if inner.startswith('"') and inner.endswith('"') and len(inner) >= 2:
                inner = inner[1:-1]
            inner = inner.replace('"', "'")
            return f'|"{inner}"|'

        line = re.sub(r"\|([^|\n]+)\|", _fix_edge_label, line)

        # Quote unquoted rectangular node labels [text (parens)] when they contain Mermaid-unsafe characters
        def _fix_rect_node(match: re.Match[str]) -> str:
            node_id = match.group(1)
            inner = match.group(2).strip()
            if not inner:
                return match.group(0)
            # Skip special node shapes like [[sub]], [(db)], [/io/], [\io\], ((circle))
            if inner[0] in ('"', "[", "(", "/", "\\", "{"):
                return match.group(0)
            if any(ch in inner for ch in ("(", ")", ":", ",", "'", "&", "#")):
                safe_inner = inner.replace('"', "'")
                return f'{node_id}["{safe_inner}"]'
            return match.group(0)

        line = re.sub(r"\b([A-Za-z_][A-Za-z0-9_-]*)\[([^\]\n]+)\]", _fix_rect_node, line)
        sanitized.append(line)
    return sanitized


def normalize_mermaid(source: str) -> str:
    """Clean markdown fences, escaped newlines, and common syntax quirks from LLM Mermaid source."""
    if not isinstance(source, str):
        return ""
    cleaned = source.strip()
    cleaned = re.sub(r"^```(?:mermaid)?\s*\n?", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\n?```\s*$", "", cleaned)
    if "\\n" in cleaned and "\n" not in cleaned:
        cleaned = cleaned.replace("\\n", "\n")
    cleaned = cleaned.strip()

    lines = cleaned.splitlines()
    non_empty = [ln.strip() for ln in lines if ln.strip() and not ln.strip().startswith("%%")]
    if non_empty and (non_empty[0].startswith("flowchart") or non_empty[0].startswith("graph")):
        lines = _sanitize_flowchart_lines(lines)
        cleaned = "\n".join(lines).strip()
    return cleaned


def validate_mermaid(source: str) -> str:
    """Validate Mermaid diagram header and safety; return normalized Mermaid source."""
    cleaned = normalize_mermaid(source)
    if not cleaned:
        raise ValueError("Empty diagram source.")

    for pattern in UNSAFE_PATTERNS:
        if pattern.search(cleaned):
            raise ValueError("Diagram source contains disallowed HTML/script content.")

    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip() and not ln.strip().startswith("%%")]
    if not lines:
        raise ValueError("Diagram has no renderable statements.")

    first_line = lines[0]
    if not any(first_line.startswith(dtype) for dtype in ALLOWED_DIAGRAM_TYPES):
        raise ValueError(f"Unsupported Mermaid diagram type: '{first_line[:40]}'")

    if len(lines) < 2 and first_line.split()[0] in {"flowchart", "graph", "sequenceDiagram", "classDiagram", "erDiagram"}:
        raise ValueError("Diagram contains no nodes or relationships.")

    return cleaned


def regenerate_mermaid_diagram(
    *,
    topic: str,
    title: str,
    explanation: str,
    context: str,
    current_mermaid: str | None = None,
    text_model: str | None = None,
) -> DiagramRegenPayload:
    """Ask Gemini to generate/fix a single Mermaid diagram for a section."""
    models = resolve_text_models(text_model)
    client = build_client()

    prompt = f"""You are an expert technical diagram author using Mermaid.js.
Generate ONE clean, syntactically valid Mermaid diagram for the following study-note section.

TOPIC: {topic}
DIAGRAM TITLE: {title}
SECTION EXPLANATION: {explanation}
CURRENT DIAGRAM (if fixing/improving):
{current_mermaid or "(none)"}

RETRIEVED SOURCE CONTEXT:
{context or "(none)"}

RULES:
1. Use one of: flowchart TD, flowchart LR, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram, mindmap, timeline.
2. Quote node labels that contain parentheses, brackets, colons, or special symbols, e.g. A["Input Layer (x1..xn)"].
3. Keep labels concise, accurate, and clearly connected with valid Mermaid arrows.
4. Do NOT wrap output in markdown code fences. Return raw Mermaid in the 'mermaid' field.
"""

    interaction, _ = run_with_model_fallback(
        client,
        models,
        {
            "input": prompt,
            "response_format": {
                "type": "text",
                "mime_type": "application/json",
                "schema": DiagramRegenPayload.model_json_schema(),
            },
            "store": False,
        },
    )

    payload = DiagramRegenPayload.model_validate_json(interaction.output_text)
    payload.mermaid = validate_mermaid(payload.mermaid)
    return payload
