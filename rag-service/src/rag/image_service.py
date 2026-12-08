from __future__ import annotations

import base64
import re
import time
import uuid
from pathlib import Path

from .gemini_client import (
    build_client,
    is_free_tier_zero_quota,
    resolve_image_models,
    resolve_text_models,
    run_with_model_fallback,
)

GENERATED_DIR = Path("generated/notes")

MIME_EXTENSIONS = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
}

_FREE_TIER_RASTER_UNTIL = 0.0

_SVG_SCRIPT_RE = re.compile(r"<\s*script\b[^>]*>.*?<\s*/\s*script\s*>", re.IGNORECASE | re.DOTALL)
_SVG_FOREIGN_RE = re.compile(r"<\s*foreignObject\b[^>]*>.*?<\s*/\s*foreignObject\s*>", re.IGNORECASE | re.DOTALL)
_SVG_EVENT_RE = re.compile(r"\s+on[a-z]+\s*=\s*(['\"]).*?\1", re.IGNORECASE | re.DOTALL)
_SVG_JS_URI_RE = re.compile(r"javascript\s*:", re.IGNORECASE)


def _sanitize_svg(raw_text: str) -> str:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:svg|xml)?\s*\n?", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\n?```\s*$", "", cleaned)

    match = re.search(r"<svg\b[^>]*>.*</svg>", cleaned, flags=re.IGNORECASE | re.DOTALL)
    if not match:
        raise ValueError("SVG fallback did not return valid <svg>...</svg> markup.")

    svg = match.group(0)
    svg = _SVG_SCRIPT_RE.sub("", svg)
    svg = _SVG_FOREIGN_RE.sub("", svg)
    svg = _SVG_EVENT_RE.sub("", svg)
    if _SVG_JS_URI_RE.search(svg):
        raise ValueError("Unsafe javascript: URI found in SVG.")

    if "xmlns=" not in svg[:200]:
        svg = svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"', 1)
    if "viewBox=" not in svg[:240]:
        svg = svg.replace("<svg", '<svg viewBox="0 0 860 440"', 1)
    return svg


def _generate_svg_illustration(prompt: str, output_dir: Path) -> dict[str, str]:
    client = build_client()
    models = resolve_text_models("gemini-3.5-flash-lite")

    svg_prompt = (
        "Create a textbook-grade vector SVG educational illustration.\n\n"
        f"Subject: {prompt}\n\n"
        "STRICT OUTPUT RULES:\n"
        "1. Return ONLY raw valid SVG markup starting with <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 860 440\"> and ending with </svg>.\n"
        "2. Do NOT include markdown fences, scripts, or foreignObject elements.\n"
        "3. Use a clean light canvas (#f8fafc or #ffffff), crisp rounded boxes, distinct color-coded layers/components, directional arrows with markers, and short legible labels (12px-16px sans-serif).\n"
        "4. Ensure zero overlapping text and clear academic textbook visual hierarchy."
    )

    interaction, _ = run_with_model_fallback(
        client,
        models,
        {"input": svg_prompt, "store": False},
        timeout_seconds=25.0,
    )
    svg_markup = _sanitize_svg(interaction.output_text or "")
    filename = f"{uuid.uuid4().hex}.svg"
    (output_dir / filename).write_text(svg_markup, encoding="utf-8")

    return {
        "imageUrl": f"/generated/notes/{filename}",
        "mimeType": "image/svg+xml",
        "filename": filename,
    }


def generate_educational_image(
    prompt: str,
    output_dir: Path = GENERATED_DIR,
) -> dict[str, str]:
    """Generate a raster illustration via Gemini image models, falling back cleanly to vector SVG on Free Tier."""
    global _FREE_TIER_RASTER_UNTIL
    output_dir.mkdir(parents=True, exist_ok=True)
    client = build_client()

    if time.time() >= _FREE_TIER_RASTER_UNTIL:
        image_models = resolve_image_models()
        full_prompt = (
            "Create a clean, textbook-grade educational illustration.\n\n"
            f"Subject: {prompt}\n\n"
            "Requirements:\n"
            "- Scientifically and technically accurate.\n"
            "- Clear composition on a clean light background.\n"
            "- Professional engineering/science textbook style.\n"
            "- Avoid crowded or misspelled text labels; keep visuals clear and uncluttered.\n"
            "- No watermarks, no borders, no stock-photo clutter."
        )

        try:
            interaction, _ = run_with_model_fallback(
                client,
                image_models,
                {"input": full_prompt, "store": False},
                timeout_seconds=25.0,
            )
            output_image = getattr(interaction, "output_image", None)
            if output_image and getattr(output_image, "data", None):
                mime_type = getattr(output_image, "mime_type", None) or "image/png"
                ext = MIME_EXTENSIONS.get(mime_type.lower())
                if not ext:
                    raise ValueError(f"Unsupported generated image format: {mime_type}")

                raw = output_image.data
                image_bytes = base64.b64decode(raw) if isinstance(raw, str) else bytes(raw)
                if len(image_bytes) > 15 * 1024 * 1024:
                    raise ValueError("Generated image exceeds maximum allowed size (15 MB).")

                filename = f"{uuid.uuid4().hex}{ext}"
                (output_dir / filename).write_bytes(image_bytes)
                return {
                    "imageUrl": f"/generated/notes/{filename}",
                    "mimeType": mime_type,
                    "filename": filename,
                }
        except Exception as exc:
            if is_free_tier_zero_quota(exc):
                _FREE_TIER_RASTER_UNTIL = time.time() + 600.0
            # Fall back to vector SVG textbook illustration so Free Tier users still get fast, crisp visuals.

    return _generate_svg_illustration(prompt, output_dir)
