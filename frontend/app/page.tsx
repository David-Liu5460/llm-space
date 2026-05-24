"use client";
import { useState } from "react";
import { Explorer } from "@/components/Explorer";
import { ModelBar } from "@/components/ModelBar";
import { ToolsPanel } from "@/components/ToolsPanel";
import { SystemPrompt } from "@/components/SystemPrompt";
import { MessageList } from "@/components/MessageList";
import { ChatInput } from "@/components/ChatInput";
import { TelemetryBar } from "@/components/TelemetryBar";
import { DiffViewer } from "@/components/DiffViewer";
import { useStore } from "@/lib/store";

export default function Home() {
  const { thread } = useStore();
  const [diffOpen, setDiffOpen] = useState(false);

  return (
    <div className="flex h-screen">
      <Explorer />
      <main className="flex-1 flex flex-col min-w-0">
        <header className="px-4 py-2 border-b border-[var(--border)] bg-[var(--bg-2)] flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold">Playground</span>
            <span className="text-xs text-[var(--fg-dim)] ml-3">
              {thread?.meta?.title || "未打开 thread"}
            </span>
          </div>
          {thread && (
            <button
              onClick={() => setDiffOpen(true)}
              className="text-xs px-2 py-1 bg-[var(--bg-3)] hover:bg-[var(--border)] rounded"
            >
              ⇆ Diff
            </button>
          )}
        </header>
        {thread ? (
          <>
            <ModelBar />
            <ToolsPanel />
            <SystemPrompt />
            <MessageList />
            <TelemetryBar />
            <ChatInput />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[var(--fg-dim)] text-sm">
            ← 从左侧选择一个 thread 开始
          </div>
        )}
      </main>
      {diffOpen && <DiffViewer onClose={() => setDiffOpen(false)} />}
    </div>
  );
}
