// Which lettering each part of the page has over your own picture (BDP-14), and where the version for it lies. A page has up
// to two areas, one above the other; the boundary between them scrolls with the page, so nothing changes while it moves.
import { create } from "zustand";
import { pageScroller } from "@/app/pageScroll";
import { inkFor, LIGHT_CAP, type Grid } from "./inkMath";
import type { PictureDone } from "./inkPicture";
import { tallest } from "./tallest";

export type Ink = "light" | "dark";
/** `bright`: the brightest the picture gets on this page (Surfaces makes its glass by it). `adjusting`: the
 *  picture is being placed, which ImageLayer shows live. */
export const useInk = create<{ bright: number; adjusting: boolean }>(() => ({ bright: LIGHT_CAP, adjusting: false }));

/** upper: what stands bare above the boundary · edge: the boundary lies within it, on a ground of its own · side: the
 *  sidebar, whose rows go with the area they stand in · bare: text without a card on a page of cards · main: the page; with
 *  `data-cards` all its text stands on cards, and it shows the picture as it is. */
type Kind = "upper" | "edge" | "side" | "bare" | "main";
const parts = new Map<HTMLElement, Kind>();
let picture: { grid: Grid; dark: boolean; sections: boolean } | null = null;
type Version = Ink | "plain";
const versions: Record<Version, HTMLCanvasElement> = { plain: document.createElement("canvas"), light: document.createElement("canvas"), dark: document.createElement("canvas") };
let under: HTMLElement | null = null, over: HTMLElement | null = null;

const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => settle());
const rows = typeof MutationObserver === "undefined" ? null : new MutationObserver(() => settle());

const part = (kind: Kind) => (el: HTMLElement | null) => {
  if (!el) return;
  parts.set(el, kind);
  sizes?.observe(el);
  if (kind === "side") rows?.observe(el, { childList: true, subtree: true });
  return () => {
    parts.delete(el);
    sizes?.unobserve(el);
    queueMicrotask(settle);
  };
};
export const inkUpper = part("upper"), inkEdge = part("edge"), inkSide = part("side"), inkBare = part("bare"), inkMain = part("main");
/** Where the lower area's version lies (behind the page), and the upper one's (in the page, seen through a window). */
export const inkUnder = (el: HTMLElement | null) => { under = el; settle(); return () => { under = null; }; };
export const inkOver = (el: HTMLElement | null) => { over = el; settle(); return () => { over = null; }; };
/** The stretch at a page's end (app/stretch.ts) takes the window with the page: `y` of the page goes to `to(y)`. */
export const stretchInk = (to: ((y: number) => number) | null) => {
  const w = over?.parentElement;
  if (w && ends) w.style.height = `${(to ? to(ends) : ends) + ABOVE}px`;
};
let ends = 0;

const shown = (kind: Kind) => [...parts].find(([el, k]) => k === kind && el.isConnected && el.closest("#app-main") && !el.closest("[data-away]"))?.[0];

/** New versions, or none (another background). */
export function setPicture(done: PictureDone | null, sections: boolean) {
  picture = done && { grid: done.grid, dark: !!done.dark, sections };
  for (const k of ["plain", "light", "dark"] as const) {
    const bmp = done?.[k];
    if (bmp) { versions[k].width = bmp.width; versions[k].height = bmp.height; versions[k].getContext("bitmaprenderer")?.transferFromImageBitmap(bmp); } else versions[k].width = versions[k].height = 1;
  }
  const root = document.documentElement, g = done?.grid;
  if (g) {
    root.style.setProperty("--ink-h", g.hue.toFixed(0));
    root.style.setProperty("--ink-c", Math.min(1, g.chroma / 0.05).toFixed(2));
  }
  settle();
}

const marks = new Map<HTMLElement, Ink>();
/** Each marked part gets its lettering; only what changed is touched. */
function markAll(want: Map<HTMLElement, Ink>) {
  for (const el of marks.keys()) if (!want.has(el)) { delete el.dataset.ink; marks.delete(el); }
  for (const [el, ink] of want) if (el.dataset.ink !== ink || marks.get(el) !== ink) { el.dataset.ink = ink; marks.set(el, ink); }
}
/** Without a boundary the window is closed. */
const close = () => { ends = 0; put(over, null); if (over?.parentElement) over.parentElement.style.display = "none"; };
const put = (slot: HTMLElement | null, v: Version | null) => {
  if (slot && (v ? versions[v].parentElement !== slot : slot.firstChild)) slot.replaceChildren(...(v ? [versions[v]] : []));
};

