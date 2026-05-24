"use client";
import { useStore } from "@/lib/store";

export function TelemetryBar() {
  const { telemetry, streaming } = useStore();
  if (!telemetry && !streaming) return null;

  const items: Array<[string, string | number | undefined]> = telemetry
    ? [
        ["latency", telemetry.latency_ms != null ? `${telemetry.latency_ms} ms` : undefined],
        ["in", telemetry.input_tokens],
        ["out", telemetry.output_tokens],
        ["reasoning", telemetry.reasoning_tokens],
        ["total", telemetry.total_tokens],
        ["rounds", telemetry.rounds],
        ["finish", telemetry.finish_reason],
        ["run", telemetry.run_id ? telemetry.run_id.slice(0, 16) : undefined],
      ]
    : [];

  return (
    <div className="border-t border-[var(--border)] bg-[var(--bg-2)] px-3 py-1.5 text-xs flex items-center gap-3 flex-wrap">
      {streaming && <span className="text-blue-400 animate-pulse">● streaming</span>}
      {items
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .map(([k, v]) => (
          <span key={k} className="text-[var(--fg-dim)]">
            <span className="text-gray-500">{k}</span>{" "}
            <span className="text-gray-200 font-mono">{String(v)}</span>
          </span>
        ))}
    </div>
  );
}
