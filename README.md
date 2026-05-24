# LLM Space

> 本地优先、版本化、可复现的 LLM 调试工作台。
> 对标内部 Harness 形态：多 Provider、多 Tool、Reasoning 可视化、Thread JSON 即文件。

## 特性

- **多 Provider 统一抽象** —— 豆包(火山方舟) / OpenAI 兼容(DeepSeek/Moonshot/...) / Anthropic Messages,一行配置切换
- **Thread = JSON 文件** —— 每次会话存为 `workspace/<topic>/<thread>.json`,天然支持 git diff
- **流式输出 + Reasoning 单独渲染** —— 区分 `content` / `reasoning_content` / `tool_call` / `tool_result`
- **Tools 注册中心** —— JSON Schema 定义工具,支持 Mock 响应,UI 可增删改查并批量挂载
- **自动工具循环 (Auto Loop)** —— 服务端多轮 tool_call → 执行 → 回灌,直到模型给出最终回复
- **Telemetry 持久化** —— 每次运行写入 `workspace/.runs/<run_id>.json`,记录 tokens / 耗时 / 轮数
- **Diff Viewer** —— 并排对比两个 thread 的 model / tools / messages / telemetry
- **Playground UI** —— 文件树 + 模型参数面板 + System Prompt 编辑 + 消息时间线 + 状态条

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Next.js 14 (App Router) + TypeScript + TailwindCSS + Zustand + @microsoft/fetch-event-source |
| 后端 | FastAPI + Pydantic v2 + httpx (异步 SSE) + sse-starlette |
| 流式 | SSE,统一 ChatChunk 协议 (content / reasoning / tool_call / tool_result / round / telemetry / done / error) |
| 存储 | 本地文件系统 (workspace/*.json) + git;运行日志 workspace/.runs/,自定义工具 workspace/.tools/ |

## 目录结构

```
llm-space/
├── backend/                  # FastAPI 后端
│   ├── app/
│   │   ├── main.py           # 入口
│   │   ├── config.py         # 配置 (env)
│   │   ├── models/           # Pydantic schemas
│   │   ├── providers/        # doubao / openai / anthropic 适配
│   │   ├── routers/          # threads / tools / chat / runs
│   │   └── services/         # thread_store / tool_registry / run_log
│   ├── pyproject.toml
│   └── .env.example
├── frontend/                 # Next.js 前端
│   ├── app/                  # App Router 页面
│   ├── components/           # Explorer / ModelBar / ToolsPanel / MessageList / TelemetryBar / DiffViewer / ...
│   └── lib/                  # API client / store / types
├── workspace/                # Thread JSON 存储 (用户数据)
│   ├── .tools/               # 用户自定义工具持久化
│   └── .runs/                # 历史 run 遥测档案
└── docs/                     # 设计文档
```

## 快速开始

### 1. 后端

```bash
cd backend
uv sync
cp .env.example .env
# 编辑 .env,至少填写一个 Provider 的 API Key:
#   ARK_API_KEY        — 豆包/方舟
#   OPENAI_API_KEY     — OpenAI / DeepSeek / Moonshot ...(可同时配 OPENAI_BASE_URL)
#   ANTHROPIC_API_KEY  — Anthropic Claude
uv run uvicorn app.main:app --reload --port 8000
```

### 2. 前端

```bash
cd frontend
pnpm install
pnpm dev
# 访问 http://localhost:3000
```

## API 速览

| Method | Path | 说明 |
|---|---|---|
| GET | `/api/threads` | 列出 workspace 下所有 thread |
| GET | `/api/threads/{path}` | 读取单个 thread |
| PUT | `/api/threads/{path}` | 保存 thread |
| DELETE | `/api/threads/{path}` | 删除 thread |
| GET | `/api/tools` | 列出工具 (内置 + 用户自定义) |
| PUT | `/api/tools/{name}` | 新增/更新自定义工具 |
| DELETE | `/api/tools/{name}` | 删除自定义工具 |
| POST | `/api/tools/{name}/mock` | 调用工具的 Mock 响应 |
| POST | `/api/chat/stream` | 流式单轮调用 (SSE) |
| POST | `/api/chat/loop` | 流式多轮自动 tool 循环 (SSE) |
| GET | `/api/runs` | 列出最近 run 遥测 |
| GET | `/api/runs/{run_id}` | 读取单次 run 完整档案 |

## 路线图

- [x] M1: 单 Provider (豆包) + 基础 Playground + Thread 读写
- [x] M2: OpenAI 兼容 + Anthropic + Provider 统一抽象
- [x] M3: Tools 注册中心 + Mock + 自动工具循环 + UI CRUD
- [x] M4: Telemetry 持久化 + Diff Viewer + Token / 耗时 / 轮数统计
- [ ] M5: 分享链接 + 团队协作 + Tauri 桌面包

## License

MIT
