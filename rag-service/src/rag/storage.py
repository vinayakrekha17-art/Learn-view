from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

NOTES_DIR = Path("data/notes")
GENERATED_DIR = Path("generated/notes")


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _note_path(note_id: str) -> Path:
    safe_id = "".join(c for c in note_id if c.isalnum() or c in "-_")
    return NOTES_DIR / f"{safe_id}.json"


def save_note(note_data: dict[str, Any], owner_id: str | None = None) -> dict[str, Any]:
    """Persist a note document to disk and return the saved record."""
    NOTES_DIR.mkdir(parents=True, exist_ok=True)
    now = _utc_now_iso()
    note_id = note_data.get("id") or uuid.uuid4().hex[:12]

    record = {
        **note_data,
        "id": note_id,
        "createdAt": note_data.get("createdAt") or now,
        "updatedAt": now,
    }
    if owner_id is not None:
        record["ownerId"] = owner_id
    _note_path(note_id).write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding="utf-8")
    return record


def get_note(note_id: str, owner_id: str | None = None) -> dict[str, Any] | None:
    path = _note_path(note_id)
    if not path.is_file():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    if owner_id is not None and data.get("ownerId") != owner_id:
        return None
    return data


def list_notes(owner_id: str | None = None) -> list[dict[str, Any]]:
    if not NOTES_DIR.exists():
        return []

    summaries = []
    for path in NOTES_DIR.glob("*.json"):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if owner_id is not None and data.get("ownerId") != owner_id:
                continue
            blocks = data.get("blocks") or []
            summaries.append(
                {
                    "id": data.get("id", path.stem),
                    "title": data.get("title", "Untitled Notes"),
                    "topic": data.get("topic", ""),
                    "subject": data.get("subject", "General"),
                    "level": data.get("level", "Beginner"),
                    "diagramCount": sum(1 for b in blocks if b.get("type") == "diagram"),
                    "imageCount": sum(1 for b in blocks if b.get("type") == "image"),
                    "createdAt": data.get("createdAt"),
                    "updatedAt": data.get("updatedAt"),
                }
            )
        except Exception:
            continue

    summaries.sort(key=lambda item: item.get("updatedAt") or "", reverse=True)
    return summaries


def delete_note(note_id: str, owner_id: str | None = None) -> bool:
    path = _note_path(note_id)
    if not path.is_file():
        return False

    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        if owner_id is not None and data.get("ownerId") != owner_id:
            return False
        for block in data.get("blocks") or []:
            if block.get("type") == "image" and block.get("imageUrl"):
                delete_image_file(block["imageUrl"])
    except Exception:
        if owner_id is not None:
            return False

    path.unlink(missing_ok=True)
    return True


def delete_image_file(image_url: str) -> None:
    """Safely delete a generated image file inside generated/notes/ if it exists."""
    if not image_url or not image_url.startswith("/generated/notes/"):
        return
    filename = Path(image_url).name
    target = (GENERATED_DIR / filename).resolve()
    base = GENERATED_DIR.resolve()
    if base in target.parents and target.is_file():
        target.unlink(missing_ok=True)
