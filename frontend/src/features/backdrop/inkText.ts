// Adaptive Text (BDP-14): each group of text or icon that stands straight on the picture is light or dark by the part of
// the picture behind it. Places are measured when the page changes; while it scrolls only the map is looked up.
import { calm } from "@/app/performance";
import { DARK_ABOVE, type Grid } from "./inkMath";
import { tallest } from "./tallest";

export type Ink = "light" | "dark";
interface Group { anchor: Element; x: number; y: number; w: number; h: number; ink: Ink | ""; rim: boolean }

/** What has a ground of its own keeps the app's colours. */
export const OWN = ":is(.bg-surface, .bg-surface-opaque, .bg-surface-elevated, .bg-bg, .bg-secondary:not(span.overflow-hidden), .bg-primary, .bg-primary-soft, .story-field, .study-picture, input, textarea, span:has(> input), [data-pane], [data-active], [data-toolbar], [data-cover-badge], [class*='bg-bg/'], [data-away], .sr-only)";
/** How far past the middle the ground has to be before the lettering changes, so it does not go to and fro. */
const HOLD = 0.09;
/** The ground this far above and below counts too, so a small spot passing by changes nothing. */
const AROUND = 26;

const groups = new Map<HTMLElement | SVGElement, Group>();
const anchors = new WeakMap<Element, Element>();

/** What the group moves with: the page, or the content of a row that scrolls by itself. */
function anchorOf(el: Element, main: Element): Element {
  const up = el.parentElement;
  if (!up || up === main || el.matches("[data-page]")) return el;
  const known = anchors.get(up);
  if (known?.isConnected) return known;
  const own = /auto|scroll/.test(getComputedStyle(up).overflow) ? el : anchorOf(up, main);
  if (own !== el) anchors.set(up, own);
  return own;
}

/** The part that changes together: a row's title and artist, a button, a picture's stand-in, else the element itself. */
const groupOf = (e: Element) => e.closest<HTMLElement>("[data-row-main] .flex-col, span.overflow-hidden.bg-secondary") ?? e.closest<HTMLElement>("button:not([data-row-main]), a") ?? (e as HTMLElement);

const bare = (e: Element, main: Element) => { const g = e.closest(OWN); return !g || g === main || !main.contains(g); };

function find(root: Element, main: Element, to: Map<Element, DOMRect[]>) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (n) =>
    n.nodeType === 3 ? (n.nodeValue!.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
      : (n as Element).matches(OWN) ? NodeFilter.FILTER_REJECT : n.nodeName === "svg" ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP);
  const range = document.createRange();
  if (root.nodeName === "svg") to.set(groupOf(root), [root.getBoundingClientRect()]);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const e = n.nodeType === 3 ? n.parentElement! : (n as Element), g = groupOf(e);
    if (n.nodeType === 3) range.selectNodeContents(n);
    const box = e.getBoundingClientRect(), r = n.nodeType === 3 ? range.getBoundingClientRect() : box;
    if (r.width && main.contains(g)) (to.get(g) ?? to.set(g, []).get(g)!).push(new DOMRect(r.left, r.top, Math.min(r.width, box.width || r.width), r.height));
  }
}

function measure(root: Element, main: Element) {
  const found = new Map<Element, DOMRect[]>(), at = new Map<Element, DOMRect>();
  if (bare(root, main)) find(root, main, found);
  for (const [el, rects] of found) {
    const anchor = anchorOf(el, main), a = at.get(anchor) ?? at.set(anchor, anchor.getBoundingClientRect()).get(anchor)!;
    const x = Math.min(...rects.map((r) => r.left)), y = Math.min(...rects.map((r) => r.top));
    const old = groups.get(el as HTMLElement);
    groups.set(el as HTMLElement, { anchor, x: x - a.left, y: y - a.top, w: Math.max(...rects.map((r) => r.right)) - x, h: Math.max(...rects.map((r) => r.bottom)) - y, ink: old?.ink ?? "", rim: old?.rim ?? false });
  }
  return found;
}

const drop = (el: HTMLElement | SVGElement) => { delete el.dataset.ink; delete el.dataset.edge; groups.delete(el); };

