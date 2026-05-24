"use client";
import { useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { chatStream, chatLoop, saveThread } from "@/lib/api";

export function ChatInput() {
  const {
    thread, currentPath, dirty, streaming, loopMode,
    patchThread, setStreaming, setTelemetry, setLoopMode, markClean,
  } = useStore();
  const [input, setInput] = useState("");
  const [maxRounds, setMaxRounds] = useState(5);
  const abortRef = useRef<AbortController | null>(null);

  if (!thread) return (
    <div className="p-4 text-sm text-[var(--fg-dim)] border-t border-[var(--border)]">
      请在左侧选择一个 thread,或在 workspace/ 下新建一个 .json 文件
    </div>
  );

  async function run() {
    if (!thread || streaming) return;

    if (input.trim()) {
      patchThread((t) => { t.messages.push({ role: "user", content: input.trim() }); });
      setInput("");
    }
    patchThread((t) => { t.messages.push({ role: "assistant", content: "", reasoning_content: "" }); });

    let t0 = useStore.getState().thread!;
    let assistantIdx = t0.messages.length - 1;

    setStreaming(true);
    setTelemetry(null);
    const ac = new AbortController();
    abortRef.current = ac;

    const handlers = {
      onRound: (n: number) => {
        if (n > 1) {
          patchThread((t) => { t.messages.push({ role: "assistant", content: "", reasoning_content: "" }); });
          const cur = useStore.getState().thread!;
          assistantIdx = cur.messages.length - 1;
        }
      },
      onContent: (d: string) => patchThread((t) => { t.messages[assistantIdx].content += d; }),
      onReasoning: (d: string) => patchThread((t) => {
        const m = t.messages[assistantIdx];
        m.reasoning_content = (m.reasoning_content || "") + d;
      }),
      onToolCall: (tc: any) => patchThread((t) => {
        const m = t.messages[assistantIdx];
        m.tool_calls = m.tool_calls || [];
        m.tool_calls.push(tc);
      }),
      onToolResult: (r: any) => patchThread((t) => {
        t.messages.push({
          role: "tool" as const,
          content: typeof r?.result === "string" ? r.result : JSON.stringify(r?.result ?? r),
          tool_call_id: r?.tool_call_id,
          name: r?.name,
        });
      }),
      onTelemetry: (tele: any) => {
        setTelemetry(tele);
        patchThread((t) => { t.telemetry = tele; });
      },
      onError: (msg: string) => patchThread((t) => {
        t.messages[assistantIdx].content += `\n\n[error] ${msg}`;
      }),
      onDone: () => {},
    };

    try {
      const body: any = {
        model: t0.model,
        messages: t0.messages.slice(0, -1),
        tools: t0.tools,
      };
      if (loopMode) {
        body.auto_execute_tools = true;
        body.max_rounds = maxRounds;
        await chatLoop(body, handlers, ac.signal);
      } else {
        await chatStream(body, handlers, ac.signal);
      }
    } catch (e) {
      // surfaced via onError
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function stop() {
    abortRef.current?.abort();
    setStreaming(false);
  }

  async function save() {
    if (!thread || !currentPath) return;
    await saveThread(currentPath, thread);
    markClean();
  }

  return (
    <div className="border-t border-[var(--border)] bg-[var(--bg-2)] p-3">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            run();
          }
        }}
        placeholder="输入 user 消息,⌘/Ctrl + Enter 发送..."
        className="w-full bg-[var(--bg-3)] border border-[var(--border)] rounded p-2 text-sm font-mono min-h-[60px] resize-y"
        disabled={streaming}
      />
      <div className="flex items-center gap-2 mt-2">
        {streaming ? (
          <button onClick={stop} className="px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded text-sm">
            ⏹ Stop
          </button>
        ) : (
          <button onClick={run} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-sm">
            ▶ Run
          </button>
        )}
        <button
          onClick={save}
          disabled={!dirty || !currentPath}
          className="px-3 py-1.5 bg-[var(--bg-3)] hover:bg-[var(--border)] rounded text-sm disabled:opacity-40"
        >
          💾 Save {dirty && "*"}
        </button>
        <label className="flex items-center gap-1.5 text-xs text-[var(--fg-dim)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={loopMode}
            onChange={(e) => setLoopMode(e.target.checked)}
            className="accent-blue-500"
          />
          Loop (auto-exec tools)
        </label>
        {loopMode && (
          <label className="flex items-center gap-1 text-xs text-[var(--fg-dim)]">
            max
            <input
              type="number"
              min={1}
              max={20}
              value={maxRounds}
              onChange={(e) => setMaxRounds(parseInt(e.target.value) || 1)}
              className="w-12 bg-[var(--bg-3)] border border-[var(--border)] rounded px-1 py-0.5 text-xs"
            />
            rounds
          </label>
        )}
        <span className="text-xs text-[var(--fg-dim)] ml-auto">
          {currentPath || "(unsaved)"} · {thread.messages.length} msgs
        </span>
      </div>
    </div>
  );
}
