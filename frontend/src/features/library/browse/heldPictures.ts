// Browse's pictures stay in memory, so a switch between groups shows them in its first frame (LIB-86).
import { useEffect } from "react";
import { LOW_MEMORY } from "@/app/lowMemory";

const MOST = LOW_MEMORY ? 24 : 120; // the ones used longest ago go first
const REST_MS = 1500;
const held = new Map<string, HTMLImageElement>();

function hold(src: string) {
  if (!src) return;
  const img = held.get(src) ?? Object.assign(new Image(), { src });
  held.delete(src);
  held.set(src, img);
  if (held.size > MOST) held.delete(held.keys().next().value!);
}

/** Hold the pictures on screen. */
export function useHeld(srcs: string[]) {
  const all = srcs.join("\n");
  useEffect(() => all.split("\n").forEach(hold), [all]);
}

const saver = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
/** Safari has no requestIdleCallback. */
const whenIdle = (fn: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(fn) : setTimeout(fn, 200));

/** Load pictures before they are shown, one of `lists` at a time while the app is idle; not in data saver mode or where
 *  memory is short. A new `key` starts again. */
export function useLoadAhead(key: unknown, lists: () => (() => string[])[]) {
  useEffect(() => {
    if (LOW_MEMORY || saver()) return;
    let on = true;
    const next = (rest: (() => string[])[]) => {
      if (!on || !rest.length) return;
      whenIdle(() => {
        if (!on) return;
        rest[0]!().forEach(hold);
        next(rest.slice(1));
      });
    };
    const t = setTimeout(() => next(lists()), REST_MS);
    return () => { on = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `lists` is made anew on every render; `key` says when it changed
  }, [key]);
}
