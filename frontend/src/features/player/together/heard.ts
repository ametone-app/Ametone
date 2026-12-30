// Which place of a track is heard right now. Through the shared output that is two things: the place in the output's own
// time, exact at once, and how far that time is from what is heard, which wavers and is taken from several seconds.
import { gainOf } from "../output";
import { clockNow } from "./clock";

const WINDOW_MS = 3000;
/** So many readings until the output's time is known. */
const ENOUGH = 20;
/** The output slept or was opened again: its time starts over (s). */
const BROKEN_S = 0.25;

let readings: { at: number; off: number }[] = [];

/** One more reading of the output's time against the page's. */
export function readOutput(el: HTMLAudioElement) {
  const ctx = gainOf(el)?.ctx;
  if (!ctx || ctx.state !== "running") return void (readings = []);
  const at = performance.now(), out = ctx.getOutputTimestamp?.();
  const off = out?.performanceTime ? out.contextTime! - out.performanceTime / 1000 : ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - at / 1000;
  if (readings.length && Math.abs(off - outputOff()) > BROKEN_S) readings = [];
  readings.push({ at, off });
  while (at - readings[0]!.at > WINDOW_MS) readings.shift();
}
const outputOff = () => readings.reduce((sum, r) => sum + r.off, 0) / (readings.length || 1);

/** Single readings waver: the middle one of the last few. An element of its own wavers more and needs more of them. */
export class Steady {
  private last: number[] = [];
  add(el: HTMLAudioElement) {
    this.last.push(beganAt(el));
    if (this.last.length > (gainOf(el) ? 5 : 11)) this.last.shift();
  }
  clear() {
    this.last = [];
  }
  get some() {
    return this.last.length > 0;
  }
  known(el: HTMLAudioElement) {
    const own = !gainOf(el);
    return this.last.length >= (own ? 11 : 5) && (own || readings.length >= ENOUGH);
  }
  get value() {
    return [...this.last].sort((a, b) => a - b)[this.last.length >> 1] ?? 0;
  }
}

/** When the track began on the server's clock (s), going by what is heard now. */
function beganAt(el: HTMLAudioElement): number {
  const ctx = gainOf(el)?.ctx, page = performance.now() / 1000, server = clockNow() / 1000;
  if (!ctx) return server - el.currentTime;
  return server - page - outputOff() - (el.currentTime - ctx.currentTime);
}
