"""Tool registry endpoints with CRUD."""
from fastapi import APIRouter, HTTPException
from app.models.schemas import ToolDef
from app.services import tool_registry

router = APIRouter(prefix="/api/tools", tags=["tools"])


@router.get("")
def list_tools():
    return {"items": [t.model_dump() for t in tool_registry.list_tools()]}


@router.put("/{name}")
def upsert_tool(name: str, tool: ToolDef):
    if tool.name != name:
        raise HTTPException(400, "name mismatch")
    tool_registry.save_tool(tool)
    return {"ok": True}


@router.delete("/{name}")
def delete_tool(name: str):
    ok = tool_registry.delete_tool(name)
    if not ok:
        raise HTTPException(404, f"user tool not found: {name} (built-in tools cannot be deleted)")
    return {"ok": True}


@router.post("/{name}/mock")
def invoke_mock(name: str, arguments: dict):
    t = tool_registry.find_tool(name)
    if not t:
        raise HTTPException(404, f"tool not found: {name}")
    return tool_registry.execute_mock(t, arguments)
