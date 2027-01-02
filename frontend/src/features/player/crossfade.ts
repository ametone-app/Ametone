// Crossfade (Settings › Playback): the next track starts on the second element during the last seconds of this one, both
// fades on the AudioContext's clock. Output not running: the next track starts at "ended".
import { freshGain, gainOf, onOutputStops, routeForFade, wakeOutput } from "./output";
import { useCrossfade } from "./crossfadePrefs";
import { group } from "./together/group";

let elements: () => HTMLAudioElement[] = () => [];
/** engine.ts hands over its two elements once they exist. */
export function bindElements(fn: () => HTMLAudioElement[]) {
  elements = fn;
}

/** From a click or key (Settings, or the first press on the page): route both elements while a click allows it. */
export function prepareCrossfade() {
  if (useCrossfade.getState().seconds) routeForFade(elements());
}

/** Whether songs also fade into each other with the page out of sight. An iPhone or iPad stops the audio clock there. */
export const FADES_HIDDEN = !/iPhone|iPad/.test(navigator.userAgent) && !(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Seconds left of `el` when its end should fade into the next track now, else 0. It never opens the output: one opened
 *  without a click starts suspended and would silence the track. */
export function fadeWindow(el: HTMLAudioElement): number {
  const secs = useCrossfade.getState().seconds;
  if (!secs || group.lead || pending || tail || el.paused || (!FADES_HIDDEN && document.visibilityState !== "visible")) return 0;
  const d = el.duration;
  if (!Number.isFinite(d) || d <= 0) return 0;
  const left = d - el.currentTime;
  if (left > Math.min(secs, d / 3) || left < 0.3) return 0;
  const ok = elements().every((x) => gainOf(x)?.ctx.state === "running");
  return ok ? left : 0;
}

let requested = false;
/** The next loadTrack fades in over the playing track instead of cutting it (asked once, by events.ts). */
export const requestFade = () => { requested = true; };
export const takeFadeRequest = () => { const r = requested; requested = false; return r; };

let pending: { old: HTMLAudioElement; next: HTMLAudioElement } | null = null;
let tail: { el: HTMLAudioElement; timer: ReturnType<typeof setTimeout> } | null = null;

const PIECES = 32;
/** One side of the fade, in short straight pieces: Chrome on Android sometimes skips a whole setValueCurveAtTime. */
function fade(el: HTMLAudioElement, up: boolean, at: number, dur: number) {
  const p = freshGain(el, up ? 0 : 1)?.gain;
  p?.setValueAtTime(up ? 0 : 1, at);
  for (let i = 1; i <= PIECES; i++) {
    const x = (i / PIECES) * (Math.PI / 2);
    p?.linearRampToValueAtTime(up ? Math.sin(x) : Math.cos(x), at + (dur * i) / PIECES);
  }
}

/** Set the element's gain (over `rampS`), from where it is now, whatever was scheduled before (a fresh node). */
function hold(el: HTMLAudioElement, value: number, rampS = 0) {
  const g = gainOf(el);
  if (!g) return;
  const v = g.gain.gain.value, t = g.ctx.currentTime;
  const p = freshGain(el, rampS ? v : value)?.gain;
  if (p && rampS) {
    p.setValueAtTime(v, t);
    p.linearRampToValueAtTime(value, t + rampS);
  }
}

/** `next` was just pointed at the next track: silent until it sounds, then both fades start together. */
export function beginFade(old: HTMLAudioElement, next: HTMLAudioElement) {
  pending = { old, next };
  hold(next, 0);
  next.addEventListener("playing", () => { if (pending?.next === next) startFade(old, next); }, { once: true });
}

function startFade(old: HTMLAudioElement, next: HTMLAudioElement) {
  pending = null;
  const a = gainOf(old), b = gainOf(next);
  if (!a || !b) return endTail(old);
  const t = a.ctx.currentTime;
  // Whatever is left of the old track; at least a short blend when the next one took long to start.
  const dur = Math.max(0.3, (Number.isFinite(old.duration) ? old.duration : 0) - old.currentTime);
  fade(old, false, t, dur);
  fade(next, true, t, dur);
  tail = { el: old, timer: setTimeout(() => endTail(old), dur * 1000 + 250) };
  old.addEventListener("ended", () => endTail(old), { once: true });
}

/** The old track is done: it lets go of its stream and is ready to be the next fade's element. */
function endTail(el: HTMLAudioElement) {
  if (tail?.el === el) {
    clearTimeout(tail.timer);
    tail = null;
  }
  el.pause();
  el.removeAttribute("src");
  el.load();
  hold(el, 1);
}

/** A press (pause, seek, another track, close) ends a fade at once: the old track goes in 60 ms, the new one is full. */
export function cutTail() {
  requested = false;
  if (pending) {
    const { old, next } = pending;
    pending = null;
    hold(next, 1);
    hold(old, 0, 0.06);
    setTimeout(() => endTail(old), 80);
  }
  if (tail) {
    const el = tail.el;
    clearTimeout(tail.timer);
    tail = null;
    hold(el, 0, 0.06);
    setTimeout(() => endTail(el), 80);
    for (const x of elements()) if (x !== el) hold(x, 1, 0.06);
  }
}

// The output stops in the middle of a fade: the next song is full at once, and the output is asked to go on.
onOutputStops(() => {
  if (!pending && !tail) return;
  cutTail();
  wakeOutput();
});

/** For checks: whether a fade is running or waiting for the next track to sound. */
export const fading = () => !!(pending || tail);

// For checks (like ametoneBackdropReport): `ametoneCrossfadeReport()` in the console gives each element's state.
if (typeof window !== "undefined") {
  const w = window as unknown as { ametoneCrossfadeReport: () => unknown; ametoneCrossfadeSeek: (left: number) => void; ametoneCrossfadeStop: () => void };
  /** Move the playing track to `left` seconds before its end (tests/crossfade-check.mjs). */
  w.ametoneCrossfadeSeek = (left) => {
    const el = elements().find((x) => !x.paused);
    if (el && Number.isFinite(el.duration)) el.currentTime = Math.max(0, el.duration - left);
  };
  /** Stop the output, as a phone does by itself. */
  w.ametoneCrossfadeStop = () => { for (const x of elements()) void gainOf(x)?.ctx.suspend(); };
  w.ametoneCrossfadeReport = () => ({
    fading: fading(),
    elements: elements().map((el) => ({
      src: el.getAttribute("src") ?? "", paused: el.paused, time: el.currentTime, duration: el.duration,
      gain: gainOf(el)?.gain.gain.value ?? null, state: gainOf(el)?.ctx.state ?? null,
    })),
  });
}
