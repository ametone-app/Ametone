// Clear glass, and Tinted on a computer: every surface bends what is behind it, more and more towards its edge. The surface
// is blurred and tinted as a whole (glass.css); strips along its edge bend that finished glass. The bend begins at nothing,
// so no seam shows, and only the strips cost: a filter over a whole card took five of six frames.
import { dress, FLOATS, layerOf, refit, sizeOf, undress } from "./floats";

const NS = "http://www.w3.org/2000/svg";
/** How far in the bend starts, the same on every surface, and how much of a low one it may take. */
const EDGE = 26, OF_HEIGHT = 0.4;
/** How much of its light a point behind a bar or a menu keeps, by its brightness in quarters: small text reads on white
 *  too (VIS-35), and a colour stays that colour. */
const TONE = "1 1 0.8 0.57 0.44";
const GREY = "0.2126 0.7152 0.0722 0 0 ".repeat(3) + "0 0 0 1 0";

export const CARDS = "#app-main :is(.bg-surface, .relative.bg-surface-opaque):not(.bg-surface .bg-surface, [data-pane], [data-pane] .bg-surface)";
const PANES = `[data-pane]:not([data-pane="queue"]), [data-search-field], .going, ${CARDS}`;

/** `ends`: which edges bend. A bar only at its foot, a sheet not at the screen's lower edge. */
interface Shape { w: number; h: number; ends: "all" | "foot" | "head" }
interface Strip { x: number; y: number; w: number; h: number; map: string }

/** Where the points of a part of the surface take their picture from: red across, green down, 128 is their own place. */
function part({ w, h, ends }: Shape, R: number, x: number, y: number, pw: number, ph: number) {
  const c = document.createElement("canvas");
  c.width = pw; c.height = ph;
  const g = c.getContext("2d")!, map = g.createImageData(pw, ph);
  for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
    const px = x + i + 0.5 - w / 2, py = y + j + 0.5 - h / 2;
    const qx = ends === "foot" ? -1 : Math.abs(px) - (w / 2 - R), qy = (ends === "foot" && py < 0) || (ends === "head" && py > 0) ? -1 : Math.abs(py) - (h / 2 - R);
    const both = qx > 0 && qy > 0, l = both ? Math.hypot(qx, qy) : Math.max(qx, qy), u = Math.min(1, Math.max(0, l / R)), s = 127 * u * u;
    const nx = both ? qx / l : qx > qy ? 1 : 0, ny = both ? qy / l : qx > qy ? 0 : 1;
    map.data.set([128 - s * nx * Math.sign(px), 128 - s * ny * Math.sign(py), 128, 255], (j * pw + i) * 4);
  }
  g.putImageData(map, 0, 0);
  return c;
}

/** The strips of a surface. Corners are worked out whole, a side as one line that is stretched, so size costs nothing. */
function draw(shape: Shape): { strips: Strip[]; scale: number } {
  const { w, h, ends } = shape, t = Math.floor(Math.min(EDGE, h * OF_HEIGHT, w / 2)), cx = w >> 1, cy = h >> 1, strips: Strip[] = [];
  const add = (x: number, y: number, sw: number, sh: number, paint: (g: CanvasRenderingContext2D) => void) => {
    if (sw <= 0 || sh <= 0) return;
    const c = document.createElement("canvas");
    c.width = sw; c.height = sh;
    const g = c.getContext("2d")!;
    g.imageSmoothingEnabled = false;
    paint(g);
    strips.push({ x, y, w: sw, h: sh, map: c.toDataURL() });
  };
  const across = (y: number) => add(0, y, w, t, (g) => {
    g.drawImage(part(shape, t, cx, y, 1, t), 0, 0, w, t);
    if (ends === "foot") return;
    g.drawImage(part(shape, t, 0, y, t, t), 0, 0);
    g.drawImage(part(shape, t, w - t, y, t, t), w - t, 0);
  });
  const down = (x: number, high: number) => add(x, t, t, high, (g) => g.drawImage(part(shape, t, x, cy, t, 1), 0, 0, t, high));
  if (ends !== "foot") across(0);
  if (ends !== "head") across(h - t);
  if (ends !== "foot") for (const x of [0, w - t]) down(x, h - (ends === "head" ? t : 2 * t));
  return { strips, scale: t };
}

const drawn = new Map<string, ReturnType<typeof draw>>();
const KEEP = 48;
function drawOnce(key: string, shape: Shape) {
  const known = drawn.get(key) ?? draw(shape);
  drawn.delete(key);
  drawn.set(key, known);
  if (drawn.size > KEEP) drawn.delete(drawn.keys().next().value!);
  return known;
}

