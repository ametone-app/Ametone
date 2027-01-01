// Playing along with the leading device (PLY-73): the same track on elements of this part's own, at the place the leading
// one says. The player itself only shows it, and its controls go there as without this.
import { exactAudioUrl, postShared, type Beat, type NextStart } from "@/api";
import { addSound, soundStarts, soundStops, watchElement } from "@/app/sounds";
import { sessionRuns } from "@/app/sessionGate";
import { retrying } from "@/app/retry";
import { toastError } from "@/app/toast";
import { streamCompact } from "@/features/offline/streaming";
import { controlling } from "../controlState";
import { soundsHere } from "../engine";
import { fadeTo } from "../fade";
import { claimSession, markPaused, updatePosition } from "../mediaSession";
import { gainOf, routeTogether, setSource, wakeOutput } from "../output";
import { findTrack, me, useShared } from "../shared";
import { clockKnown, clockNow, holdClock } from "./clock";
import { group } from "./group";
import { readOutput, Steady } from "./heard";

const LOOK_MS = 60;
/** No word from the leading device for this long: quiet. */
const LOST_MS = 10_000;
/** Heard only when this close (s); from then on small differences are made up by speed nobody hears. */
const CLOSE_S = 0.008, CLOSE_OWN_S = 0.015, FINE_S = 0.002, FAR_S = 0.08;
/** So many readings in a row must be that close. */
const SURE = 3;
/** The start is planned this far ahead (ms), so the place is loaded by then; always more than the sound needs to begin. */
const AHEAD_MS = 450, SPARE_MS = 250;
/** A difference above this (s) is not this device's delay: the leading one moved meanwhile. */
const DELAY_S = 0.6;
/** Not 0: a browser opens the output only at the first volume above 0, and the place jumps with it. */
const SILENT = 0.0001, SOFT_MS = 500; // the fade in, once a song runs

interface Part { el: HTMLAudioElement; key: string | null }
let parts: Part[] = [];
let beat: Beat | null = null, beatAt = 0;
let timer: ReturnType<typeof setInterval> | null = null, letGo = () => {};
/** From the press of play to the sound, as measured here (s). */
let lag = 0.05;
let starting = false, heard = false, plan = 0, tries = 0, close = 0;
/** `lag` was right at the last start: the next song may be heard from its first moment. */
let trusted = false;
/** The next song's start, once it is a moment away; then the song before it, whose late words no longer count. */
let armed: NextStart | null = null, before = { key: "", until: 0 };
const began = new Steady();
let now = {};
const retry = retrying(() => void (parts[0] && (parts[0].key = null)), true);

function make(): Part {
  const el = watchElement(new Audio());
  el.preload = "auto";
  const part: Part = { el, key: null };
  el.addEventListener("error", () => { if (part.key && el.getAttribute("src")) retry.miss(); });
  // A change of speed keeps its place only without pitch correction; a browser forgets it with each new track.
  el.addEventListener("loadedmetadata", () => { el.preservesPitch = true; el.preservesPitch = false; });
  el.addEventListener("playing", () => { began.clear(); retry.ok(); });
  return part;
}

/** Load a track into an element, unless it is there. */
async function load(part: Part, key: string) {
  if (part.key === key) return;
  part.key = key;
  part.el.pause();
  const track = await findTrack(key);
  if (part.key !== key) return;
  if (track) setSource(part.el, `${exactAudioUrl(track)}${streamCompact() ? "&q=compact" : ""}`);
  else part.el.removeAttribute("src");
}

/** Silent at once or in a short fade. */
function quiet(ms = 60) {
  plan++;
  starting = false;
  const el = parts[0]?.el;
  if (!el) return;
  const mine = plan;
  if (!el.paused) void fadeTo(el, SILENT, heard ? ms : 0, () => mine === plan).then(() => { if (mine === plan) el.pause(); });
  if (heard) {
    soundStops("together");
    markPaused(el);
  }
  heard = false;
}

/** Load the place heard in a moment, wait there, and start on time. */
async function begin(b: Beat) {
  const mine = ++plan, el = parts[0]!.el;
  starting = true;
  heard = false;
  close = 0;
  el.volume = SILENT;
  el.pause();
  const soon = Math.max(AHEAD_MS, lag * 1000 + SPARE_MS);
  const from = Math.max(b.pos, b.pos + (clockNow() + soon - b.at) / 1000), at = b.at + (from - b.pos) * 1000;
  if (Math.abs(el.currentTime - from) > 0.001) el.currentTime = from;
  while (mine === plan && (el.seeking || el.readyState < 3) && clockNow() < at + 3000) await new Promise((go) => setTimeout(go, 10));
  const wait = at - lag * 1000 - clockNow();
  if (mine !== plan) return;
  if (wait < -5) return void (starting = false); // too late for this place: planned anew
  await new Promise((go) => setTimeout(go, wait));
  if (mine !== plan) return;
  began.clear();
  el.playbackRate = 1;
  wakeOutput();
  const why = await el.play().then(() => "", (e: Error) => e.name);
  if (mine === plan && (why === "NotAllowedError" || !(await outputRuns(el)))) {
    toastError("Could not play here");
    leave();
  }
  if (mine === plan) starting = false;
}

/** A browser opens no output on a page nobody has pressed anything on. */
async function outputRuns(el: HTMLAudioElement) {
  const ctx = gainOf(el)?.ctx;
  for (let i = 0; ctx && ctx.state !== "running" && i < 20; i++) await new Promise((go) => setTimeout(go, 100));
  return !ctx || ctx.state === "running";
}

