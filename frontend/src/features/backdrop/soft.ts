// Soften Behind Text (BDP-14): a soft copy of the picture, seen only behind the page's content. Each column has a window
// of its own with faded edges that moves with the page, while the copy in it stands still with the picture.
import { bareIn } from "./inkText";
import { tallest } from "./tallest";

interface Win { el: HTMLElement; canvas: HTMLCanvasElement; key: string; a: number; b: number }
const wins: Win[] = [];
let copy: ImageBitmap | null = null, host: HTMLElement | null = null, page: HTMLElement | null = null;

export const softHost = (el: HTMLElement | null) => { host = el; if (el) el.replaceChildren(...wins.map((w) => w.el)); return () => { host = null; }; };
export function softPicture(next: ImageBitmap | null) { copy?.close(); copy = next; for (const w of wins) w.key = ""; }

interface Box { x: number; y: number; r: number; b: number; fixed: boolean }

/** Where content stands: the sidebar, the open list, the player; elsewhere only what has no card behind it. */
function boxes(main: HTMLElement): Box[] {
  const seen = (e: Element) => !e.closest("[data-away]") && (e as HTMLElement).checkVisibility(), out: Box[] = [];
  const box = (r: DOMRect, fixed = false): Box => ({ x: r.left, y: r.top, r: r.right, b: r.bottom, fixed });
  const columns = [...main.querySelectorAll("[data-soft]")].filter(seen);
  for (const c of columns) { const r = c.getBoundingClientRect(); if (r.width && r.height) out.push(box(r)); }
  const panel = document.querySelector("[data-np-panel] > *");
  if (panel && columns.length) out.push(box(panel.getBoundingClientRect(), true));
  const loose: Box[] = [];
  for (const [el, rects] of bareIn(main)) if (!el.closest("[data-soft]") && seen(el)) for (const r of rects) loose.push(box(r));
  // Text close together shares one window.
  for (let i = 0; i < loose.length; i++) for (let j = loose.length - 1; j > i; j--) {
    const p = loose[i]!, q = loose[j]!;
    if (p.x - 60 < q.r && q.x - 60 < p.r && p.y - 32 < q.b && q.y - 32 < p.b) { loose[i] = { x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), r: Math.max(p.r, q.r), b: Math.max(p.b, q.b), fixed: false }; loose.splice(j, 1); j = loose.length; }
  }
  return [...out, ...loose.slice(0, 12)];
}

function make(): Win {
  const el = document.createElement("div"), still = document.createElement("div"), canvas = document.createElement("canvas");
  el.className = "soft-window";
  el.append(still); still.append(canvas);
  host?.append(el);
  const w = { el, canvas, key: "", a: 0, b: 0 };
  wins.push(w);
  return w;
}

/** Long lists: a window reaches a screen and a half past the screen, and is moved on before its end is seen. */
const REACH = 1.5;
export function softPlace(main: HTMLElement) {
  page = main;
  if (!copy || !host) return;
  const [W, H] = tallest(), at = main.getBoundingClientRect(), down = main.scrollTop, k = copy.width / W;
  const narrow = W < 700, pad = narrow ? 14 : 22, list = boxes(main);
  list.forEach((b, i) => {
    const w = wins[i] ?? make(), x = Math.max(0, Math.floor(b.x - pad)), r = Math.min(W, Math.ceil(b.r + pad));
    const y = Math.max(b.y - pad, -H * REACH), e = Math.min(b.b + pad, H * (1 + REACH));
    Object.assign(w.el.style, { display: r > x && e > y ? "" : "none", position: b.fixed ? "fixed" : "absolute", left: `${b.fixed ? x : x - at.left}px`, top: `${b.fixed ? y : y - at.top + down}px`, width: `${r - x}px`, height: `${Math.max(0, e - y)}px` });
    // At the screen's own side there is nothing to fade into.
    w.el.toggleAttribute("data-from", x === 0); w.el.toggleAttribute("data-to", r === W);
    w.a = b.y - pad < y ? y : -Infinity; w.b = b.b + pad > e ? e : Infinity;
    const key = `${x},${r},${W},${H}`;
    if (key === w.key || r <= x) return;
    w.key = key;
    w.canvas.width = Math.max(1, Math.round((r - x) * k)); w.canvas.height = copy!.height;
    w.canvas.style.left = `${x}px`; w.canvas.style.width = `${r - x}px`;
    w.canvas.getContext("2d")!.drawImage(copy!, -x * k, 0);
  });
  for (const w of wins.splice(list.length)) w.el.remove();
  from = scrollNow();
}
let from = 0;
const scrollNow = () => (page ? page.scrollTop - page.getBoundingClientRect().top : 0);
/** While it scrolls: only a window whose cut end comes near is placed anew. */
export function softMove() {
  if (!page || !wins.length) return;
  const by = scrollNow() - from, [, H] = tallest();
  if (wins.some((w) => w.a - by > -H * 0.5 || w.b - by < H * 1.5)) softPlace(page);
}
export function softClear() { for (const w of wins.splice(0)) w.el.remove(); }
