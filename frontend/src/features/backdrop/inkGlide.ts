// How Adaptive Text changes at rest (BDP-14): the colour glides to the new tone, row after row from the top.
import { calm } from "@/app/performance";

const MS = 350, EASE = "cubic-bezier(.2, .6, .2, 1)", STEP = 32, LAST = 250;
/** When the colour is halfway between the two tones: with `EASE` that is early. */
const EDGE = 55;
/** Groups whose middles are this close (px) are one row. */
const ROW = 24;
type El = HTMLElement | SVGElement;
/** A group, its middle on the screen, and what sets its new tone. */
export interface Change { el: El; y: number; write: () => void }
type Look = Pick<CSSStyleDeclaration, "color" | "textShadow" | "filter" | "backgroundColor">;

const running = new WeakMap<Element, (() => void)[]>();
/** Ends a glide at once: the group got a ground of its own, or left. */
export function still(el: Element) {
  running.get(el)?.forEach((end) => end());
  running.delete(el);
}

const look = (e: Element): Look => { const { color, textShadow, filter, backgroundColor } = getComputedStyle(e); return { color, textShadow, filter, backgroundColor }; };
const same = (a: Look, b: Look) => a.color === b.color && a.backgroundColor === b.backgroundColor;

/** The edge of letters and icons is slow to draw while it moves: it changes in one step, as the colour is halfway. */
function edgeLater(e: Element, was: Look, ms: number) {
  const { style } = e as El, end = () => { clearTimeout(timer); style.filter = style.textShadow = ""; }, timer = window.setTimeout(end, ms);
  style.filter = was.filter; style.textShadow = was.textShadow;
  return end;
}

/** What shows a colour by itself: text, an icon, a ground. The rest of a group only passes it on. */
const shows = (e: Element) => e.nodeName === "svg" || e.nodeName === "SPAN" || [...e.childNodes].some((n) => n.nodeType === 3);

function row(list: Change[]) {
  const parts = list.map(({ el }) => [el, ...el.querySelectorAll("*:not(svg *)")].filter((e) => e === el || shows(e)).map((e) => [e, look(e)] as const));
  // Buttons fade their colour by themselves: held off, so what is read is the new tone and one motion runs.
  for (const { el, write } of list) { still(el); el.dataset.inkNow = ""; write(); }
  const moves = parts.map((from) => from.map(([e, was]) => [e, was, look(e)] as const));
  list.forEach(({ el }, i) => {
    delete el.dataset.inkNow;
    running.set(el, moves[i]!.flatMap(([e, was, now]) => {
      const ends = was.filter === now.filter && was.textShadow === now.textShadow ? [] : [edgeLater(e, was, EDGE)];
      if (same(was, now)) return ends;
      const from = { color: was.color, backgroundColor: was.backgroundColor }, to = { color: now.color, backgroundColor: now.backgroundColor };
      const a = e.animate([from, to], { duration: MS, easing: EASE, id: "ink" });
      return [...ends, () => a.cancel()];
    }));
  });
}

let turns: number[] = [];
/** Rows whose turn has not come keep their tone; the next rest looks at them again. */
export const holdRows = () => { turns.forEach(clearTimeout); turns = []; };

/** Each group (`y`: its middle on the screen) glides to the tone its `write` sets, a row at a time so no frame does it all. */
export function glide(list: Change[]) {
  if (calm()) return list.forEach((c) => c.write());
  const rows: Change[][] = [];
  let top = -Infinity;
  for (const c of list.sort((a, b) => a.y - b.y)) {
    if (c.y - top > ROW) { rows.push([]); top = c.y; }
    rows.at(-1)!.push(c);
  }
  turns = rows.map((r, i) => window.setTimeout(row, Math.min(i * STEP, LAST), r));
}