/** The next song starts at the time the leading device said, on the element that holds it already. */
async function goOn(next: NextStart) {
  armed = null;
  const part = parts[1]!, old = parts[0]!;
  if (!group.along || beat?.then?.at !== next.at || part.key !== next.track_id || part.el.readyState < 3 || soundsHere() || sessionRuns()) return;
  const mine = ++plan;
  starting = true;
  heard &&= trusted;
  before = { key: old.key ?? "", until: performance.now() + 1500 };
  beat = { track_id: next.track_id, pos: 0, at: next.at, playing: true, sure: false, next: null };
  parts.reverse();
  tries = close = 0;
  part.el.volume = heard ? 1 : SILENT;
  part.el.playbackRate = 1;
  const starts = part.el.play().catch(() => {});
  old.el.pause();
  began.clear();
  await starts;
  if (mine === plan) starting = false;
  if (heard) updatePosition(part.el);
}

/** Compare what is heard here with where the leading device is, and make up the difference. */
function keepUp(b: Beat) {
  const el = parts[0]!.el;
  if (el.seeking || el.readyState < 3) return began.clear();
  began.add(el);
  if (!began.known(el)) return;
  const own = !gainOf(el); // a change of speed would move its place: only set anew when far off, for they drift more than the sound does
  const off = b.at / 1000 - b.pos - began.value; // > 0: ahead of the others
  if (Math.abs(off) > (heard ? FAR_S : own ? CLOSE_OWN_S : 0.02) && (heard || tries < 4)) {
    trusted = false;
    if (!heard && Math.abs(off) < DELAY_S) { lag = Math.min(DELAY_S, Math.max(0, lag - off)); tries++; } // it started so much too early or late here
    if (heard) quiet(40);
    return void setTimeout(() => { if (!starting && beat?.playing) void begin(beat); }, heard ? 50 : 0);
  }
  now = { off, rate: el.playbackRate, lag, heard, began: began.value };
  const most = heard ? (Math.abs(off) > 0.02 ? 0.01 : 0.004) : 0.05;
  const rate = own || Math.abs(off) < FINE_S ? 1 : 1 - Math.max(-most, Math.min(most, off / (heard ? 1.5 : 0.4)));
  if (rate === 1 ? el.playbackRate !== 1 : Math.abs(el.playbackRate - rate) > 0.0005) el.playbackRate = rate;
  close = Math.abs(off) < (own ? CLOSE_OWN_S : CLOSE_S) ? close + 1 : 0;
  if (!heard && b.sure && (close >= SURE || (own && tries >= 4))) {
    heard = trusted = true;
    tries = 0;
    const mine = plan;
    void fadeTo(el, 1, el.currentTime > 1 ? SOFT_MS : 120, () => mine === plan);
    soundStarts("together");
    claimSession();
    updatePosition(el);
  }
}

function look() {
  const b = beat, part = parts[0];
  if (!b || !part) return;
  readOutput(part.el);
  if (!clockKnown()) return;
  const lost = performance.now() - beatAt > LOST_MS;
  if (!b.playing || lost || soundsHere() || sessionRuns()) return quiet(b.playing ? 60 : 300);
  const next = b.then, wait = next ? next.at - lag * 1000 - clockNow() : Infinity;
  if (next && armed?.at !== next.at && wait < 400 && parts[1]!.key === next.track_id) {
    armed = next;
    setTimeout(() => { if (armed === next) void goOn(next); }, wait);
  }
  if (starting || part.key !== b.track_id || !part.el.getAttribute("src")) return;
  if (b.pos + (clockNow() - b.at) / 1000 > (part.el.duration || Infinity) - (part.el.ended ? 1 : 0)) return; // the next one comes
  if (part.el.paused) void begin(b);
  else keepUp(b);
}

export function onBeat(b: Beat) {
  if (!group.along || (b.track_id === before.key && performance.now() < before.until)) return;
  if (b.playing && armed && b.track_id === armed.track_id) return; // it starts in a moment, as said (goOn)
  beat = b;
  beatAt = performance.now();
  if (!b.track_id) return quiet();
  if (parts[0]!.key !== b.track_id) {
    quiet();
    plan++;
    starting = false;
    if (parts[1]!.key === b.track_id) parts.reverse();
    began.clear();
    tries = 0;
    void load(parts[0]!, b.track_id);
  }
  if (b.next && b.next !== b.track_id && b.playing) void load(parts[1]!, b.next);
  if (heard) updatePosition(parts[0]!.el);
}

/** No longer among those who play along: said to the others, silent here. */
export function leave() {
  const { state } = useShared.getState();
  quiet();
  if (state?.with?.includes(me)) void postShared("together", { device: me, with: state.with.filter((d) => d !== me) });
}

function follow() {
  const { state, connected } = useShared.getState();
  const along = connected && state?.active !== me && !!state?.with?.includes(me) && !controlling();
  if (along === group.along) return;
  if (along && sessionRuns()) return leave(); // not during a Study session
  group.along = along;
  if (along) {
    if (!parts.length) parts = [make(), make()];
    routeTogether(parts.map((p) => p.el));
    letGo = holdClock();
    timer = setInterval(look, LOOK_MS);
    return;
  }
  quiet();
  beat = null;
  letGo();
  retry.ok();
  if (timer) clearInterval(timer);
  timer = null;
  setTimeout(() => {
    if (group.along) return;
    for (const p of parts) { p.key = null; p.el.removeAttribute("src"); p.el.load(); }
  }, 500);
}

export function startAlong() {
  useShared.subscribe(follow);
  addSound("together", {
    giveWay: (to) => { if (to === "player") quiet(); else if (group.along) leave(); },
    unplugged: () => { if (heard) leave(); },
  });
}

// For checks: `ametoneTogetherReport()` in the console says how far this device is off (s) and what it does about it.
if (typeof window !== "undefined") (window as unknown as { ametoneTogetherReport: () => unknown }).ametoneTogetherReport = () => ({ ...group, ...now });
