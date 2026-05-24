"use client";
import { useStore } from "@/lib/store";

export function ModelBar() {
  const { thread, patchThread } = useStore();
  if (!thread) return null;
  const m = thread.model;
  const p = m.params;

  return (
    <div className="flex items-center gap-3 p-3 border-b border-[var(--border)] bg-[var(--bg-2)] text-sm flex-wrap">
      <span className="text-[var(--fg-dim)]">Model</span>
      <select
        value={m.provider}
        onChange={(e) => patchThread((t) => { t.model.provider = e.target.value as any; })}
        className="bg-[var(--bg-3)] border border-[var(--border)] rounded px-2 py-1"
      >
        <option value="doubao">doubao</option>
        <option value="openai">openai</option>
      </select>
      <input
        value={m.name}
        onChange={(e) => patchThread((t) => { t.model.name = e.target.value; })}
        className="bg-[var(--bg-3)] border border-[var(--border)] rounded px-2 py-1 w-72"
      />
      <span className="text-[var(--fg-dim)] text-xs">
        response_format: {p.response_format}, temp: {p.temperature}, max_tokens: {p.max_tokens}, top_p: {p.top_p}
      </span>
      <div className="ml-auto flex gap-2">
        <NumInput label="temp" value={p.temperature} onChange={(v) => patchThread((t) => { t.model.params.temperature = v; })} step={0.1} />
        <NumInput label="max" value={p.max_tokens} onChange={(v) => patchThread((t) => { t.model.params.max_tokens = v; })} step={128} />
        <NumInput label="top_p" value={p.top_p} onChange={(v) => patchThread((t) => { t.model.params.top_p = v; })} step={0.05} />
      </div>
    </div>
  );
}

function NumInput({ label, value, onChange, step }: { label: string; value: number; onChange: (v: number) => void; step: number }) {
  return (
    <label className="flex items-center gap-1 text-xs text-[var(--fg-dim)]">
      {label}
      <input
        type="number"
        value={value}
        step={step}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-20 bg-[var(--bg-3)] border border-[var(--border)] rounded px-1 py-0.5 text-[var(--fg)]"
      />
    </label>
  );
}
