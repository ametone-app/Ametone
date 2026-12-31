// How Adaptive Text changes at rest (BDP-14): the colour with its edge glides to the new tone, row after row from the top.
import { calm } from "@/app/performance";

const MS = 350, EASE = "cubic-bezier(.2, .6, .2, 1)", STEP = 32, LAST = 250;
/** Groups whose middles are this close (px) are one row. */
const ROW = 24;
type El = HTMLElement | SVGElement;
type Look = Pick<CSSStyleDeclaration, "color" | "textShadow" | "filter" | "backgroundColor">;

const running = new WeakMap<Element, Animation[]>();
/** Ends a glide at once: the group got a ground of its own, or left. */
export function still(el: Element) {
  running.get(el)?.forEach((a) => a.cancel());
  running.delete(el);
}

const look = (e: Element): Look => { const { color, textShadow, filter, backgroundColor } = getComputedStyle(e); return { color, textShadow, filter, backgroundColor }; };
const same = (a: Look, b: Look) => a.color === b.color && a.textShadow === b.textShadow && a.filter === b.filter && a.backgroundColor === b.backgroundColor;

/** `write` sets the new tones; the groups in `list` (`y`: their middle on the screen) glide from what they show now. */
export function glide(list: { el: El; y: number }[], write: () => void) {
  if (!list.length || calm()) return write();
  const parts = list.sort((a, b) => a.y - b.y).map(({ el, y }) => ({ el, y, from: [el, ...el.querySelectorAll("*:not(svg *)")].map((e) => [e, look(e)] as const) }));
  // Buttons fade their colour by themselves: held off, so what is read is the new tone and one motion runs.
  for (const { el } of parts) { still(el); el.dataset.inkNow = ""; }
  write();
  let row = -1, top = -Infinity;
  const runs = parts.map(({ el, y, from }) => {
    if (y - top > ROW) { row++; top = y; }
    return { el, delay: Math.min(row * STEP, LAST), moves: from.map(([e, was]) => [e, was, look(e)] as const).filter(([, was, now]) => !same(was, now)) };
  });
  for (const { el, delay, moves } of runs) {
    delete el.dataset.inkNow;
    running.set(el, moves.map(([e, was, now]) => e.animate([{ ...was }, { ...now }], { duration: MS, delay, easing: EASE, fill: "backwards", id: "ink" })));
  }
}
