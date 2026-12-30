// What goes on now, for the capsule under the top bar (docs/spec/notices.md). Every status is a `Going` in useGoing.tsx.
import type { ReactNode } from "react";
import { create } from "zustand";

export interface Going {
  key: string;
  icon: ReactNode;
  title: string;
  /** What it does now, or why it waits. */
  note?: string;
  /** 0-100, when it is known. */
  progress?: number;
  /** Someone has to do something, or something cannot be reached: amber. */
  needs?: boolean;
  button?: { label: string; busy?: boolean; onClick: () => void };
  /** What a press on the line opens under it. */
  more?: ReactNode;
  /** A decision that waits: named once beside the mark, then shown with its buttons (NTC-09). */
  ask?: Ask;
}

export interface Ask {
  /** Its few words beside the mark. */
  name: string;
  /** Under its title while it is folded up. */
  short: string;
  /** What Details adds. */
  details?: string;
  buttons: AskButton[];
}
/** `leaves`: a dialog or another page opens, so the capsule closes first. */
export interface AskButton { label: string; look?: "primary" | "ghost"; disabled?: boolean; leaves?: boolean; onClick: () => unknown }

/** Work this page started and waits for (uploads, long work on the server). */
export interface Task { key: string; kind: "upload" | "files" | "index" | "plugin"; title: string; note?: string; progress?: number }

export const useTasks = create<{ tasks: Task[] }>(() => ({ tasks: [] }));
/** What goes on now, in its order. */
export const useGoings = create<{ all: Going[] }>(() => ({ all: [] }));
/** The panel is open. */
export const useGoingOpen = create<{ open: boolean }>(() => ({ open: false }));

let last = 0;

/** Shows `task` in the capsule until `work` is over; `step` changes what it says. */
export async function during<T>(task: Omit<Task, "key">, work: (step: (p: Partial<Omit<Task, "key">>) => void) => Promise<T>): Promise<T> {
  const key = `task-${++last}`;
  useTasks.setState((s) => ({ tasks: [...s.tasks, { ...task, key }] }));
  try {
    return await work((p) => useTasks.setState((s) => ({ tasks: s.tasks.map((t) => (t.key === key ? { ...t, ...p } : t)) })));
  } finally {
    useTasks.setState((s) => ({ tasks: s.tasks.filter((t) => t.key !== key) }));
  }
}

/** How full the capsule is: all that runs taken together; full when nothing says how far it is. */
export function wholeProgress(all: Going[]): number {
  const known = all.flatMap((g) => (g.progress === undefined ? [] : [g.progress]));
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : 100;
}
