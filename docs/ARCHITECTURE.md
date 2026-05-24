# Architecture

## 总体

```
┌────────────────────────────────────────────┐
│ Frontend (Next.js 14 App Router)           │
│  ├ Explorer       : 文件树                  │
│  ├ ModelBar       : Provider + 参数          │
│  ├ ToolsPanel     : 工具注册中心 / 挂载/CRUD │
│  ├ SystemPrompt   : 系统提示                │
│  ├ MessageList    : 消息时间线(含 reasoning)│
│  ├ ChatInput      : Run / Stop / Save / Loop │
│  ├ TelemetryBar   : tokens / 耗时 / 轮数     │
│  └ DiffViewer     : 双 thread 并排对比       │
└──────────────┬─────────────────────────────┘
               │ HTTP + SSE (fetch-event-source)
┌──────────────▼─────────────────────────────┐
│ Backend (FastAPI)                          │
│  ├ routers/threads : CRUD                  │
│  ├ routers/tools   : 工具注册中心 + 持久化   │
│  ├ routers/chat    : /stream + /loop (SSE) │
│  ├ routers/runs    : run 历史               │
│  ├ providers/      : doubao/openai/anthropic│
│  └ services/       : thread_store / tool_registry / run_log │
└──────────────┬─────────────────────────────┘
               │
       ┌───────┼─────────┐
       ▼       ▼         ▼
   Doubao   OpenAI 兼容  Anthropic
   (方舟)   (DeepSeek/   (Messages API)
            Moonshot/...)
```

## Thread Schema

每个 thread 是 workspace 下的一个 .json 文件,字段:

- `version`        : schema 版本
- `meta`           : id / title / author / created_at
- `model`          : provider / name / params (temperature / max_tokens / top_p / ...)
- `tools`          : ToolDef[] —— 跟随 thread 走,可与全局注册中心解耦
- `messages`       : Message[] —— role + content + reasoning_content + tool_calls + tool_call_id + name
- `telemetry`      : 可选,记录最近一次执行的耗时 / token / 轮数 / run_id

## SSE 事件

Backend 把不同 Provider 的流统一为以下事件:

| event | data | 出现于 |
|---|---|---|
| `round`       | { round: N }                            | /loop 每轮开头 |
| `reasoning`   | 字符串 delta (思维链)                    | /stream, /loop |
| `content`     | 字符串 delta (正文)                       | /stream, /loop |
| `tool_call`   | { id, name, arguments }                  | /stream, /loop |
| `tool_result` | { tool_call_id, name, result }           | /loop |
| `usage`       | { input_tokens, output_tokens, ... }     | /stream |
| `telemetry`   | { latency_ms, tokens, rounds, run_id }   | /stream, /loop 收尾 |
| `done`        | null                                     | 结束 |
| `error`       | 错误消息                                  | 异常 |

## 工具系统

- **内置工具**: `weather_report`, `calculator`(在 `services/tool_registry.py` 中定义)
- **用户工具**: 通过 PUT `/api/tools/{name}` 持久化到 `workspace/.tools/<name>.json`,同名覆盖内置
- **Mock 执行**: `tool_registry.invoke_mock(name, args)` 按规则返回固定响应,无外部依赖
- **自动循环**: `/api/chat/loop` 服务端循环 → Provider 流式 → 累积 tool_calls → mock 执行 → 回灌 user(tool_result) → 直到无 tool_calls 或 max_rounds

## Telemetry

每次 `/stream` 或 `/loop` 调用都会写入 `workspace/.runs/<run_id>.json`,包含:

```json
{
  "run_id": "20260524-170015-abcd1234",
  "ts": 1761289215.42,
  "model": "doubao-seed-2.0-code",
  "rounds": 2,
  "messages": [...],
  "telemetry": {
    "latency_ms": 3421,
    "input_tokens": 215,
    "output_tokens": 612,
    "reasoning_tokens": 480,
    "total_tokens": 827,
    "rounds": 2,
    "finish_reason": "stop"
  }
}
```

可通过 `GET /api/runs` 与 `GET /api/runs/{run_id}` 查询,前端 TelemetryBar 即时显示当前 run 摘要。

## 扩展 Provider

实现 `ILLMProvider` 并在 `providers/registry.py` 注册即可:

```python
class MyProvider(ILLMProvider):
    async def chat_stream(self, model, messages, tools):
        ...
        yield ChatChunk(type="content", data="hello")
```

## 安全约束

- ARK_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY 仅从 `.env` 读取,**不写入** thread JSON
- thread / tool / run 路径解析均经过 `_safe_path` 检查,拒绝 `..` 路径逃逸
- CORS 默认只放行 `http://localhost:3000`(可通过 `ALLOWED_ORIGINS` 调整)
