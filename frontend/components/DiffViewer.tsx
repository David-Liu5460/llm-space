"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { getThread } from "@/lib/api";
import { Thread } from "@/lib/types";

export function DiffViewer({ onClose }: { onClose: () => void }) {
  const { threads, currentPath, thread } = useStore();
  const [comparePath, setComparePath] = useState<string | null>(null);
  const [other, setOther] = useState<Thread | null>(null);

  useEffect(() => {
    if (!comparePath) { setOther(null); return; }
    getThread(comparePath).then(setOther).catch(() => setOther(null));
  }, [comparePath]);

  if (!thread) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="bg-[var(--bg)] border border-[var(--border)] rounded-lg w-full max-w-7xl h-full flex flex-col">
        <div className="flex items-center gap-3 px-4 py-2 border-b border-[var(--border)]">
          <span className="text-sm font-semibold">Diff Viewer</span>
          <span className="text-xs text-[var(--fg-dim)]">{currentPath || "(current)"}</span>
          <span className="text-[var(--fg-dim)]">↔</span>
          <select
            value={comparePath || ""}
            onChange={(e) => setComparePath(e.target.value || null)}
            className="bg-[var(--bg-2)] border border-[var(--border)] rounded px-2 py-1 text-xs"
          >
            <option value="">选择对比 thread...</option>
            {threads.filter((t) => t.path !== currentPath).map((t) => (
              <option key={t.path} value={t.path}>{t.path}</option>
            ))}
          </select>
          <button onClick={onClose} className="ml-auto text-[var(--fg-dim)] hover:text-red-400">关闭</button>
        </div>
        <div className="flex-1 grid grid-cols-2 gap-px bg-[var(--border)] overflow-hidden">
          <ThreadPane title="LEFT" thread={thread} />
          <ThreadPane title="RIGHT" thread={other} />
        </div>
      </div>
    </div>
  );
}

function ThreadPane({ title, thread }: { title: string; thread: Thread | null }) {
  return (
    <div className="bg-[var(--bg)] overflow-y-auto scrollbar-thin">
      <div className="sticky top-0 bg-[var(--bg-2)] px-3 py-1.5 text-xs text-[var(--fg-dim)] border-b border-[var(--border)]">
        {title}
        {thread && (
          <span className="ml-2 text-gray-300">
            {thread.model.provider}/{thread.model.name} · {thread.messages.length} msgs
            {thread.telemetry?.total_tokens != null && ` · ${thread.telemetry.total_tokens} tokens`}
          </span>
        )}
      </div>
      {!thread ? (
        <div className="p-6 text-sm text-[var(--fg-dim)] italic">无</div>
      ) : (
        <div className="p-3 space-y-2">
          <Section label="model">
            <pre className="text-xs font-mono whitespace-pre-wrap text-gray-300">
              {JSON.stringify(thread.model, null, 2)}
            </pre>
          </Section>
          <Section label="tools">
            <pre className="text-xs font-mono whitespace-pre-wrap text-gray-300">
              {thread.tools.map((t) => `🔧 ${t.name}`).join("\n") || "(none)"}
            </pre>
          </Section>
          <Section label="messages">
            <div className="space-y-1">
              {thread.messages.map((m, i) => (
                <div key={i} className="text-xs border border-[var(--border)] rounded p-2">
                  <div className="text-[var(--fg-dim)] uppercase mb-1">{m.role}</div>
                  {m.reasoning_content && (
                    <pre className="text-purple-300/70 whitespace-pre-wrap font-mono text-[10px] mb-1">
                      💭 {m.reasoning_content.slice(0, 240)}{m.reasoning_content.length > 240 ? "…" : ""}
                    </pre>
                  )}
                  <pre className="whitespace-pre-wrap font-mono text-gray-200">{m.content}</pre>
                  {m.tool_calls?.map((tc, j) => (
                    <div key={j} className="text-yellow-300 mt-1">🔧 {tc.name}({JSON.stringify(tc.arguments)})</div>
                  ))}
                </div>
              ))}
            </div>
          </Section>
          {thread.telemetry && (
            <Section label="telemetry">
              <pre className="text-xs font-mono whitespace-pre-wrap text-gray-300">
                {JSON.stringify(thread.telemetry, null, 2)}
              </pre>
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] uppercase text-[var(--fg-dim)] mb-1">{label}</div>
      {children}
    </div>
  );
}
