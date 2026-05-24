"use client";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { Message } from "@/lib/types";

export function MessageList() {
  const { thread } = useStore();
  if (!thread) return null;
  const msgs = thread.messages.filter((m) => m.role !== "system");

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-3 space-y-3">
      {msgs.map((m) => {
        const idx = thread.messages.indexOf(m);
        return <MsgItem key={`${idx}-${m.role}`} msg={m} idx={idx} />;
      })}
      {msgs.length === 0 && (
        <div className="text-sm text-[var(--fg-dim)] italic">无对话消息,在下方输入框开始</div>
      )}
    </div>
  );
}

function MsgItem({ msg, idx }: { msg: Message; idx: number }) {
  const { patchThread } = useStore();
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const roleColor: Record<string, string> = {
    user: "text-blue-300",
    assistant: "text-green-300",
    tool: "text-yellow-300",
  };

  if (msg.role === "tool") {
    let pretty = msg.content;
    try { pretty = JSON.stringify(JSON.parse(msg.content), null, 2); } catch {}
    return (
      <div className="border border-yellow-800/50 rounded-lg bg-yellow-950/20">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-yellow-800/50">
          <span className="text-xs uppercase font-semibold text-yellow-300">
            🔩 tool · {msg.name || "(unnamed)"}
            {msg.tool_call_id && (
              <span className="ml-2 text-[var(--fg-dim)] normal-case font-normal">
                {msg.tool_call_id.slice(0, 12)}…
              </span>
            )}
          </span>
          <button
            onClick={() => patchThread((t) => { t.messages.splice(idx, 1); })}
            className="text-xs text-[var(--fg-dim)] hover:text-red-400"
          >
            删除
          </button>
        </div>
        <pre className="text-xs px-3 py-2 whitespace-pre-wrap font-mono text-yellow-100/80">{pretty}</pre>
      </div>
    );
  }

  return (
    <div className="border border-[var(--border)] rounded-lg bg-[var(--bg-2)]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border)]">
        <span className={`text-xs uppercase font-semibold ${roleColor[msg.role] || "text-gray-300"}`}>
          {msg.role}
        </span>
        <button
          onClick={() => patchThread((t) => { t.messages.splice(idx, 1); })}
          className="text-xs text-[var(--fg-dim)] hover:text-red-400"
        >
          删除
        </button>
      </div>
      {msg.reasoning_content && (
        <div className="px-3 py-2 border-b border-[var(--border)] bg-[var(--bg-3)]">
          <button
            onClick={() => setReasoningOpen(!reasoningOpen)}
            className="text-xs text-purple-300 mb-1"
          >
            {reasoningOpen ? "▾" : "▸"} 💭 reasoning ({msg.reasoning_content.length} chars)
          </button>
          {reasoningOpen && (
            <pre className="text-xs text-[var(--fg-dim)] whitespace-pre-wrap font-mono">
              {msg.reasoning_content}
            </pre>
          )}
        </div>
      )}
      <textarea
        value={msg.content}
        onChange={(e) => patchThread((t) => { t.messages[idx].content = e.target.value; })}
        className="w-full bg-transparent p-3 text-sm font-mono min-h-[60px] resize-y outline-none"
      />
      {msg.tool_calls && msg.tool_calls.length > 0 && (
        <div className="px-3 pb-3 space-y-1">
          {msg.tool_calls.map((tc, i) => (
            <div key={i} className="text-xs bg-yellow-900/20 border border-yellow-700/50 rounded p-2 font-mono">
              🔧 <span className="text-yellow-300">{tc.name}</span>
              <span className="text-[var(--fg-dim)]">({JSON.stringify(tc.arguments)})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
