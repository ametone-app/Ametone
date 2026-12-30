import { useEffect, useRef, useState } from "react";
import { LOW_MEMORY } from "@/app/lowMemory";
import { imageBlob, useImageInfo, useImageUrl } from "./deviceImage";
import { toRgb } from "./colours";
import { inkOver, inkUnder, setPicture, useInk } from "./ink";
import { makePicture, type PictureDone, type PictureJob } from "./inkPicture";
import { placeImage } from "./placement";
import { onTallest, tallest } from "./tallest";
import { useBackdrop } from "./prefs";

/** The background's size, kept current. */
function useViewport() {
  const [size, setSize] = useState(tallest);
  useEffect(() => onTallest((w, h) => setSize([w, h])), []);
  return size;
}

/** The most pixels a version has; the picture is a photo, so a larger screen draws it larger. */
const MOST = LOW_MEMORY ? 1.2e6 : 6e6;
const drop = (d: PictureDone) => [d.plain, d.light, d.dark].forEach((b) => b?.close());

/** Your own image behind the page, in the versions its parts need (ink.ts): placed, blurred and dimmed, then made readable.
 *  They are made once for a picture, a setting or a size, and shown together. */
export function ImageLayer() {
  const p = useBackdrop((s) => s.image);
  const data = useImageInfo();
  const [W, H] = useViewport();
  const adjusting = useInk((s) => s.adjusting);
  const worker = useRef<Worker | null>(null);
  const place = p.fit === "fill" && data.width && data.height ? placeImage(W, H, data.width, data.height, p.zoom, p.focusX, p.focusY) : null;
  const at = place && `${place.x},${place.y},${place.w},${place.h}`;

  useEffect(() => () => { worker.current?.terminate(); worker.current = null; setPicture(null, false); }, []);
  useEffect(() => { if (!data.has) setPicture(null, false); }, [data.has]);
  const wanted = useRef(0);
  useEffect(() => {
    if (!data.has || adjusting) return;
    const id = ++wanted.current, sections = p.reading === "sections";
    const show = (d: PictureDone) => { if (d.id === wanted.current) setPicture(d, sections); else drop(d); };
    void imageBlob(p.blur).then(async (blob) => {
      if (!blob || id !== wanted.current) return;
      const bg = `rgb(${toRgb(getComputedStyle(document.documentElement).getPropertyValue("--color-bg").trim() || "#111").join(" ")})`;
      const job: PictureJob = { id, blob, W, H, k: Math.min(devicePixelRatio, Math.sqrt(MOST / (W * H))), fit: p.fit, at: place, dim: p.shade, bg, dark: sections };
      if (typeof OffscreenCanvas === "undefined" || typeof Worker === "undefined") return show(await makePicture(job));
      worker.current ??= new Worker(new URL("./inkWorker.ts", import.meta.url), { type: "module" });
      worker.current.onmessage = (e: MessageEvent<PictureDone | { id: number; failed: true }>) => { if (!("failed" in e.data)) show(e.data); };
      worker.current.postMessage(job);
    }).catch(() => undefined); // a picture that cannot be read: the plain ground stays
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `at` stands for the place
  }, [data.has, data.v, W, H, at, adjusting, p.blur, p.fit, p.shade, p.reading]);
  // Leaving counts as a newer wish: an answer still on its way is thrown away.
  useEffect(() => () => { wanted.current++; }, []);

  if (!data.has) return null;
  return (
    <>
      <div ref={inkUnder} />
      {adjusting && <LivePicture W={W} H={H} />}
    </>
  );
}

/** While Adjust is open: the picture itself, following the finger. */
function LivePicture({ W, H }: { W: number; H: number }) {
  const p = useBackdrop((s) => s.image);
  const data = useImageInfo();
  const url = useImageUrl(p.blur);
  if (!url || !data.width || !data.height) return null;
  const at = placeImage(W, H, data.width, data.height, p.zoom, p.focusX, p.focusY);
  return (
    <div className="absolute inset-0">
      {(at.w < W - 0.5 || at.h < H - 0.5) && <div className="image-edge" style={{ backgroundImage: `url("${url}")` }} />}
      <div className="image-bg" style={{ backgroundImage: `url("${url}")`, backgroundSize: `${at.w}px ${at.h}px`, backgroundPosition: `${at.x}px ${at.y}px` }} />
      <div className="image-dim" style={{ opacity: p.shade }} />
    </div>
  );
}

/** In the page: the window through which its upper part's version is seen, above the picture and under the rain. */
export const InkOver = () => <div aria-hidden className="ink-over" style={{ display: "none" }}><div ref={inkOver} /></div>;
