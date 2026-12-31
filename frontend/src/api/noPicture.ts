// Pictures the server said do not exist, whatever size was asked for (a changed track has a new address):
// one place for every list, group and player.
import { shownPicture } from "@/app/minimal";
import { trackCoverUrl } from "./library";

/** The address without its size: a picture is there in every size or in none. */
const whole = (url: string) => url.replace(/([?&])(s|f)=[^&]*(?=&|$)/g, "$1").replace(/[?&]+$/, "").replace(/([?&])&+/g, "$1");
const none = new Set<string>(["data:,"]);
export const noPicture = (url: string) => none.has(whole(url));

const asking = new Map<string, Promise<boolean>>();
/** Asks once whether the picture at `url` exists. False when there is no answer, or only a stored one. */
export function pictureGone(url: string): Promise<boolean> {
  const key = whole(url);
  if (none.has(key)) return Promise.resolve(true);
  const now = asking.get(key) ?? fetch(url, { cache: "no-store" }).catch(() => null).then((r) => {
    asking.delete(key);
    const gone = r?.status === 404 && !r.headers.has("X-Ametone-Offline");
    if (gone) none.add(key);
    return gone;
  });
  asking.set(key, now);
  return now;
}

/** A track's picture, "" when it has none: for editors, which show it always. */
export const pictureOf = (...a: Parameters<typeof trackCoverUrl>) => {
  const url = trackCoverUrl(...a);
  return noPicture(url) ? "" : url;
};

/** Once: every track picture on the page that fails is noted. */
export function noteMissingPictures() {
  const src = (e: Event) => (e.target instanceof HTMLImageElement ? e.target.getAttribute("src") ?? "" : "");
  document.addEventListener("error", (e) => {
    const url = src(e);
    if (/\/(cover\/\d+|\d+\/cover)\?/.test(url)) void pictureGone(url);
  }, true);
}

/** A track's picture wherever one is only shown; "" when it has none or Minimal leaves pictures out: its icon shows. */
export const trackPicture = (...a: Parameters<typeof trackCoverUrl>) => shownPicture(pictureOf(...a));
