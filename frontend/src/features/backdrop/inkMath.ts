// Your own picture made readable (BDP-14): for light lettering its bright details are pressed down, for dark lettering its
// shadows are lifted, each point by its own brightness, in linear light. What is safe already stays nearly as it is.

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const srgb = (l: number) => (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
/** Relative luminance (WCAG) of an sRGB colour, 0-255 a channel. */
export const luminance = ([r, g, b]: readonly number[]) => 0.2126 * lin((r ?? 0) / 255) + 0.7152 * lin((g ?? 0) / 255) + 0.0722 * lin((b ?? 0) / 255);

/** The brightest a point gets under light lettering, and the darkest under dark lettering (luminance). The ink colours in
 *  styles/ink.css read at 4.5:1 up to these. */
export const LIGHT_CAP = 0.097;
export const DARK_FLOOR = 0.288;
export const underLight = (y: number) => LIGHT_CAP * (1 - Math.exp(-y / LIGHT_CAP));
export const underDark = (y: number) => Math.max(y, DARK_FLOOR + 0.36 * y);

/** An area gets dark lettering when its mean perceived brightness (the root of its luminance) is above this. */
export const DARK_ABOVE = 0.424;

const TO_LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255));
const N = 4095;
const TO_SRGB = Uint8ClampedArray.from({ length: N + 1 }, (_, i) => Math.round(srgb(i / N) * 255));
const LIGHT = Float32Array.from({ length: N + 1 }, (_, i) => (i ? underLight(i / N) / (i / N) : 1));
const DARK = Float32Array.from({ length: N + 1 }, (_, i) => (i < N ? (underDark(i / N) - i / N) / (1 - i / N) : 0));

/** Writes one version of `from` (RGBA) into `to`. */
export function treat(from: Uint8ClampedArray, to: Uint8ClampedArray, ink: "light" | "dark") {
  for (let i = 0; i < from.length; i += 4) {
    const r = TO_LIN[from[i]!]!, g = TO_LIN[from[i + 1]!]!, b = TO_LIN[from[i + 2]!]!;
    const y = Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) * N);
    if (ink === "light") {
      const k = LIGHT[y]! * N;
      to[i] = TO_SRGB[(r * k) | 0]!; to[i + 1] = TO_SRGB[(g * k) | 0]!; to[i + 2] = TO_SRGB[(b * k) | 0]!;
    } else {
      const k = DARK[y]!;
      to[i] = TO_SRGB[Math.ceil((r + (1 - r) * k) * N)]!; to[i + 1] = TO_SRGB[Math.ceil((g + (1 - g) * k) * N)]!; to[i + 2] = TO_SRGB[Math.ceil((b + (1 - b) * k) * N)]!;
    }
    to[i + 3] = 255;
  }
}

/** The picture as the screen shows it, in cells: what the lettering is chosen by. */
export interface Grid { w: number; h: number; root: Float32Array; hue: number; chroma: number }
const CELLS = 48;

export function gridOf(px: Uint8ClampedArray, w: number, h: number): Grid {
  const gw = CELLS, gh = Math.max(1, Math.round((CELLS * h) / w)), root = new Float32Array(gw * gh), n = new Uint32Array(gw * gh);
  let R = 0, G = 0, B = 0, all = 0;
  for (let y = 0; y < h; y += 2) {
    const cy = Math.min(gh - 1, ((y * gh) / h) | 0) * gw;
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4, r = TO_LIN[px[i]!]!, g = TO_LIN[px[i + 1]!]!, b = TO_LIN[px[i + 2]!]!, c = cy + Math.min(gw - 1, ((x * gw) / w) | 0);
      root[c]! += Math.sqrt(0.2126 * r + 0.7152 * g + 0.0722 * b);
      n[c]!++;
      R += r; G += g; B += b; all++;
    }
  }
  for (let i = 0; i < root.length; i++) root[i]! /= n[i] || 1;
  // The picture's own hue and how colourful it is (OKLab), for a touch of it in the lettering.
  R /= all; G /= all; B /= all;
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { w: gw, h: gh, root, hue: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360, chroma: Math.hypot(a, bb) };
}

/** The lettering for a part of the screen (shares of its width and height, 0-1). */
export function inkFor(g: Grid, x0: number, y0: number, x1: number, y1: number): "light" | "dark" {
  const lo = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v * n))), hi = (v: number, n: number, a: number) => Math.max(a + 1, Math.min(n, Math.ceil(v * n)));
  const ax = lo(x0, g.w), bx = hi(x1, g.w, ax), ay = lo(y0, g.h), by = hi(y1, g.h, ay);
  let sum = 0;
  for (let y = ay; y < by; y++) for (let x = ax; x < bx; x++) sum += g.root[y * g.w + x]!;
  return sum / ((bx - ax) * (by - ay)) > DARK_ABOVE ? "dark" : "light";
}
