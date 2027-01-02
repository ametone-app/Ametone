// The position as the seek bar and the island show it: it runs on between the player's reports, a large jump glides there,
// a small step back does not show.
import { create } from "zustand";
import { calm } from "@/app/minimal";
import { usePlayer, usePlayerTime } from "@/stores/playerStore";
import { keyOf } from "./tracks";

/** Seconds: more than this is a jump, less a correction. */
const JUMP_S = 1.5;
const GLIDE_MS = 260;
/** How long a place let go on the slider waits for the player to reach it. */
const HOLD_MS = 1500;
/** Without a new report for this long it stands still: the sound has stopped for data. */
const RUN_MS = 1200;

export const useShownTime = create<{ currentTime: number; duration: number }>(() => usePlayerTime.getState());

let track = "", last = 0;
let from = 0, began = 0, reported = 0, moving = false;
let cancel: (() => void) | null = null, gliding = false;
let small: Window | null = null;
let held: number | null = null;
let holding: ReturnType<typeof setTimeout> | undefined;

function show(currentTime: number) {
  const { duration } = usePlayerTime.getState();
  useShownTime.setState({ currentTime, duration });
}

/** The desktop app's small window, which is seen while the page is not. */
export const setSmallWindow = (w: Window | null) => void (small = w);

/** The window this is seen in: a hidden one draws no frames and slows its timers. */
function seenIn(): Window | null {
  if (!document.hidden) return window;
  return small && !small.closed && small.document.visibilityState === "visible" ? small : null;
}

function stop() {
  cancel?.();
  cancel = null;
  gliding = false;
}

/** After `wait` ms, or with the next frame when that is sooner. */
function later(view: Window, wait: number, run: () => void) {
  if (wait > 20) {
    const t = view.setTimeout(run, wait);
    cancel = () => view.clearTimeout(t);
  } else {
    const f = view.requestAnimationFrame(run);
    cancel = () => view.cancelAnimationFrame(f);
  }
}

/** Where the sound is now: the last report and the time since. */
const place = () => last + (moving && usePlayer.getState().playing ? Math.min(RUN_MS, performance.now() - reported) / 1000 : 0);

function glideOn() {
  stop();
  const view = seenIn();
  if (!view) return show(last);
  from = useShownTime.getState().currentTime;
  began = performance.now();
  gliding = true;
  const frame = () => {
    const part = Math.min(1, (performance.now() - began) / GLIDE_MS);
    show(from + (place() - from) * (1 - (1 - part) ** 3));
    if (part < 1) return later(view, 0, frame);
    stop();
    runOn();
  };
  later(view, 0, frame);
}

/** Moves on between two reports in steps of half a pixel of the widest bar there can be. */
function runOn() {
  stop();
  const view = seenIn(), { duration } = usePlayerTime.getState();
  if (!view || !duration || !moving || calm()) return;
  const wait = Math.min(250, (duration * 1000) / (view.innerWidth * view.devicePixelRatio * 2));
  const go = () => {
    if (!usePlayer.getState().playing || held !== null || performance.now() - reported > RUN_MS) return stop();
    const at = Math.min(place(), duration);
    if (at > useShownTime.getState().currentTime) show(at);
    later(view, wait, go);
  };
  later(view, wait, go);
}

function follow() {
  const { currentTime } = usePlayerTime.getState();
  const key = keyOf(usePlayer.getState().track) ?? "";
  const jumped = Math.abs(currentTime - last) > JUMP_S;
  moving = currentTime > last && !jumped; // the sound runs: a track that still loads stays where it is
  last = currentTime;
  reported = performance.now();
  if (key !== track) {
    track = key;
    release();
    stop();
    return show(currentTime);
  }
  if (held !== null) {
    if (Math.abs(currentTime - held) >= 1) return;
    release();
  }
  if (gliding) return void (jumped && glideOn());
  const shown = useShownTime.getState().currentTime, away = currentTime - shown;
  if (Math.abs(away) > JUMP_S && !calm() && seenIn()) return glideOn();
  show(away < 0 && away >= -JUMP_S && currentTime > 0 ? shown : currentTime);
  if (!cancel) runOn();
}

function release() {
  clearTimeout(holding);
  held = null;
}

/** The listener let go of the slider here: shown at once, and kept until the player is there. */
export function holdPlaceShown(seconds: number) {
  stop();
  release();
  held = seconds;
  show(seconds);
  holding = setTimeout(() => {
    held = null;
    follow();
  }, HOLD_MS);
}

usePlayerTime.subscribe(follow);
