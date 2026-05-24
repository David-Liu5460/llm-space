"""Pydantic v2 schemas for Thread / Message / Tool / Chat request."""
from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class ToolCall(BaseModel):
    id: Optional[str] = None
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


class Message(BaseModel):
    role: Literal["system", "user", "assistant", "tool"]
    content: str = ""
    reasoning_content: Optional[str] = None
    tool_calls: list[ToolCall] = Field(default_factory=list)
    tool_call_id: Optional[str] = None
    name: Optional[str] = None  # tool name (for role=tool)


class ToolDef(BaseModel):
    name: str
    description: str = ""
    parameters: dict[str, Any] = Field(default_factory=lambda: {"type": "object", "properties": {}})
    mock: dict[str, Any] = Field(default_factory=dict)


class ModelParams(BaseModel):
    response_format: Literal["text", "json"] = "text"
    temperature: float = 1.0
    max_tokens: int = 2048
    top_p: float = 1.0
    stream: bool = True


class ModelConfig(BaseModel):
    provider: Literal["doubao", "openai", "anthropic"] = "doubao"
    name: str = "doubao-seed-1-6-250615"
    params: ModelParams = Field(default_factory=ModelParams)


class ThreadMeta(BaseModel):
    id: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now().isoformat())
    author: str = ""
    title: str = ""


class Telemetry(BaseModel):
    latency_ms: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    reasoning_tokens: int = 0
    total_tokens: int = 0
    rounds: int = 0  # number of LLM round-trips in tool loop
    finish_reason: str = ""
    run_id: str = ""  # references workspace/.runs/<run_id>.json


class Thread(BaseModel):
    version: str = "1.0"
    meta: ThreadMeta = Field(default_factory=ThreadMeta)
    model: ModelConfig = Field(default_factory=ModelConfig)
    tools: list[ToolDef] = Field(default_factory=list)
    messages: list[Message] = Field(default_factory=list)
    telemetry: Optional[Telemetry] = None


class ChatRequest(BaseModel):
    model: ModelConfig
    messages: list[Message]
    tools: list[ToolDef] = Field(default_factory=list)
    auto_execute_tools: bool = False  # when true, run tool_calls via mock and loop
    max_rounds: int = 5


class ChatChunk(BaseModel):
    type: Literal["content", "reasoning", "tool_call", "usage", "done", "error"]
    data: Any = None
