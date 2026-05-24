"""Thread CRUD endpoints."""
from fastapi import APIRouter, HTTPException
from app.models.schemas import Thread
from app.services import thread_store

router = APIRouter(prefix="/api/threads", tags=["threads"])


@router.get("")
def list_threads():
    return {"items": thread_store.list_threads()}


@router.get("/{path:path}")
def get_thread(path: str):
    try:
        return thread_store.read_thread(path)
    except FileNotFoundError:
        raise HTTPException(404, f"thread not found: {path}")
    except ValueError as e:
        raise HTTPException(400, str(e))


@router.put("/{path:path}")
def put_thread(path: str, thread: Thread):
    try:
        thread_store.write_thread(path, thread)
        return {"ok": True, "path": path}
    except ValueError as e:
        raise HTTPException(400, str(e))


@router.delete("/{path:path}")
def delete_thread(path: str):
    try:
        thread_store.delete_thread(path)
        return {"ok": True}
    except ValueError as e:
        raise HTTPException(400, str(e))
