"""Streaming chat endpoint with optional tool loop."""
import json
import time
from fastapi import APIRouter, HTTPException
from sse_starlette.sse import EventSourceResponse

from app.models.schemas import ChatRequest, Message, ToolCall
from app.providers.registry import get_provider
from app.services import tool_registry, run_log

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("/stream")
async def chat_stream(req: ChatRequest):
    """Single-round streaming. Used when caller manages tool loop client-side."""
    try:
        provider = get_provider(req.model.provider)
    except ValueError as e:
        raise HTTPException(400, str(e))

    async def event_gen():
        t0 = time.time()
        run_id = run_log.new_run_id()
        usage: dict = {}
        finish = ""
        async for chunk in provider.chat_stream(req.model, req.messages, req.tools):
            if chunk.type == "usage":
                usage = chunk.data or {}
                continue
            if chunk.type == "done":
                finish = (chunk.data or {}).get("finish_reason", "")
            yield {
                "event": chunk.type,
                "data": json.dumps(
                    {"data": chunk.data, "elapsed_ms": int((time.time() - t0) * 1000)},
                    ensure_ascii=False,
                ),
            }
        latency = int((time.time() - t0) * 1000)
        run_log.write_run(
            run_id,
            {
                "run_id": run_id,
                "model": req.model.model_dump(),
                "messages": [m.model_dump() for m in req.messages],
                "tools": [t.model_dump() for t in req.tools],
                "usage": usage,
                "finish_reason": finish,
                "latency_ms": latency,
                "rounds": 1,
            },
        )
        yield {
            "event": "telemetry",
            "data": json.dumps({"run_id": run_id, "usage": usage, "latency_ms": latency}),
        }

    return EventSourceResponse(event_gen())


@router.post("/loop")
async def chat_loop(req: ChatRequest):
    """Streaming chat with auto tool execution loop.

    On each round:
      1. Stream provider response (forwarded as SSE).
      2. If tool_calls were produced, execute via mock registry, append tool messages.
      3. Continue until no tool_calls or max_rounds reached.
    """
    try:
        provider = get_provider(req.model.provider)
    except ValueError as e:
        raise HTTPException(400, str(e))

    async def event_gen():
        t0 = time.time()
        run_id = run_log.new_run_id()
        msgs = [m.model_copy() for m in req.messages]
        rounds = 0
        agg_usage = {"input_tokens": 0, "output_tokens": 0, "reasoning_tokens": 0, "total_tokens": 0}
        finish = ""

        for r in range(max(1, req.max_rounds)):
            rounds = r + 1
            yield {"event": "round", "data": json.dumps({"round": rounds})}

            assistant_content = ""
            assistant_reasoning = ""
            assistant_tool_calls: list[dict] = []

            async for chunk in provider.chat_stream(req.model, msgs, req.tools):
                if chunk.type == "usage":
                    u = chunk.data or {}
                    for k in agg_usage:
                        agg_usage[k] += u.get(k, 0)
                    continue
                if chunk.type == "done":
                    finish = (chunk.data or {}).get("finish_reason", "")
                if chunk.type == "content":
                    assistant_content += chunk.data or ""
                if chunk.type == "reasoning":
                    assistant_reasoning += chunk.data or ""
                if chunk.type == "tool_call":
                    assistant_tool_calls.append(chunk.data or {})

                yield {
                    "event": chunk.type,
                    "data": json.dumps(
                        {"data": chunk.data, "elapsed_ms": int((time.time() - t0) * 1000)},
                        ensure_ascii=False,
                    ),
                }

            # append assistant message with tool calls
            if assistant_content or assistant_tool_calls or assistant_reasoning:
                msgs.append(Message(
                    role="assistant",
                    content=assistant_content,
                    reasoning_content=assistant_reasoning or None,
                    tool_calls=[ToolCall(**tc) for tc in assistant_tool_calls],
                ))

            # if no tool calls or auto_execute disabled, end loop
            if not assistant_tool_calls or not req.auto_execute_tools:
                break

            # execute each tool call via mock and append tool messages
            for tc in assistant_tool_calls:
                tool = tool_registry.find_tool(tc.get("name", ""))
                if not tool:
                    result = {"error": f"tool not found: {tc.get('name')}"}
                else:
                    result = tool_registry.execute_mock(tool, tc.get("arguments", {}))
                tool_msg = Message(
                    role="tool",
                    content=json.dumps(result, ensure_ascii=False),
                    tool_call_id=tc.get("id", ""),
                    name=tc.get("name", ""),
                )
                msgs.append(tool_msg)
                yield {
                    "event": "tool_result",
                    "data": json.dumps({
                        "tool_call_id": tc.get("id"),
                        "name": tc.get("name"),
                        "result": result,
                    }, ensure_ascii=False),
                }

        latency = int((time.time() - t0) * 1000)
        run_log.write_run(
            run_id,
            {
                "run_id": run_id,
                "model": req.model.model_dump(),
                "messages": [m.model_dump() for m in msgs],
                "tools": [t.model_dump() for t in req.tools],
                "usage": agg_usage,
                "finish_reason": finish,
                "latency_ms": latency,
                "rounds": rounds,
            },
        )
        yield {
            "event": "telemetry",
            "data": json.dumps({
                "run_id": run_id,
                "usage": agg_usage,
                "latency_ms": latency,
                "rounds": rounds,
                "finish_reason": finish,
            }),
        }
        yield {"event": "done", "data": json.dumps({"data": None})}

    return EventSourceResponse(event_gen())
