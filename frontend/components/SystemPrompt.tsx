"use client";
import { useStore } from "@/lib/store";

export function SystemPrompt() {
  const { thread, patchThread } = useStore();
  if (!thread) return null;
  const sysIdx = thread.messages.findIndex((m) => m.role === "system");
  const sysMsg = sysIdx >= 0 ? thread.messages[sysIdx] : null;

  function update(v: string) {
    patchThread((t) => {
      const idx = t.messages.findIndex((m) => m.role === "system");
      if (idx >= 0) t.messages[idx].content = v;
      else t.messages.unshift({ role: "system", content: v });
    });
  }

  return (
    <div className="border-b border-[var(--border)] bg-[var(--bg-2)] p-3">
      <div className="text-xs text-[var(--fg-dim)] mb-1">System prompt</div>
      <textarea
        value={sysMsg?.content ?? ""}
        onChange={(e) => update(e.target.value)}
        placeholder="Enter a system prompt here"
        className="w-full bg-[var(--bg-3)] border border-[var(--border)] rounded p-2 text-sm font-mono min-h-[80px] resize-y"
      />
    </div>
  );
}
