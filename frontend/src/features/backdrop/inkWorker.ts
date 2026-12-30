// Your picture and its soft copy, made off the page (inkPicture.ts). Only the newest job counts.
import { makePicture, type PictureJob } from "./inkPicture";

let newest = 0;
self.onmessage = (e: MessageEvent<PictureJob>) => {
  const job = e.data;
  newest = job.id;
  // Several at once (a window being resized): those before the last are never begun.
  setTimeout(() => {
    if (job.id !== newest) return;
    makePicture(job).then(
      (d) => (self as unknown as Worker).postMessage(d, [d.plain, ...(d.soft ? [d.soft] : [])]),
      () => (self as unknown as Worker).postMessage({ id: job.id, failed: true }),
    );
  });
};
