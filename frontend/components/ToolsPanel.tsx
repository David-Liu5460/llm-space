"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { listTools, saveTool, deleteTool } from "@/lib/api";
import { ToolDef } from "@/lib/types";

export function ToolsPanel() {
  const { thread, patchThread } = useStore();
  const [open, setOpen] = useState(false);
  const [registry, setRegistry] = useState<ToolDef[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState("");

  async function refresh() {
    try { setRegistry(await listTools()); } catch {}
  }
  useEffect(() => { refresh(); }, []);

  if (!thread) return null;

  const attached = new Set(thread.tools.map((t) => t.name));

  function toggleAttach(tool: ToolDef) {
    patchThread((t) => {
      const i = t.tools.findIndex((x) => x.name === tool.name);
      if (i >= 0) t.tools.splice(i, 1);
      else t.tools.push(JSON.parse(JSON.stringify(tool)));
    });
  }

  function startEdit(tool?: ToolDef) {
    const tpl: ToolDef = tool || {
      name: "new_tool",
      description: "",
      parameters: { type: "object", properties: {}, required: [] },
      mock: {},
    };
    setEditing(tool?.name || "__new__");
    setDraft(JSON.stringify(tpl, null, 2));
    setErr("");
  }

  async function persist() {
    setErr("");
    let parsed: ToolDef;
    try { parsed = JSON.parse(draft); } catch (e: any) {
      setErr("JSON 解析失败: " + e.message);
      return;
    }
    if (!parsed.name) { setErr("缺少 name 字段"); return; }
    try {
      await saveTool(parsed);
      await refresh();
      setEditing(null);
    } catch (e: any) {
      setErr(String(e));
    }
  }

  async function remove(name: string) {
    if (!confirm(`删除工具 ${name}?`)) return;
    await deleteTool(name);
    await refresh();
  }

  return (
    <div className="border-b border-[var(--border)] bg-[var(--bg-2)]">
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-[var(--bg-3)]"
      >
        <span className="text-[var(--fg-dim)]">Tools</span>
        <span className="text-xs px-1.5 py-0.5 bg-[var(--bg-3)] rounded">{thread.tools.length}</span>
        {thread.tools.map((t) => (
          <span key={t.name} className="text-xs px-2 py-0.5 bg-blue-900/30 border border-blue-700/50 rounded">
            🔧 {t.name}
          </span>
        ))}
        <span className="ml-auto text-[var(--fg-dim)]">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--fg-dim)]">Registry · {registry.length}</span>
            <button
              onClick={() => startEdit()}
              className="px-2 py-0.5 bg-[var(--bg-3)] hover:bg-[var(--border)] rounded"
            >
              + 新建
            </button>
            <button
              onClick={refresh}
              className="px-2 py-0.5 bg-[var(--bg-3)] hover:bg-[var(--border)] rounded"
            >
              ↻
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {registry.map((t) => (
              <div key={t.name} className="flex items-center gap-1 text-xs bg-[var(--bg-3)] rounded border border-[var(--border)]">
                <button
                  onClick={() => toggleAttach(t)}
                  title={t.description}
                  className={`px-2 py-0.5 rounded-l ${attached.has(t.name) ? "text-blue-300" : "text-[var(--fg-dim)]"}`}
                >
                  {attached.has(t.name) ? "☑" : "☐"} {t.name}
                </button>
                <button onClick={() => startEdit(t)} className="px-1 hover:text-blue-300">✎</button>
                <button onClick={() => remove(t.name)} className="px-1 pr-1.5 hover:text-red-400">×</button>
              </div>
            ))}
          </div>
          {editing && (
            <div className="border border-[var(--border)] rounded p-2 bg-[var(--bg-3)]">
              <div className="text-xs text-[var(--fg-dim)] mb-1">编辑工具 · {editing}</div>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-full h-48 bg-[var(--bg)] border border-[var(--border)] rounded p-2 text-xs font-mono"
                spellCheck={false}
              />
              {err && <div className="text-xs text-red-400 mt-1">{err}</div>}
              <div className="flex gap-2 mt-2">
                <button onClick={persist} className="px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs">保存</button>
                <button onClick={() => setEditing(null)} className="px-2 py-1 bg-[var(--bg-2)] hover:bg-[var(--border)] rounded text-xs">取消</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
