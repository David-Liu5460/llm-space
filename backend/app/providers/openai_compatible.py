"""OpenAI-compatible provider with usage tracking."""
import json
from typing import AsyncIterator
import httpx

from app.models.schemas import ChatChunk, Message, ModelConfig, ToolDef
from app.providers.base import ILLMProvider


class OpenAICompatibleProvider(ILLMProvider):
    def __init__(self, api_key: str, base_url: str):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")

    def _build_payload(
        self, model: ModelConfig, messages: list[Message], tools: list[ToolDef]
    ) -> dict:
        msgs = []
        for m in messages:
            d: dict = {"role": m.role, "content": m.content or ""}
            if m.tool_calls:
                d["tool_calls"] = [
                    {
                        "id": tc.id or f"call_{i}",
                        "type": "function",
                        "function": {
                            "name": tc.name,
                            "arguments": json.dumps(tc.arguments, ensure_ascii=False),
                        },
                    }
                    for i, tc in enumerate(m.tool_calls)
                ]
            if m.tool_call_id:
                d["tool_call_id"] = m.tool_call_id
            if m.role == "tool" and m.name:
                d["name"] = m.name
            msgs.append(d)

        payload: dict = {
            "model": model.name,
            "messages": msgs,
            "temperature": model.params.temperature,
            "max_tokens": model.params.max_tokens,
            "top_p": model.params.top_p,
            "stream": True,
            "stream_options": {"include_usage": True},  # OpenAI / Doubao both honor this
        }
        if model.params.response_format == "json":
            payload["response_format"] = {"type": "json_object"}
        if tools:
            payload["tools"] = [
                {
                    "type": "function",
                    "function": {
                        "name": t.name,
                        "description": t.description,
                        "parameters": t.parameters,
                    },
                }
                for t in tools
            ]
        return payload

    async def chat_stream(
        self,
        model: ModelConfig,
        messages: list[Message],
        tools: list[ToolDef],
    ) -> AsyncIterator[ChatChunk]:
        url = f"{self.base_url}/chat/completions"
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
        payload = self._build_payload(model, messages, tools)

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
                    finish_reason = ""

                    async for line in resp.aiter_lines():
                        if not line or not line.startswith("data: "):
                            continue
                        data_str = line[6:].strip()
                        if data_str == "[DONE]":
                            break
                        try:
                            data = json.loads(data_str)
                        except json.JSONDecodeError:
                            continue

                        # usage chunk (last)
                        if data.get("usage"):
                            u = data["usage"]
                            yield ChatChunk(
                                type="usage",
                                data={
                                    "input_tokens": u.get("prompt_tokens", 0),
                                    "output_tokens": u.get("completion_tokens", 0),
                                    "reasoning_tokens": (u.get("completion_tokens_details") or {}).get(
                                        "reasoning_tokens", 0
                                    ),
                                    "total_tokens": u.get("total_tokens", 0),
                                },
                            )

                        choices = data.get("choices") or []
                        if not choices:
                            continue
                        ch = choices[0]
                        delta = ch.get("delta") or {}
                        if ch.get("finish_reason"):
                            finish_reason = ch["finish_reason"]

                        rc = delta.get("reasoning_content")
                        if rc:
                            yield ChatChunk(type="reasoning", data=rc)
                        c = delta.get("content")
                        if c:
                            yield ChatChunk(type="content", data=c)

                        for tc in delta.get("tool_calls") or []:
                            idx = tc.get("index", 0)
                            buf = tool_buf.setdefault(
                                idx, {"id": "", "name": "", "arguments": ""}
                            )
                            if tc.get("id"):
                                buf["id"] = tc["id"]
                            fn = tc.get("function") or {}
                            if fn.get("name"):
                                buf["name"] += fn["name"]
                            if fn.get("arguments"):
                                buf["arguments"] += fn["arguments"]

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

                    yield ChatChunk(type="done", data={"finish_reason": finish_reason})
            except httpx.HTTPError as e:
                yield ChatChunk(type="error", data=f"Network error: {e}")
