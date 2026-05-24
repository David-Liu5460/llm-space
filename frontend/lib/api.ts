import { Thread, ThreadListItem, ToolDef, RunSummary, Telemetry } from "./types";
import { fetchEventSource } from "@microsoft/fetch-event-source";

const BASE = "/api";

export async function listThreads(): Promise<ThreadListItem[]> {
  const r = await fetch(`${BASE}/threads`);
  return (await r.json()).items || [];
}
export async function getThread(path: string): Promise<Thread> {
  const r = await fetch(`${BASE}/threads/${path}`);
  if (!r.ok) throw new Error(`getThread failed: ${r.status}`);
  return r.json();
}
export async function saveThread(path: string, thread: Thread): Promise<void> {
  const r = await fetch(`${BASE}/threads/${path}`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(thread),
  });
  if (!r.ok) throw new Error(`saveThread failed: ${r.status}`);
}
export async function listTools(): Promise<ToolDef[]> {
  const r = await fetch(`${BASE}/tools`);
  return (await r.json()).items || [];
}
export async function saveTool(tool: ToolDef): Promise<void> {
  const r = await fetch(`${BASE}/tools/${tool.name}`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(tool),
  });
  if (!r.ok) throw new Error(`saveTool failed: ${r.status}`);
}
export async function deleteTool(name: string): Promise<void> {
  await fetch(`${BASE}/tools/${name}`, { method: "DELETE" });
}
export async function listRuns(limit = 50): Promise<RunSummary[]> {
  const r = await fetch(`${BASE}/runs?limit=${limit}`);
  return (await r.json()).items || [];
}
export async function getRun(runId: string): Promise<any> {
  const r = await fetch(`${BASE}/runs/${runId}`);
  if (!r.ok) throw new Error(`getRun failed: ${r.status}`);
  return r.json();
}

export interface StreamHandlers {
  onRound?: (n: number) => void;
  onContent?: (delta: string) => void;
  onReasoning?: (delta: string) => void;
  onToolCall?: (call: any) => void;
  onToolResult?: (result: any) => void;
  onTelemetry?: (t: Telemetry) => void;
  onDone?: () => void;
  onError?: (msg: string) => void;
}

async function _stream(
  endpoint: "stream" | "loop",
  body: { model: any; messages: any[]; tools: any[]; auto_execute_tools?: boolean; max_rounds?: number },
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  await fetchEventSource(`${BASE}/chat/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
    openWhenHidden: true,
    async onopen(resp) {
      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        throw new Error(`HTTP ${resp.status}: ${text}`);
      }
    },
    onmessage(ev) {
      const event = ev.event || "message";
      let data: any = null;
      try { data = JSON.parse(ev.data).data ?? JSON.parse(ev.data); } catch { data = ev.data; }
      switch (event) {
        case "round": handlers.onRound?.(data?.round || 0); break;
        case "content": handlers.onContent?.(data ?? ""); break;
        case "reasoning": handlers.onReasoning?.(data ?? ""); break;
        case "tool_call": handlers.onToolCall?.(data); break;
        case "tool_result": handlers.onToolResult?.(data); break;
        case "telemetry":
          try { handlers.onTelemetry?.(JSON.parse(ev.data)); } catch { /* */ }
          break;
        case "done": handlers.onDone?.(); break;
        case "error": handlers.onError?.(typeof data === "string" ? data : JSON.stringify(data)); break;
      }
    },
    onerror(err) { handlers.onError?.(String(err)); throw err; },
  });
}

export const chatStream = (body: any, handlers: StreamHandlers, signal?: AbortSignal) =>
  _stream("stream", body, handlers, signal);
export const chatLoop = (body: any, handlers: StreamHandlers, signal?: AbortSignal) =>
  _stream("loop", body, handlers, signal);
