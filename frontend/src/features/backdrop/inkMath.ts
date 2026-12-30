// Your own picture in numbers (BDP-14): how bright it is part by part, and its soft copy's tones.

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Relative luminance (WCAG) of an sRGB colour, 0-255 a channel. */
export const luminance = ([r, g, b]: readonly number[]) => 0.2126 * lin((r ?? 0) / 255) + 0.7152 * lin((g ?? 0) / 255) + 0.0722 * lin((b ?? 0) / 255);

/** The brightest the ready-made backgrounds' glass counts with (Surfaces). */
export const LIGHT_CAP = 0.097;

/** Dark lettering above this perceived brightness (the root of its luminance): there black and white read equally well. */
export const DARK_ABOVE = 0.424;

const TO_LIN = Float32Array.from({ length: 256 }, (_, i) => lin(i / 255));
/** The soft copy: bright parts a step calmer, shadows and hue as they are. */
export function calmLights(px: Uint8ClampedArray) {
  for (let i = 0; i < px.length; i += 4) {
    const v = (0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!) / 255;
    if (v <= 0.5) continue;
    const k = (0.5 + (v - 0.5) * 0.86) / v;
    px[i]! *= k; px[i + 1]! *= k; px[i + 2]! *= k;
  }
}

/** The picture as the screen shows it, in cells: what the lettering is chosen by. */
export interface Grid { w: number; h: number; root: Float32Array; hue: number; chroma: number; peak: number }
const CELLS = 96;

export function gridOf(px: Uint8ClampedArray, w: number, h: number): Grid {
  const gw = CELLS, gh = Math.max(1, Math.round((CELLS * h) / w)), root = new Float32Array(gw * gh), n = new Uint32Array(gw * gh);
  let R = 0, G = 0, B = 0, all = 0, peak = 0;
  for (let y = 0; y < h; y += 2) {
    const cy = Math.min(gh - 1, ((y * gh) / h) | 0) * gw;
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4, r = TO_LIN[px[i]!]!, g = TO_LIN[px[i + 1]!]!, b = TO_LIN[px[i + 2]!]!, c = cy + Math.min(gw - 1, ((x * gw) / w) | 0);
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (l > peak) peak = l;
      root[c]! += Math.sqrt(l);
      n[c]!++;
      R += r; G += g; B += b; all++;
    }
  }
  for (let i = 0; i < root.length; i++) root[i]! /= n[i] || 1;
  // The picture's own hue and how colourful it is (OKLab), for a touch of it in the lettering.
  R /= all; G /= all; B /= all;
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { w: gw, h: gh, root, hue: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360, chroma: Math.hypot(a, bb), peak };
}