/** Chooses the lettering anew: for a new picture, page, or size, never while scrolling. */
export function settle() {
  const main = shown("main"), upper = shown("upper"), side = shown("side"), open = !!main?.hasAttribute("data-cards") && !shown("bare");
  if (!picture) {
    if (!marks.size && !under?.firstChild) return;
    markAll(new Map());
    close(); put(under, null);
    useInk.setState({ bright: LIGHT_CAP });
    return;
  }
  const units = side ? sideUnits(side) : [];
  const edge = main && !open ? boundary(shown("edge"), upper) : null;
  const [W, H] = tallest(), box = main?.getBoundingClientRect();
  const x0 = box ? box.left / W : 0, x1 = box ? Math.min(1, box.right / W) : 1;
  const of = (y0: number, y1: number): Ink => (picture!.sections && picture!.dark ? inkFor(picture!.grid, x0, y0 / H, x1, y1 / H) : "light");
  const mid = edge ? (edge.a + edge.b) / 2 : 0, two = !!edge && mid > H * 0.12 && mid < H * 0.85 && !!(upper || side);
  let lower = edge && mid < H * 0.85 ? of(mid, H) : of(0, H);
  const above = two ? of(0, mid) : lower;
  if (open) lower = "light";
  const want = new Map<HTMLElement, Ink>();
  if (main) want.set(main, lower);
  if (above === lower || !edge) close();
  else {
    if (upper) want.set(upper, above);
    const gap = side && units.length ? sideGap(units, mid, edge) : null;
    units.forEach((u) => want.set(u.el, gap && u.y > (gap.a + gap.b) / 2 ? lower : above));
    window_(edge, gap && side ? { ...gap, x: side.getBoundingClientRect().right } : null, box!.left, W);
    put(over, above);
  }
  markAll(want);
  put(under, open ? "plain" : lower);
  const dark = !open && (lower === "dark" || above === "dark");
  useInk.setState({ bright: open || dark ? 1 : LIGHT_CAP });
}

interface Edge { a: number; b: number }
/** Where the boundary lies, from the page's top as it is unscrolled: over the toolbar's height, else under the upper part. */
function boundary(edge: HTMLElement | undefined, upper: HTMLElement | undefined): Edge | null {
  if (!upper && !edge) return null;
  const at = pageScroller().scrollTop, r = (edge ?? upper)!.getBoundingClientRect();
  return edge ? { a: r.top + at, b: r.bottom + at } : { a: r.bottom + at, b: r.bottom + at + 24 };
}

interface Unit { el: HTMLElement; y: number; half: number }
/** The sidebar's rows, headings and lines, with the height their picture or text takes. */
function sideUnits(side: HTMLElement): Unit[] {
  const at = pageScroller().scrollTop;
  return [...side.querySelectorAll<HTMLElement>("[data-row-main], [data-group-heading], [role=separator], p")].map((e) => {
    const el = e.matches("[data-row-main]") ? e.parentElement! : e, r = el.getBoundingClientRect(), tile = el.querySelector("[data-row-main] > :first-child")?.getBoundingClientRect().height ?? 22;
    return { el, y: r.top + at + r.height / 2, half: Math.min(r.height, tile) / 2 };
  }).sort((p, q) => p.y - q.y);
}

/** The gap between two rows nearest to the boundary. */
function sideGap(units: Unit[], mid: number, edge: Edge): Edge {
  let best = edge, far = Infinity;
  units.forEach((u, i) => {
    const next = units[i + 1], a = u.y + u.half, b = next ? next.y - next.half : Math.max(edge.b, a + 24), c = (a + b) / 2;
    if (b - a >= 5 && Math.abs(c - mid) < far) { best = b - a > 40 ? { a: c - 20, b: c + 20 } : { a, b }; far = Math.abs(c - mid); }
  });
  return best;
}

/** The window the upper version is seen through: all above the boundary, fading out over it; beside the sidebar's own
 *  boundary the two are joined softly. */
function window_(edge: Edge, side: (Edge & { x: number }) | null, left: number, W: number) {
  const w = over?.parentElement, key = JSON.stringify([edge, side, left, W]);
  if (!w || (key === drawnFor && ends && w.style.display !== "none")) return;
  drawnFor = key;
  const a = Math.floor(Math.min(edge.a, side?.a ?? edge.a)), b = Math.ceil(Math.max(edge.b, side?.b ?? edge.b)), h = b - a;
  const c = document.createElement("canvas");
  c.width = side ? Math.ceil(W / 4) : 1; c.height = h;
  const g = c.getContext("2d")!, img = g.createImageData(c.width, h), ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
  for (let i = 0; i < c.width; i++) {
    const t = side ? ease((i * 4 - side.x) / 20) : 1, from = side ? side.a + (edge.a - side.a) * t : edge.a, to = side ? side.b + (edge.b - side.b) * t : edge.b;
    for (let y = 0; y < h; y++) img.data[(y * c.width + i) * 4 + 3] = Math.round(255 * (1 - ease((a + y + 0.5 - from) / Math.max(1, to - from))));
  }
  g.putImageData(img, 0, 0);
  const mask = `url("${c.toDataURL()}") 0 100% / 100% ${h}px no-repeat, linear-gradient(#000 0 0) 0 0 / 100% calc(100% - ${h - 1}px) no-repeat`;
  ends = b;
  Object.assign(w.style, { display: "", left: `${-left}px`, width: `${W}px`, height: `${b + ABOVE}px`, mask, webkitMask: mask });
}
let drawnFor = "";
/** How far the window reaches over the page's top, for a page pulled down past it. */
const ABOVE = 300;
