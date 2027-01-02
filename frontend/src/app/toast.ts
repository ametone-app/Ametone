import { friendlyError } from "@/util/friendlyError";
import { say, SHOW_MS } from "./going/messages";

/** The same message again while its toast is still up is dropped (a failing action retried would stack copies). */
const recent = new Map<string, number>();
function fresh(key: string, ms: number): boolean {
  const now = Date.now();
  const until = recent.get(key) ?? 0;
  if (now < until) return false;
  recent.set(key, now + ms);
  return true;
}

/** Error toast; `more` is a second thing it says, on a quiet line of its own. Never cut with an ellipsis: texts are written to fit three lines. */
export function toastError(message: string, more?: string) {
  const text = friendlyError(message);
  if (import.meta.env.DEV && text.length > 90) console.warn(`Toast longer than 90 characters (${text.length}): ${text}`);
  if (!fresh(`e:${text}`, SHOW_MS)) return;
  say(text, true, more);
}

/** Info/success toast: one sentence, and at most one more under it (docs/spec VIS-22). */
export function toastInfo(title: string, more?: string) {
  if (import.meta.env.DEV && title.length > 90) console.warn(`Toast longer than 90 characters (${title.length}): ${title}`);
  if (!fresh(`i:${title}`, SHOW_MS)) return;
  say(title, false, more);
}

/** What was done, with Undo beside it: only for what can be put back whole (docs/spec VIS-58). */
export function toastUndo(title: string, undo: () => void) {
  say(title, false, undefined, undo);
}
