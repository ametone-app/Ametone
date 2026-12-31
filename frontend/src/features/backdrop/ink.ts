// Over your own picture (BDP-14): puts the picture behind the page, and asks for the lettering (inkText.ts) and the soft
// copy behind content (soft.ts) again when something moved, grew or came.
import { create } from "zustand";
import { LIGHT_CAP, type Grid } from "./inkMath";
import type { PictureDone } from "./inkPicture";
import { inkClear, inkNew, inkRest, inkOf, inkWhole } from "./inkText";
import { holdRows } from "./inkGlide";
import { softClear, softMove, softPlace, softPicture } from "./soft";

/** `bright`: the brightest the picture gets (Surfaces makes its glass by it). `adjusting`: the picture is being placed,
 *  which ImageLayer shows live. */
export const useInk = create<{ bright: number; adjusting: boolean }>(() => ({ bright: LIGHT_CAP, adjusting: false }));

const canvas = document.createElement("canvas");
let under: HTMLElement | null = null, main: HTMLElement | null = null;
let picture: { grid: Grid; adaptive: boolean; soft: boolean } | null = null;

const later = { frame: 0, timer: 0 };
/** How long nothing may have scrolled before the lettering changes, and how long after a change of the page. */
const REST = 100, AFTER = 140;
/** Rows that came while it scrolled are measured by themselves; the whole page only once the glide is over. */
const LATER = 800;
let moved = -REST, changed = false, rows = false;
const wait = (ms: number) => { clearTimeout(later.timer); later.timer = window.setTimeout(rested, ms); };
const again = () => { changed = true; wait(AFTER); };
function rested() {
  const since = performance.now() - moved;
  if (since < REST) return wait(REST - since);
  if (changed || !rows || !picture?.adaptive) { if (changed || rows) settle(true); else if (picture?.adaptive) inkRest(picture.grid); return; }
  rows = false; changed = true;
  inkRest(picture.grid);
  wait(LATER);
}
const scrolled = () => {
  moved = performance.now();
  if (!picture || !main) return;
  if (picture.adaptive) { holdRows(); wait(REST); }
  if (picture.soft) later.frame ||= requestAnimationFrame(() => { later.frame = 0; if (picture?.soft) softMove(); });
};
const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(again);
const nodes = typeof MutationObserver === "undefined" ? null : new MutationObserver((list) => {
  if (!picture || !main) return;
  if (picture.adaptive) inkNew(main, picture.grid, list);
  if (picture.adaptive && !picture.soft && performance.now() - moved < REST) { rows = true; wait(REST); } else again();
});

/** Behind the page, where the picture lies; and the page's own element. */
export const inkUnder = (el: HTMLElement | null) => { under = el; settle(); return () => { under = null; }; };
export const inkMain = (el: HTMLElement | null) => {
  main = el;
  if (el) {
    sizes?.observe(el);
    addEventListener("scroll", scrolled, { capture: true, passive: true });
    addEventListener("transitionend", again);
  }
  watch();
  return () => { sizes?.disconnect(); nodes?.disconnect(); removeEventListener("scroll", scrolled, { capture: true }); removeEventListener("transitionend", again); main = null; };
};
/** The page is watched only while it has something to follow. */
function watch() {
  nodes?.disconnect();
  if (main && picture && (picture.adaptive || picture.soft)) nodes?.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-active", "data-away"] });
}

/** A new picture, or none (another background). */
export function setPicture(done: PictureDone | null, adaptive = false) {
  picture = done && { grid: done.grid, adaptive, soft: !!done.soft };
  canvas.width = done?.plain.width ?? 1; canvas.height = done?.plain.height ?? 1;
  if (done) canvas.getContext("bitmaprenderer")?.transferFromImageBitmap(done.plain);
  softPicture(done?.soft ?? null);
  const root = document.documentElement.style, g = done?.grid;
  if (g) { root.setProperty("--ink-h", g.hue.toFixed(0)); root.setProperty("--ink-c", Math.min(1, g.chroma / 0.05).toFixed(2)); }
  useInk.setState({ bright: Math.max(LIGHT_CAP, g?.peak ?? 0) });
  watch();
  settle();
}

/** Everything measured anew: after a new picture, page, size or list, or at rest. `soft`: tones glide. */
export function settle(soft = false) {
  clearTimeout(later.timer);
  changed = rows = false;
  if (under && (picture ? canvas.parentElement !== under : under.firstChild)) under.replaceChildren(...(picture ? [canvas] : []));
  if (!main) return;
  if (!picture) { if (main.dataset.ink) { inkClear(main); delete main.dataset.ink; delete main.dataset.adaptive; } softClear(); return; }
  main.toggleAttribute("data-adaptive", picture.adaptive);
  main.dataset.ink = picture.adaptive ? inkWhole(picture.grid) : "light";
  if (picture.adaptive) inkOf(main, picture.grid, soft); else inkClear(main);
  if (picture.soft) softPlace(main); else softClear();
}
