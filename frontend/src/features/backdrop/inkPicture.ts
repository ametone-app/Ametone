// Makes your own picture as the screen shows it (BDP-13, BDP-14): placed, blurred, dimmed, and a soft copy for behind content.
// In a worker; on the page where a browser has none.
import { calmLights, gridOf, type Grid } from "./inkMath";

export interface PictureJob {
  id: number;
  blob: Blob;
  /** The screen in CSS pixels, and how many pixels are drawn for each. */
  W: number;
  H: number;
  k: number;
  fit: "fill" | "fit";
  /** Fill: the picture's place on the screen; without one it covers it. */
  at: { x: number; y: number; w: number; h: number } | null;
  dim: number;
  /** The page's ground, which Dim mixes in. */
  bg: string;
  soft: boolean;
}
export interface PictureDone { id: number; plain: ImageBitmap; soft: ImageBitmap | null; grid: Grid }

const canvas = (w: number, h: number): OffscreenCanvas | HTMLCanvasElement =>
  typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
const ctx = (c: OffscreenCanvas | HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;

export async function makePicture(j: PictureJob): Promise<PictureDone> {
  const img = await createImageBitmap(j.blob);
  const w = Math.max(1, Math.round(j.W * j.k)), h = Math.max(1, Math.round(j.H * j.k)), c = canvas(w, h), x = ctx(c);
  const s = j.fit === "fill" ? Math.max(j.W / img.width, j.H / img.height) : Math.min(j.W / img.width, j.H / img.height);
  const at = j.at ?? { x: (j.W - img.width * s) / 2, y: (j.H - img.height * s) / 2, w: img.width * s, h: img.height * s };
  x.fillStyle = j.bg;
  x.fillRect(0, 0, w, h);
  if (at.w < j.W - 0.5 || at.h < j.H - 0.5) {
    // Where the picture leaves the screen open: a tiny copy drawn large, so soft that only its colours are left, and darker.
    const tiny = canvas(12, Math.max(4, Math.round((12 * h) / w))), t = ctx(tiny), cover = Math.max(tiny.width / img.width, tiny.height / img.height);
    t.imageSmoothingQuality = "high";
    t.drawImage(img, (tiny.width - img.width * cover) / 2, (tiny.height - img.height * cover) / 2, img.width * cover, img.height * cover);
    x.imageSmoothingQuality = "high";
    x.drawImage(tiny, 1, 1, tiny.width - 2, tiny.height - 2, 0, 0, w, h);
    x.fillStyle = "rgb(0 0 0 / 0.4)";
    x.fillRect(0, 0, w, h);
  }
  x.imageSmoothingQuality = "high";
  x.drawImage(img, at.x * j.k, at.y * j.k, at.w * j.k, at.h * j.k);
  img.close();
  if (j.dim > 0) {
    x.globalAlpha = j.dim;
    x.fillStyle = j.bg;
    x.fillRect(0, 0, w, h);
    x.globalAlpha = 1;
  }
  const soft = j.soft ? softened(c, j, w, h) : null, seen = soft ? ctx(soft) : x;
  const px = seen.getImageData(0, 0, seen.canvas.width, seen.canvas.height);
  if (soft) { calmLights(px.data); seen.putImageData(px, 0, 0); }
  return { id: j.id, plain: await createImageBitmap(c), soft: soft && (await createImageBitmap(soft)), grid: gridOf(px.data, px.width, px.height) };
}

/** Three CSS pixels soft, at one pixel for each; where a canvas has no blur, drawn small and large again. */
const SOFT = 3;
function softened(from: OffscreenCanvas | HTMLCanvasElement, j: PictureJob, w: number, h: number) {
  const k = Math.min(1, w / j.W), sw = Math.max(1, Math.round(j.W * k)), sh = Math.max(1, Math.round(j.H * k)), c = canvas(sw, sh), x = ctx(c), over = SOFT * 3 * k;
  x.imageSmoothingQuality = "high";
  if (typeof x.filter === "string") {
    x.filter = `blur(${SOFT * k}px)`;
    x.drawImage(from, 0, 0, w, h, -over, -over, sw + 2 * over, sh + 2 * over);
    x.filter = "none";
    return c;
  }
  const small = canvas(Math.max(1, Math.round(sw / SOFT)), Math.max(1, Math.round(sh / SOFT))), s = ctx(small);
  s.imageSmoothingQuality = "high";
  s.drawImage(from, 0, 0, small.width, small.height);
  x.drawImage(small, 0, 0, sw, sh);
  return c;
}
