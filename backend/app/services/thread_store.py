"""File-system based thread storage. Each thread is one JSON file under workspace/."""
import json
from pathlib import Path
from app.config import settings
from app.models.schemas import Thread


def _safe_path(rel: str) -> Path:
    """Resolve a relative path safely under workspace_path; reject path escape."""
    base = settings.workspace_path
    p = (base / rel).resolve()
    if not str(p).startswith(str(base)):
        raise ValueError(f"Path escape detected: {rel}")
    return p


def list_threads() -> list[dict]:
    """Walk workspace dir and return tree with relative paths."""
    base = settings.workspace_path
    items: list[dict] = []
    for p in sorted(base.rglob("*.json")):
        rel = p.relative_to(base).as_posix()
        items.append({
            "path": rel,
            "name": p.name,
            "size": p.stat().st_size,
            "mtime": p.stat().st_mtime,
        })
    return items


def read_thread(rel: str) -> Thread:
    p = _safe_path(rel)
    if not p.exists():
        raise FileNotFoundError(rel)
    data = json.loads(p.read_text(encoding="utf-8"))
    return Thread.model_validate(data)


def write_thread(rel: str, thread: Thread) -> None:
    p = _safe_path(rel)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(
        json.dumps(thread.model_dump(), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def delete_thread(rel: str) -> None:
    p = _safe_path(rel)
    if p.exists():
        p.unlink()
