// The player's two <audio> elements (a crossfade swaps them; `getAudio()` is the one playing now). Not tied to any
// component, so the music plays on across view switches.
import { audioUrl, exactAudioUrl, type LibraryItem } from "@/api";
import { watchElement } from "@/app/sounds";
import { joinsLater, routeTogether, setSource } from "./output";
import { streamCompact } from "@/features/offline/streaming";
import { storedCopy } from "@/features/offline/appCopy";
import { APP_BUILD } from "@/app/appBuild";
import { beginListen } from "./listen";
import { usePlayer, usePlayerTime } from "@/stores/playerStore";
import { onOthersToo } from "./controlState";
import { group } from "./together/group";
import { trackKey } from "@/util/trackKey";
import { beginFade, bindElements, cutTail, takeFadeRequest } from "./crossfade";

// Two elements: one plays; the other takes the next track during a crossfade (crossfade.ts), then the two swap.
// Without a crossfade only the first is ever used.
const els: HTMLAudioElement[] = [];
let cur = 0;

const all = () => {
  if (!els.length) {
    els.push(watchElement(new Audio()), watchElement(new Audio()));
    for (const el of els) el.addEventListener("seeking", () => (el.dataset.jumped = "1"));
    bindElements(() => els);
  }
  return els;
};

/** The element playing the current track. Ask again each time: a crossfade swaps it. */
export function getAudio(): HTMLAudioElement {
  return all()[cur]!;
}
export const allAudio = () => all();

/** Listen to the player's sound: both elements get the listener, and only events of the one playing now pass. */
export function onAudio(type: keyof HTMLMediaElementEventMap, fn: (el: HTMLAudioElement, e: Event) => void) {
  for (const el of all()) el.addEventListener(type, (e) => { if (el === getAudio()) fn(el, e); });
}

/** Track whose play has not been counted yet (`playStatsArmed`). */
let armedStatId: number | null = null;
export const getArmedStatId = () => armedStatId;
export const disarmStat = () => {
  armedStatId = null;
};
/** The playing track's id changed on the server: its play still counts. */
export const followStat = (from: number, to: number) => {
  if (armedStatId === from) armedStatId = to;
};

/** Point the element at a track. `startAt` is the resume position; a resume restores paused and does not arm the play
 *  count. */
export function loadTrack(track: LibraryItem, opts: { autoplay: boolean; startAt?: number }) {
  // Several devices play: a song picked by hand starts here at once, one that follows by itself starts on all together.
  const follows = group.lead && opts.autoplay && getAudio().ended, ahead = follows && warm === trackKey(track) && !spare().error;
  group.hurry = group.lead && !follows;
  // The end of a track asked for a crossfade: the next one goes on the other element, this one fades out.
  if (takeFadeRequest() && opts.autoplay) {
    const old = getAudio();
    cur = 1 - cur;
    beginFade(old, getAudio());
  } else cutTail();
  if (ahead) cur = 1 - cur;
  else loadAhead(null);
  warm = null;
  const el = getAudio();
  armedStatId = opts.autoplay ? track.id : null;
  onlyShown = false;
  startAt = opts.startAt ?? null;
  looking = true;
  opening = opts.autoplay;
  const known = usePlayer.getState().track?.id === track.id ? usePlayerTime.getState().duration : 0;
  usePlayer.getState().patch({ track, loading: true });
  usePlayerTime.setState({ currentTime: startAt ?? 0, duration: track.duration || known }); // until the sound says its own
  const compact = streamCompact();
  beginListen(track, compact, opts.autoplay);
  const exact = (group.along || follows || (group.lead && startAt !== null)) && onOthersToo(track);
  const url = exact ? exactAudioUrl(track) : audioUrl(track);
  // A file on this phone has no server query to add the Compact choice to.
  const net = compact && url.includes("?") ? `${url}&q=compact` : url;
  el.dataset.server = net; // the player's one retry goes here (recover.ts), also when a stored copy was playing
  const token = ++loads;
  if (APP_BUILD && !exact && url.includes("?")) {
    // The app has no service worker: a copy stored on this device plays from there (features/offline/appCopy.ts).
    void storedCopy(track, compact).then((blob) => token === loads && start(el, blob ?? net));
  } else start(el, net, ahead);
}