/** Chooses for the groups on the screen; only what changed is touched. `turn`: while it scrolls; `soft`: with a fade. */
function choose(g: Grid, turn: boolean, soft = false, only?: Iterable<Element>) {
  const [W, H] = tallest(), at = new Map<Element, DOMRect>(), changed: [HTMLElement | SVGElement, Group, Ink, boolean][] = [];
  for (const el of only ?? groups.keys()) {
    const b = groups.get(el as HTMLElement)!;
    if (!b) continue;
    const a = at.get(b.anchor) ?? at.set(b.anchor, b.anchor.getBoundingClientRect()).get(b.anchor)!, x = a.left + b.x, y = a.top + b.y;
    if (y > H + 80 || y + b.h < -80 || x > W + 80 || x + b.w < -80) { if (b.ink && turn) continue; }
    const s = ground(g, x / W, y / H, (x + b.w) / W, (y + b.h) / H);
    const near = ground(g, x / W, (y - AROUND) / H, (x + b.w) / W, (y + b.h + AROUND) / H).mean * 0.5 + s.mean * 0.5;
    const ink: Ink = near > DARK_ABOVE + (b.ink ? (b.ink === "dark" ? -HOLD : HOLD) : 0) ? "dark" : "light";
    const rim = (turn && b.rim) || (ink === "dark" ? s.low < 0.5 : s.high > 0.36); // an edge once drawn stays while it scrolls
    if (ink !== b.ink || rim !== b.rim) changed.push([el as HTMLElement, b, ink, rim]);
  }
  // The new tone comes in with a short fade: opacity alone, which costs no new colours while it runs.
  const fade = !soft || calm() ? [] : changed.filter(([el, b, ink]) => b.ink && b.ink !== ink && getComputedStyle(el).opacity !== "0");
  for (const [el, b, ink, rim] of changed) {
    b.ink = ink; b.rim = rim;
    el.dataset.ink = ink;
    if (rim) el.dataset.edge = ""; else delete el.dataset.edge;
  }
  for (const [el] of fade) el.animate([{ opacity: 0.2 }, {}], { duration: 260, easing: "ease-out", id: "ink" });
}

/** The mean, darkest and brightest of the picture (as the eye sees it) behind a box, in shares of the screen. */
function ground(g: Grid, x0: number, y0: number, x1: number, y1: number) {
  const cell = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v * n)));
  const ax = cell(x0, g.w), bx = cell(x1, g.w), ay = cell(y0, g.h), by = cell(y1, g.h);
  let sum = 0, low = 1, high = 0;
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { const v = g.root[y * g.w + x]!; sum += v; if (v < low) low = v; if (v > high) high = v; }
  return { mean: sum / ((bx - ax + 1) * (by - ay + 1)), low, high };
}

/** The whole picture's: what is not measured (a line, a hovered row) goes with it. */
export const inkWhole = (g: Grid): Ink => (ground(g, 0, 0, 1, 1).mean > DARK_ABOVE ? "dark" : "light");

/** The open page, all of it. */
export function inkOf(main: HTMLElement, g: Grid) {
  const found = measure(main, main);
  for (const el of [...groups.keys()]) if (!found.has(el)) drop(el);
  choose(g, false);
}
/** While it scrolls the groups change together, a few times a second and not in a swipe: each change draws that part of the
 *  list anew. False: not now, ask again. */
const FAST = 0.35, TOGETHER = 250; // screens a second, ms
let at = 0, when = 0, last = 0;
export function inkMove(main: HTMLElement, g: Grid) {
  const y = main.scrollTop - main.getBoundingClientRect().top, now = performance.now(), fast = Math.abs(y - at) > FAST * innerHeight * (now - when) / 1000;
  at = y; when = now;
  if (fast || now - last < TOGETHER) return false;
  last = now;
  choose(g, true, true);
  return true;
}
/** Rows that just came get theirs before they are first drawn. */
export function inkNew(main: HTMLElement, g: Grid, list: MutationRecord[]) {
  const fresh = new Set<Element>();
  for (const m of list) {
    if (m.type === "attributes") {
      const row = m.target as HTMLElement;
      for (const el of [...groups.keys()]) if (row.contains(el) && !bare(el, main)) drop(el);
      if (bare(row, main)) fresh.add(row);
    } else for (const n of m.addedNodes) if (n.nodeType === 1 && n.isConnected) fresh.add(n as Element);
  }
  // All are measured first and written after, so the page is laid out once.
  const roots = [...fresh].filter((r) => { for (let e = r.parentElement; e && e !== main; e = e.parentElement) if (fresh.has(e)) return false; return true; }), seen: Element[] = [];
  for (const root of roots) seen.push(...measure(root, main).keys());
  if (seen.length) choose(g, false, false, seen);
}
export const inkClear = (main: HTMLElement) => { for (const el of [...groups.keys()]) drop(el); main.querySelectorAll<HTMLElement>("[data-ink]").forEach(drop); };
/** What stands bare on the page, with its places. */
export const bareIn = (main: Element) => { const f = new Map<Element, DOMRect[]>(); find(main, main, f); return f; };
