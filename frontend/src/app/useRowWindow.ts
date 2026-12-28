// Long lists and grids on a scrolling page: only the lines near the screen are in the page, the room of the others is kept free.
// All lines are equally high.
import { startTransition, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { flushSync } from "react-dom";

/** Up to this many are drawn whole. */
const WHOLE = 60;
// In screens above and below the one in sight: drawn at once, drawn a moment later, and when more is drawn while scrolling.
const AT_ONCE = 0.05, LATER = 0.8, MORE = 0.4;

/** Lines drawn, and the height of one with the gap after it. */
interface At { from: number; to: number; pitch: number }
interface Now extends At { lines: number; perLine: number }

export interface RowWindow { from: number; to: number; whole: boolean; style: CSSProperties | undefined }

/** What to draw to reach `reach` screens beyond the one in sight; null while at least `enough` is there. */
function wanted(el: HTMLElement | null, d: Now, reach: number, enough: number): At | null {
  if (!el?.checkVisibility()) return null;
  const a = el.children[0], b = el.children[Math.min(el.children.length, (d.to - d.from) * d.perLine) - 1];
  if (!a || !b) return null;
  const top = a.getBoundingClientRect().top;
  const pitch = (b.getBoundingClientRect().bottom - top + (parseFloat(getComputedStyle(el).rowGap) || 0)) / (d.to - d.from);
  if (!(pitch > 8)) return null;
  const start = top - d.from * pitch, h = window.innerHeight, within = (x: number) => Math.min(d.lines, Math.max(0, x));
  const above = (s: number) => within(Math.floor((-h * s - start) / pitch)), under = (s: number) => within(Math.ceil((h * (1 + s) - start) / pitch));
  if (Math.abs(pitch - d.pitch) < 0.05 && d.from <= above(enough) && d.to >= under(enough)) return null;
  return { from: above(reach), to: under(reach), pitch };
}

/** `n`: how many there are, `perLine`: in one line, `first`: lines drawn before anything is measured, `below`: the
 *  container's own padding under the last line, in px. */
export function useRowWindow(box: RefObject<HTMLElement | null>, n: number, perLine = 1, first = 8, below = 0, on = true): RowWindow {
  const whole = !on || n <= WHOLE, lines = Math.ceil(n / perLine);
  const [at, setAt] = useState<At>({ from: 0, to: first, pitch: 56 });
  const from = whole ? 0 : Math.min(at.from, Math.max(0, lines - first)), to = whole ? lines : Math.min(lines, Math.max(at.to, from + first));
  const now = useRef<Now>({ from, to, pitch: at.pitch, lines, perLine });
  const timer = useRef<number | undefined>(undefined);

  // Drawn anew (opened, searched, sorted): the screen first, the rest a moment later.
  useLayoutEffect(() => {
    now.current = { from, to, pitch: at.pitch, lines, perLine };
    window.clearTimeout(timer.current);
    if (whole) return;
    const next = wanted(box.current, now.current, AT_ONCE, 0);
    if (next) setAt(next);
    timer.current = window.setTimeout(() => {
      const more = wanted(box.current, now.current, LATER, MORE);
      if (more) startTransition(() => setAt(more));
    }, 150);
  }, [from, to, at.pitch, lines, perLine, whole, box]);
  useLayoutEffect(() => {
    const el = box.current;
    if (whole || !el) return;
    const onScroll = () => {
      const jumped = wanted(box.current, now.current, LATER, 0), next = jumped ?? wanted(box.current, now.current, LATER, MORE);
      if (jumped) flushSync(() => setAt(jumped)); // past what is drawn: before the next frame
      else if (next) setAt(next);
    };
    const ro = new ResizeObserver(onScroll); // shown again, another text size, another width
    ro.observe(el);
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      ro.disconnect();
      window.clearTimeout(timer.current);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
    };
  }, [whole, box]);

  const room = (count: number) => count * at.pitch;
  return { from: from * perLine, to: Math.min(n, to * perLine), whole, style: whole ? undefined : { paddingTop: room(from), paddingBottom: room(lines - to) + below } };
}
