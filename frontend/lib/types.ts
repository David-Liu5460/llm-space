export type Role = "system" | "user" | "assistant" | "tool";

export interface ToolCall {
  id?: string;
  name: string;
  arguments: Record<string, any>;
}

export interface Message {
  role: Role;
  content: string;
  reasoning_content?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
  name?: string;
}

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, any>;
  mock?: Record<string, any>;
}

export interface ModelParams {
  response_format: "text" | "json";
  temperature: number;
  max_tokens: number;
  top_p: number;
  stream: boolean;
}

export interface ModelConfig {
  provider: "doubao" | "openai" | "anthropic";
  name: string;
  params: ModelParams;
}

export interface ThreadMeta {
  id: string;
  created_at?: string;
  author?: string;
  title?: string;
}

export interface Telemetry {
  latency_ms?: number;
  input_tokens?: number;
  output_tokens?: number;
  reasoning_tokens?: number;
  total_tokens?: number;
  rounds?: number;
  finish_reason?: string;
  run_id?: string;
}

export interface Thread {
  version: string;
  meta: ThreadMeta;
  model: ModelConfig;
  tools: ToolDef[];
  messages: Message[];
  telemetry?: Telemetry;
}

export interface ThreadListItem {
  path: string;
  name: string;
  size: number;
  mtime: number;
}

export interface RunSummary {
  run_id: string;
  thread_path?: string;
  model: string;
  rounds: number;
  total_tokens: number;
  latency_ms: number;
  ts: number;
}
