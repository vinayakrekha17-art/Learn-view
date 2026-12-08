from __future__ import annotations

import os
import time
from types import SimpleNamespace
from typing import Any, Callable

from google import genai
from google.genai import types


DEFAULT_TEXT_MODELS = (
    "gemini-3.5-flash-lite",
    "gemini-4-hydrogen",
    "gemini-4-neon",
    "gemini-4-carbon",
)

DEFAULT_IMAGE_MODELS = (
    "gemini-nano-banana-2.1",
    "gemini-3.1-flash-lite-image",
    "gemini-3-pro-image",
)


def get_api_key() -> str:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Configure GEMINI_API_KEY in LearnView server/.env and restart."
        )
    return api_key


def build_client(api_key: str | None = None) -> genai.Client:
    """Create a GenAI client with SDK internal multi-minute retries disabled."""
    key = api_key or get_api_key()
    return genai.Client(
        api_key=key,
        http_options={"retry_options": {"attempts": 1}},
    )


def resolve_text_models(preferred: str | None = None) -> list[str]:
    env_model = (os.getenv("GEMINI_TEXT_MODEL") or "").strip()
    ordered: list[str] = []
    for candidate in (preferred, env_model, *DEFAULT_TEXT_MODELS):
        if candidate and candidate not in ordered:
            ordered.append(candidate)
    return ordered


def resolve_image_models(preferred: str | None = None) -> list[str]:
    env_model = (os.getenv("GEMINI_IMAGE_MODEL") or "").strip()
    ordered: list[str] = []
    for candidate in (preferred, env_model, *DEFAULT_IMAGE_MODELS):
        if candidate and candidate not in ordered:
            ordered.append(candidate)
    return ordered


def is_free_tier_zero_quota(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "limit: 0" in msg or ("zero" in msg and "quota" in msg)


def _is_transient_error(exc: Exception) -> bool:
    if is_free_tier_zero_quota(exc):
        return False
    msg = str(exc).lower()
    return any(tok in msg for tok in ("503", "service_unavailable", "high demand", "429", "rate limit", "timeout"))


V1BETA_TEXT_FALLBACK_MODELS = (
    "gemini-flash-lite-latest",
    "gemini-3-flash-preview",
    "gemini-flash-latest",
)


def _try_v1beta_generate_content(
    request_kwargs: dict[str, Any],
    on_status: Callable[[str], None] | None = None,
) -> tuple[Any, str] | None:
    """Fallback to Gemini v1beta generate_content when Interactions models hit 503/quota spikes."""
    resp_fmt = request_kwargs.get("response_format") or {}
    schema = resp_fmt.get("schema") if isinstance(resp_fmt, dict) else None
    prompt_input = request_kwargs.get("input")
    if not schema or not isinstance(prompt_input, str):
        return None

    v1beta_client = genai.Client(
        api_key=get_api_key(),
        http_options={"api_version": "v1beta", "retry_options": {"attempts": 1}},
    )
    for fb_model in V1BETA_TEXT_FALLBACK_MODELS:
        for attempt in range(1, 4):
            if on_status:
                msg = (
                    f"Switching to fallback model {fb_model}..."
                    if attempt == 1
                    else f"Retrying {fb_model} after transient error..."
                )
                on_status(msg)
            try:
                resp = v1beta_client.models.generate_content(
                    model=fb_model,
                    contents=prompt_input,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_json_schema=schema,
                    ),
                )
                if getattr(resp, "text", None):
                    return SimpleNamespace(id=f"v1beta_{fb_model}", output_text=resp.text), fb_model
            except Exception as exc:
                if attempt < 3 and _is_transient_error(exc):
                    time.sleep(2.0 * attempt)
                    continue
                break
    return None


def run_with_model_fallback(
    client: Any,
    models: list[str],
    request_kwargs: dict[str, Any],
    on_status: Callable[[str], None] | None = None,
    timeout_seconds: float = 40.0,
) -> tuple[Any, str]:
    """Execute client.interactions.create across candidate models with bounded retry & fast fallback."""
    last_error: Exception | None = None
    primary_error: Exception | None = None
    is_real_client = getattr(client, "models", None) is not None
    resp_fmt = request_kwargs.get("response_format") or {}
    has_json_schema = isinstance(resp_fmt, dict) and bool(resp_fmt.get("schema"))

    for idx, model in enumerate(models):
        max_attempts = 2 if idx == 0 else 1
        for attempt in range(1, max_attempts + 1):
            if on_status:
                if idx == 0 and attempt == 1:
                    on_status(f"Calling model {model}...")
                elif attempt > 1:
                    on_status(f"Retrying {model} after transient error...")
            try:
                call_kwargs = dict(request_kwargs)
                call_kwargs.setdefault("timeout", timeout_seconds)
                interaction = client.interactions.create(model=model, **call_kwargs)
                return interaction, model
            except Exception as exc:
                last_error = exc
                if idx == 0:
                    primary_error = exc
                if is_free_tier_zero_quota(exc):
                    if idx + 1 < len(models):
                        break
                    if is_real_client and has_json_schema:
                        fb = _try_v1beta_generate_content(request_kwargs, on_status=on_status)
                        if fb is not None:
                            return fb
                    raise RuntimeError(str(primary_error or exc)) from exc
                if attempt < max_attempts and _is_transient_error(exc):
                    time.sleep(2.5 * attempt)
                    continue
                if idx + 1 < len(models) and on_status:
                    on_status(f"{model} unavailable; switching to {models[idx + 1]}...")
                break

    if is_real_client and has_json_schema:
        fb = _try_v1beta_generate_content(request_kwargs, on_status=on_status)
        if fb is not None:
            return fb

    raise RuntimeError(f"All candidate Gemini models failed: {primary_error or last_error}") from (primary_error or last_error)