const spare = () => all()[1 - cur]!;
/** The track loaded on the other element before its turn (together/ahead.ts). */
let warm: string | null = null;
/** Load the track that follows beforehand, or let go of it. */
export function loadAhead(track: LibraryItem | null): HTMLAudioElement {
  const el = spare();
  if (track) setSource(el, exactUrl(track));
  else if (warm) el.removeAttribute("src");
  warm = track && trackKey(track);
  return el;
}
const exactUrl = (track: LibraryItem) => `${exactAudioUrl(track)}${streamCompact() ? "&q=compact" : ""}`;

let loads = 0;
/** A track asked to play whose address is still being looked up (the app reads its stored copies first). */
let opening = false;
let looking = false;
/** Where the loading track starts, until the element is there. */
let startAt: number | null = null;
/** The track on screen is another device's: the element does not hold it. */
let onlyShown = false;
export const borrowed = () => onlyShown;
export const setBorrowed = (on: boolean) => void (onlyShown = on);

/** The position in the track, also while it loads. */
export const audioPosition = () => startAt ?? getAudio().currentTime;

/** Play the track loaded here, at once or as soon as its address is known. */
export function playLoaded() {
  if (looking) opening = true;
  else void getAudio().play().catch(() => {});
}

/** This device makes the sound, or is about to. */
export const soundsHere = () => opening || group.waiting || (els.length > 0 && !getAudio().paused);

/** The playing track broke off: its place is kept until it is loaded again. */
export const holdPlace = () => void (startAt = audioPosition());
/** Load it again from `src` at that place; it plays on unless it was paused meanwhile. */
export function loadAgain(src: string) {
  const el = getAudio(), { track } = usePlayer.getState();
  if (group.lead && inexact(el, track)) return loadExact(track);
  holdPlace();
  opening = !el.paused;
  start(el, src);
}
/** Changes with every load: whether the track that failed is still the one wanted. */
export const loadNumber = () => loads;

/** The player closed: a load still on its way starts nothing. */
export const dropLoad = () => {
  loads++;
  opening = looking = group.waiting = false;
  startAt = null;
};

function start(el: HTMLAudioElement, src: string, loaded = false) {
  const play = opening;
  group.waiting = false;
  opening = looking = false;
  if (!loaded) setSource(el, src);
  else el.dispatchEvent(new Event("loadedmetadata")); // it was loaded before anyone listened
  delete el.dataset.jumped;
  if (startAt !== null) {
    const token = loads;
    el.addEventListener("loadedmetadata", () => {
      if (token !== loads || startAt === null) return;
      try {
        el.currentTime = Math.min(startAt, Math.max(0, (el.duration || 1) - 0.5));
      } catch {
        /* ignore */
      }
      startAt = null;
    }, { once: true });
  }
  if (play) group.start(el);
}

/** An MP3 the browser jumped in is not exactly where it says: others play along, so it is loaded again in the exact form. */
export function loadExact(track: LibraryItem, at?: number) {
  const el = getAudio(), src = exactUrl(track);
  el.dataset.server = src;
  if (at !== undefined) startAt = at;
  group.hurry = true; // a press: no waiting for the others
  loadAgain(src);
}
const inexact = (el: HTMLAudioElement, t: LibraryItem | null): t is LibraryItem => !!t && onOthersToo(t) && /\.mp3$/i.test(t.rel_path ?? "") && !el.dataset.server?.includes("&exact=1");
/** Others begin to play along with this device. A song that is not on the shared output yet is loaded again too: a
 *  Bluetooth delay counts only there. */
export function startLeading() {
  routeTogether(all());
  const el = getAudio(), { track } = usePlayer.getState();
  const again = joinsLater(el) ? !!track && onOthersToo(track) : !!el.dataset.jumped && inexact(el, track);
  if (!again || !track) return;
  loadExact(track);
}

export const pauseAudio = () => { if (els.length) getAudio().pause(); };
export const seekAudio = (seconds: number) => {
  cutTail();
  if (!Number.isFinite(seconds)) return;
  const { track } = usePlayer.getState();
  if (startAt !== null) startAt = Math.max(0, seconds);
  else if (group.lead && inexact(getAudio(), track)) loadExact(track, Math.max(0, seconds));
  else getAudio().currentTime = Math.max(0, seconds);
};
