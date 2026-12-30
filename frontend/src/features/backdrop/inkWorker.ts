// Your picture's versions, off the page (inkPicture.ts). Only the newest job counts.
import { makePicture, type PictureJob } from "./inkPicture";

let newest = 0;
self.onmessage = (e: MessageEvent<PictureJob>) => {
  const job = e.data;
  newest = job.id;
  // Several at once (a window being resized): those before the last are never begun.
  setTimeout(() => {
    if (job.id !== newest) return;
    makePicture(job).then(
      (d) => (self as unknown as Worker).postMessage(d, [d.plain, d.light, ...(d.dark ? [d.dark] : [])]),
      () => (self as unknown as Worker).postMessage({ id: job.id, failed: true }),
    );
  });
};
