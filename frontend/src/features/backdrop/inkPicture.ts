// Makes the versions of your own picture that the screen shows (BDP-13, BDP-14): placed, blurred, dimmed, as it is and treated
// for light and for dark lettering. In a worker; on the page where a browser has none.
import { gridOf, treat, type Grid } from "./inkMath";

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
  dark: boolean;
}
export interface PictureDone { id: number; plain: ImageBitmap; light: ImageBitmap; dark: ImageBitmap | null; grid: Grid }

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
  const px = x.getImageData(0, 0, w, h), grid = gridOf(px.data, w, h), out = new ImageData(w, h);
  const version = (ink: "light" | "dark") => { treat(px.data, out.data, ink); return createImageBitmap(out); };
  return { id: j.id, plain: await createImageBitmap(px), light: await version("light"), dark: j.dark ? await version("dark") : null, grid };
}
