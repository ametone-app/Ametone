// The position as the seek bar and the island show it: a large jump glides there, a small step back does not show.
import { create } from "zustand";
import { calm } from "@/app/performance";
import { usePlayer, usePlayerTime } from "@/stores/playerStore";
import { keyOf } from "./tracks";

/** Seconds: more than this is a jump, less a correction. */
const JUMP_S = 1.5;
const GLIDE_MS = 260;
/** How long a place let go on the slider waits for the player to reach it. */
const HOLD_MS = 1500;

export const useShownTime = create<{ currentTime: number; duration: number }>(() => usePlayerTime.getState());

let track = "", last = 0;
let glide = 0, from = 0, began = 0;
let held: number | null = null;
let holding: ReturnType<typeof setTimeout> | undefined;

function show(currentTime: number) {
  const { duration } = usePlayerTime.getState();
  useShownTime.setState({ currentTime, duration });
}

function stop() {
  cancelAnimationFrame(glide);
  glide = 0;
}

function frame(now: number) {
  const part = Math.min(1, Math.max(0, now - began) / GLIDE_MS);
  show(from + (last - from) * (1 - (1 - part) ** 3));
  glide = part < 1 ? requestAnimationFrame(frame) : 0;
}

function glideOn() {
  stop();
  from = useShownTime.getState().currentTime;
  began = performance.now();
  glide = requestAnimationFrame(frame);
}

function follow() {
  const { currentTime } = usePlayerTime.getState();
  const key = keyOf(usePlayer.getState().track) ?? "";
  const jumped = Math.abs(currentTime - last) > JUMP_S;
  last = currentTime;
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
  if (glide) return void (jumped && glideOn());
  const shown = useShownTime.getState().currentTime, away = currentTime - shown;
  if (Math.abs(away) > JUMP_S && !calm() && !document.hidden) glideOn();
  else show(away < 0 && away >= -JUMP_S && currentTime > 0 ? shown : currentTime);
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
