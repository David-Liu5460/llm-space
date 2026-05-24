"""Run history endpoints (telemetry archive)."""
from fastapi import APIRouter, HTTPException
from app.services import run_log

router = APIRouter(prefix="/api/runs", tags=["runs"])


@router.get("")
def list_runs(limit: int = 50):
    return {"items": run_log.list_runs(limit=limit)}


@router.get("/{run_id}")
def get_run(run_id: str):
    r = run_log.read_run(run_id)
    if not r:
        raise HTTPException(404, f"run not found: {run_id}")
    return r