const make = (tag: string, at: Record<string, string | number> = {}, ...inside: Element[]) => {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, String(at[k]));
  e.append(...inside);
  return e;
};
/** Take light from what is bright in `from`. */
const tone = (from: string) => [
  make("feColorMatrix", { in: from, type: "matrix", values: GREY }),
  make("feComponentTransfer", { result: "keep" }, ...["R", "G", "B"].map((c) => make(`feFunc${c}`, { type: "table", tableValues: TONE }))),
  make("feComposite", { in: from, in2: "keep", operator: "arithmetic", k1: 1, k2: 0, k3: 0, k4: 0 }),
];

let defs: Element | null = null;
let count = 0;

/** Bend one surface at its size now. `known`: only when its maps are there already, so nothing is worked out in this frame. */
function shape(pane: HTMLElement, known = false) {
  const s = getComputedStyle(pane), n = (v: string) => parseFloat(v) || 0, box = sizeOf(pane), left = n(s.borderLeftWidth), top = n(s.borderTopWidth);
  const w = Math.round(box.w + left + n(s.borderRightWidth)), h = Math.round(box.h + top + n(s.borderBottomWidth));
  const host = layerOf(pane), own = getComputedStyle(host), r = n(own.borderTopLeftRadius);
  const ends = pane.dataset.pane === "bar" ? "foot" : r > 0 && !n(own.borderBottomLeftRadius) ? "head" : "all", key = `${w}x${h} ${ends}`;
  if (pane.dataset.bend === key) return;
  release(pane);
  if (w < 24 || h < 16 || (known && !drawn.has(key))) return;
  const { strips, scale } = drawOnce(key, { w, h, ends });
  for (const { x, y, w: sw, h: sh, map } of strips) {
    const id = `bend${++count}`, all = { x: 0, y: 0, width: sw, height: sh }, strip = document.createElement("div");
    defs!.append(make("filter", { id, ...all, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" },
      make("feImage", { href: map, ...all, result: "map", preserveAspectRatio: "none" }),
      make("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale, xChannelSelector: "R", yChannelSelector: "G" })));
    strip.dataset.rim = id;
    strip.ariaHidden = "true";
    const round = sw < w || ends === "foot" ? "0" : y ? `0 0 ${r}px ${r}px` : `${r}px ${r}px 0 0`;
    strip.style.cssText = `left:${x - left}px;top:${y - top}px;width:${sw}px;height:${sh}px;border-radius:${round};backdrop-filter:url(#${id})`;
    host.append(strip);
  }
  pane.dataset.bend = key;
}

function release(pane: HTMLElement) {
  for (const s of layerOf(pane).querySelectorAll<HTMLElement>(":scope > [data-rim]")) {
    document.getElementById(s.dataset.rim!)?.remove();
    s.remove();
  }
  delete pane.dataset.bend;
}

/** Keep every surface on the page bent, as they come, go and change size. Returns the stop. */
export function bendPanes(): () => void {
  defs = document.body.appendChild(make("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute;pointer-events:none" },
    make("filter", { id: "glass-tone", "color-interpolation-filters": "sRGB" }, ...tone("SourceGraphic"))));
  const panes = new Set<HTMLElement>(), due = new Set<HTMLElement>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const sizes = new ResizeObserver((all) => {
    for (const e of all) {
      const pane = e.target as HTMLElement;
      refit(pane);
      shape(pane, true);
      due.add(pane);
    }
    clearTimeout(timer);
    timer = setTimeout(() => { due.forEach((p) => shape(p)); due.clear(); }, 60);
  });
  const add = (p: HTMLElement) => { panes.add(p); sizes.observe(p, { box: "border-box" }); };
  const look = () => {
    for (const p of panes) if (!p.isConnected) { sizes.unobserve(p); release(p); panes.delete(p); }
    for (const p of document.querySelectorAll<HTMLElement>(PANES)) if (!panes.has(p)) add(p);
    for (const p of document.querySelectorAll<HTMLElement>(FLOATS)) if (!panes.has(p)) { dress(p); add(p); }
  };
  const changes = new MutationObserver(look);
  changes.observe(document.body, { childList: true, subtree: true });
  look();
  return () => {
    changes.disconnect();
    sizes.disconnect();
    clearTimeout(timer);
    panes.forEach((p) => { release(p); undress(p); });
    defs?.remove();
  };
}
