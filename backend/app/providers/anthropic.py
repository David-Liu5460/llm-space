"""Anthropic Messages API provider.

Differences from OpenAI:
- system prompt is a top-level field, not a message
- streaming events: message_start / content_block_start / content_block_delta / ...
- tool_use is a content block type, not a delta on assistant message
- usage delivered in message_start (input) and message_delta (output)
"""
import json
from typing import AsyncIterator
import httpx

from app.models.schemas import ChatChunk, Message, ModelConfig, ToolDef
from app.providers.base import ILLMProvider


class AnthropicProvider(ILLMProvider):
    def __init__(self, api_key: str, base_url: str = "https://api.anthropic.com"):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")

    def _build_payload(
        self, model: ModelConfig, messages: list[Message], tools: list[ToolDef]
    ) -> tuple[dict, str]:
        system = ""
        msgs = []
        for m in messages:
            if m.role == "system":
                system += (("\n\n" if system else "") + (m.content or ""))
                continue
            if m.role == "tool":
                # Anthropic uses tool_result content block on user role
                msgs.append({
                    "role": "user",
                    "content": [{
                        "type": "tool_result",
                        "tool_use_id": m.tool_call_id or "",
                        "content": m.content or "",
                    }],
                })
                continue
            if m.role == "assistant" and m.tool_calls:
                blocks: list = []
                if m.content:
                    blocks.append({"type": "text", "text": m.content})
                for tc in m.tool_calls:
                    blocks.append({
                        "type": "tool_use",
                        "id": tc.id or "",
                        "name": tc.name,
                        "input": tc.arguments,
                    })
                msgs.append({"role": "assistant", "content": blocks})
                continue
            msgs.append({"role": m.role, "content": m.content or ""})

        payload: dict = {
            "model": model.name,
            "messages": msgs,
            "max_tokens": model.params.max_tokens,
            "temperature": model.params.temperature,
            "top_p": model.params.top_p,
            "stream": True,
        }
        if system:
            payload["system"] = system
        if tools:
            payload["tools"] = [
                {
                    "name": t.name,
                    "description": t.description,
                    "input_schema": t.parameters,
                }
                for t in tools
            ]
        return payload, system

    async def chat_stream(
        self,
        model: ModelConfig,
        messages: list[Message],
        tools: list[ToolDef],
    ) -> AsyncIterator[ChatChunk]:
        url = f"{self.base_url}/v1/messages"
        headers = {
            "x-api-key": self.api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }
        payload, _ = self._build_payload(model, messages, tools)

        async with httpx.AsyncClient(timeout=httpx.Timeout(60.0, read=300.0)) as client:
            try:
                async with client.stream("POST", url, headers=headers, json=payload) as resp:
                    if resp.status_code != 200:
                        body = await resp.aread()
                        yield ChatChunk(
                            type="error",
                            data=f"HTTP {resp.status_code}: {body.decode('utf-8', 'ignore')}",
                        )
                        return

                    tool_buf: dict[int, dict] = {}
                    input_tokens = 0
                    output_tokens = 0
                    finish_reason = ""
                    current_block_type = ""
                    current_block_idx = -1

                    async for line in resp.aiter_lines():
                        if not line or not line.startswith("data: "):
                            continue
                        try:
                            data = json.loads(line[6:])
                        except json.JSONDecodeError:
                            continue
                        ev = data.get("type", "")

                        if ev == "message_start":
                            msg = data.get("message") or {}
                            input_tokens = (msg.get("usage") or {}).get("input_tokens", 0)
                        elif ev == "content_block_start":
                            current_block_idx = data.get("index", 0)
                            block = data.get("content_block") or {}
                            current_block_type = block.get("type", "")
                            if current_block_type == "tool_use":
                                tool_buf[current_block_idx] = {
                                    "id": block.get("id", ""),
                                    "name": block.get("name", ""),
                                    "arguments": "",
                                }
                        elif ev == "content_block_delta":
                            d = data.get("delta") or {}
                            dt = d.get("type", "")
                            if dt == "text_delta":
                                yield ChatChunk(type="content", data=d.get("text", ""))
                            elif dt == "thinking_delta":
                                yield ChatChunk(type="reasoning", data=d.get("thinking", ""))
                            elif dt == "input_json_delta":
                                idx = data.get("index", 0)
                                if idx in tool_buf:
                                    tool_buf[idx]["arguments"] += d.get("partial_json", "")
                        elif ev == "message_delta":
                            usage = (data.get("usage") or {})
                            output_tokens = usage.get("output_tokens", output_tokens)
                            finish_reason = (data.get("delta") or {}).get("stop_reason", "")
                        elif ev == "message_stop":
                            break

                    for idx in sorted(tool_buf):
                        buf = tool_buf[idx]
                        try:
                            args = json.loads(buf["arguments"]) if buf["arguments"] else {}
                        except json.JSONDecodeError:
                            args = {"_raw": buf["arguments"]}
                        yield ChatChunk(
                            type="tool_call",
                            data={"id": buf["id"], "name": buf["name"], "arguments": args},
                        )

                    yield ChatChunk(
                        type="usage",
                        data={
                            "input_tokens": input_tokens,
                            "output_tokens": output_tokens,
                            "reasoning_tokens": 0,
                            "total_tokens": input_tokens + output_tokens,
                        },
                    )
                    yield ChatChunk(type="done", data={"finish_reason": finish_reason})
            except httpx.HTTPError as e:
                yield ChatChunk(type="error", data=f"Network error: {e}")
