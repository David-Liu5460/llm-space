"use client";
import { useEffect } from "react";
import { listThreads, getThread } from "@/lib/api";
import { useStore } from "@/lib/store";

export function Explorer() {
  const { threads, currentPath, setThreads, setCurrent } = useStore();

  useEffect(() => {
    listThreads().then(setThreads).catch(console.error);
  }, [setThreads]);

  async function open(path: string) {
    try {
      const t = await getThread(path);
      setCurrent(path, t);
    } catch (e) {
      console.error(e);
    }
  }

  const groups: Record<string, typeof threads> = {};
  for (const t of threads) {
    const parts = t.path.split("/");
    const folder = parts.length > 1 ? parts[0] : "(root)";
    (groups[folder] ||= []).push(t);
  }

  return (
    <aside className="w-64 border-r border-[var(--border)] bg-[var(--bg-2)] overflow-y-auto scrollbar-thin">
      <div className="p-3 text-xs font-semibold text-[var(--fg-dim)] uppercase tracking-wider">
        Explorer
      </div>
      <div className="px-2 pb-4 text-sm">
        {Object.entries(groups).map(([folder, items]) => (
          <div key={folder} className="mb-2">
            <div className="px-2 py-1 text-[var(--fg-dim)] text-xs">📁 {folder}</div>
            {items.map((it) => (
              <button
                key={it.path}
                onClick={() => open(it.path)}
                className={`w-full text-left px-3 py-1 rounded hover:bg-[var(--bg-3)] truncate ${
                  currentPath === it.path ? "bg-[var(--bg-3)] text-blue-400" : ""
                }`}
                title={it.path}
              >
                📄 {it.name}
              </button>
            ))}
          </div>
        ))}
        {threads.length === 0 && (
          <div className="px-3 py-2 text-[var(--fg-dim)] text-xs">
            workspace 为空
          </div>
        )}
      </div>
    </aside>
  );
}
