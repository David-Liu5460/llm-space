"""Run log: persists each execution's request/response to workspace/.runs/<run_id>.json"""
import json
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any
from app.config import settings


def _runs_dir() -> Path:
    p = settings.workspace_path / ".runs"
    p.mkdir(parents=True, exist_ok=True)
    return p


def new_run_id() -> str:
    return datetime.now().strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:6]


def write_run(run_id: str, payload: dict[str, Any]) -> None:
    p = _runs_dir() / f"{run_id}.json"
    p.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def read_run(run_id: str) -> dict[str, Any] | None:
    p = _runs_dir() / f"{run_id}.json"
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def list_runs(limit: int = 50) -> list[dict]:
    items = []
    for f in sorted(_runs_dir().glob("*.json"), reverse=True)[:limit]:
        try:
            j = json.loads(f.read_text(encoding="utf-8"))
            items.append({
                "run_id": f.stem,
                "thread_path": j.get("thread_path", ""),
                "model": j.get("model", {}).get("name", ""),
                "rounds": j.get("rounds", 0),
                "total_tokens": (j.get("usage") or {}).get("total_tokens", 0),
                "latency_ms": j.get("latency_ms", 0),
                "ts": f.stat().st_mtime,
            })
        except Exception:
            continue
    return items
