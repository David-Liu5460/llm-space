"use client";
import { create } from "zustand";
import { Thread, ThreadListItem, Telemetry } from "./types";

interface State {
  threads: ThreadListItem[];
  currentPath: string | null;
  thread: Thread | null;
  dirty: boolean;
  streaming: boolean;
  telemetry: Telemetry | null;
  loopMode: boolean;
  setThreads: (t: ThreadListItem[]) => void;
  setCurrent: (path: string | null, thread: Thread | null) => void;
  patchThread: (fn: (t: Thread) => void) => void;
  setStreaming: (s: boolean) => void;
  setTelemetry: (t: Telemetry | null) => void;
  setLoopMode: (b: boolean) => void;
  markClean: () => void;
}

export const useStore = create<State>((set, get) => ({
  threads: [],
  currentPath: null,
  thread: null,
  dirty: false,
  streaming: false,
  telemetry: null,
  loopMode: true,
  setThreads: (t) => set({ threads: t }),
  setCurrent: (path, thread) => set({ currentPath: path, thread, dirty: false, telemetry: thread?.telemetry ?? null }),
  patchThread: (fn) => {
    const t = get().thread;
    if (!t) return;
    const next: Thread = JSON.parse(JSON.stringify(t));
    fn(next);
    set({ thread: next, dirty: true });
  },
  setStreaming: (s) => set({ streaming: s }),
  setTelemetry: (t) => set({ telemetry: t }),
  setLoopMode: (b) => set({ loopMode: b }),
  markClean: () => set({ dirty: false }),
}));
