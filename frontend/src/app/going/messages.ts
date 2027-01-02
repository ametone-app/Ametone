// The short messages the capsule grows into (docs/spec/notices.md NTC-08): one at a time, 3 seconds each.
import { create } from "zustand";

/** Every message leaves after exactly 3 s; nothing pauses it. */
export const SHOW_MS = 3000;
/** One with a button stays longer, so there is time to press it. */
export const UNDO_MS = 8000;
/** With the one shown at most three; the oldest plain one waiting makes room. */
const MOST = 3;

export interface Message { id: number; text: string; bad: boolean; more?: string; undo?: () => void }

export const useMessages = create<{ now: Message | null; next: Message[] }>(() => ({ now: null, next: [] }));

let last = 0;
let timer: ReturnType<typeof setTimeout> | undefined, since = 0;

/** The one shown goes; the next takes its place. */
export function nextMessage() {
  clearTimeout(timer);
  const [now = null, ...next] = useMessages.getState().next;
  useMessages.setState({ now, next });
  since = Date.now();
  if (now) timer = setTimeout(nextMessage, now.undo && !next.length ? UNDO_MS : SHOW_MS);
}

export function say(text: string, bad: boolean, more?: string, undo?: () => void) {
  const m = { id: ++last, text, bad, more, undo }, { now, next } = useMessages.getState();
  // Errors stand before the plain ones that wait.
  const line = bad ? [...next.filter((x) => x.bad), m, ...next.filter((x) => !x.bad)] : [...next, m];
  while (line.length > MOST - 1) line.splice(Math.max(0, line.findIndex((x) => !x.bad)), 1);
  useMessages.setState({ next: line });
  if (!now || (undo && now.undo)) nextMessage(); // the newest Undo takes the place of the one before it
  else if (now.undo) { // others wait for one with Undo no longer than for a plain one
    clearTimeout(timer);
    timer = setTimeout(nextMessage, Math.max(0, SHOW_MS - (Date.now() - since)));
  }
}
