"""Tool registry: built-in + user-defined (persisted under workspace/.tools/)."""
import json
from pathlib import Path
from app.config import settings
from app.models.schemas import ToolDef


BUILTIN_TOOLS: list[ToolDef] = [
    ToolDef(
        name="weather_report",
        description="查询指定城市的当前天气",
        parameters={
            "type": "object",
            "properties": {
                "city": {"type": "string", "description": "城市名称,如 上海 / 北京"}
            },
            "required": ["city"],
        },
        mock={
            "上海": {"temp": 25, "weather": "晴", "humidity": 60},
            "北京": {"temp": 22, "weather": "多云", "humidity": 45},
            "_default": {"temp": 20, "weather": "未知", "humidity": 50},
        },
    ),
    ToolDef(
        name="calculator",
        description="计算简单数学表达式",
        parameters={
            "type": "object",
            "properties": {
                "expression": {"type": "string", "description": "数学表达式,如 2+2*3"}
            },
            "required": ["expression"],
        },
        mock={"_default": {"result": "请在真实模式下接入"}},
    ),
]


def _tools_dir() -> Path:
    p = settings.workspace_path / ".tools"
    p.mkdir(parents=True, exist_ok=True)
    return p


def _load_user_tools() -> list[ToolDef]:
    out: list[ToolDef] = []
    for f in sorted(_tools_dir().glob("*.json")):
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            out.append(ToolDef.model_validate(data))
        except Exception:
            continue
    return out


def list_tools() -> list[ToolDef]:
    user = _load_user_tools()
    user_names = {t.name for t in user}
    return user + [t for t in BUILTIN_TOOLS if t.name not in user_names]


def find_tool(name: str) -> ToolDef | None:
    for t in list_tools():
        if t.name == name:
            return t
    return None


def save_tool(tool: ToolDef) -> None:
    p = _tools_dir() / f"{tool.name}.json"
    p.write_text(json.dumps(tool.model_dump(), ensure_ascii=False, indent=2), encoding="utf-8")


def delete_tool(name: str) -> bool:
    p = _tools_dir() / f"{name}.json"
    if p.exists():
        p.unlink()
        return True
    return False


def execute_mock(tool: ToolDef, arguments: dict) -> dict:
    """Look up the tool's mock dict by the first argument value, fallback to _default."""
    if not tool.mock:
        return {"error": f"No mock configured for tool {tool.name}"}
    for v in arguments.values():
        if str(v) in tool.mock:
            return tool.mock[str(v)]
    return tool.mock.get("_default", {"error": "no match"})
