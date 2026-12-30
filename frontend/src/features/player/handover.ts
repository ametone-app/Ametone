// Taking over shared playback: load at the shared position, do the control, report started once the sound runs; the
// other device then fades out. No start within 8 s cancels it. Reports while this device plays: reports.ts.
import { postShared, type LibraryItem, type SharedState } from "@/api";
import { sessionHolds } from "@/app/sessionGate";
import { toastError } from "@/app/toast";
import { usePlayer, usePlayerTime } from "@/stores/playerStore";
import { borrowed, audioPosition, dropLoad, getAudio, loadNumber, loadTrack, playLoaded, soundsHere } from "./engine";
import { fadeTo, soundIntent } from "./fade";
import { farDevice, pressAcross } from "./far";
import { runSleep } from "./sleepTimer";
import { controlling } from "./controlState";
import { forgetControlled } from "./controlling";
import { lapseModes } from "./modes";
import { clearPress, notePress } from "./press";
import { readResume } from "./resume";
import { freeze, me, needsTakeover, noteState, onState, setTaking, stopHere, sharedPlaying, sharedPosition, useShared } from "./shared";
import { snapshot } from "./snapshot";
import { drop } from "./stream";
import { trackKey } from "@/util/trackKey";

const START_MS = 8000;
/** The server says within this time whether the player may be taken; else the track plays here at once. */
const TAKE_MS = 300;
let busy = false;
/** This device plays already, and the server is still being asked. */
let ahead = false;
/** The sound waits for the server's answer. */
let hushed = false;
/** Where the track started by the last press begins; null: the shared track goes on. */
let from: number | null = null;
/** After the last press it should sound here. */
let wanted = false;
/** Something was pressed while a takeover ran: the server hears of it afterwards. */
let more = false;
const releasedHandlers: (() => void)[] = [];
export const onReleased = (fn: () => void) => releasedHandlers.push(fn);

/** A takeover is running: the shared track is loaded here already, and controls act on it. */
export const handoverBusy = () => busy || ahead;

/** Run a player control here: at once; while another device has the player it is taken over behind it.
 *  `resume`: whether the sound should run after the control (default: as it was on the other device). `there`: what is done
 *  instead while this device controls another one, or another device has the player. */
export function control(action: () => void, resume?: boolean, there?: () => void) {
  if (controlling()) return there?.();
  if (there && !handoverBusy() && farDevice()) return pressAcross(there, () => control(action, resume, there), !!resume);
  if (resume && sessionHolds(() => control(action, resume, there))) return;
  forgetControlled();
  lapseModes();
  if (resume) notePress();
  if (busy) {
    more = true;
    act(action, resume);
  } else if (needsTakeover() && !ahead) void takeOver(action, resume);
  else runHere(action, resume);
}

/** Without the server. Another device's track on screen is loaded here, at the position shown, once it should sound. */
function runHere(action: () => void, resume = false) {
  if (!borrowed()) return action();
  freeze();
  if (!resume) return action();
  const { track } = usePlayer.getState();
  if (track) loadTrack(track, { autoplay: false, startAt: usePlayerTime.getState().currentTime });
  action();
  if (track && !soundsHere()) playLoaded();
}

/** A control while a takeover runs: at once, silent as long as the sound waits. */
function act(action: () => void, play = false) {
  const load = loadNumber();
  action();
  if (play && !soundsHere()) playLoaded();
  if (loadNumber() !== load) from = audioPosition();
  wanted = soundIntent();
  if (hushed) getAudio().volume = 0;
}

/** The sound, with the server's answer: a track started by a press from where it begins, whatever ran silently meanwhile. */
function unhush() {
  const el = getAudio();
  hushed = false;
  if (!wanted) return void (el.paused && (el.volume = 1)); // paused meanwhile: its fade sets the volume back
  if (from !== null && el.currentTime > from + 0.05) el.currentTime = from;
  void fadeTo(el, 1, 150);
}

/** The takeover is over: what was pressed meanwhile is told to the server. */
function release() {
  busy = hushed = false;
  if (more) releasedHandlers.forEach((fn) => fn());
  more = false;
}

const loaded = (el: HTMLAudioElement) => !!el.getAttribute("src") && !el.error && el.readyState >= 1;

/** This device plays and the server does not know (it restarted, or the stream was away when Play was pressed): say
 *  so, without touching the sound. Refused over and over, another device has the player and this one stops. */
export async function claimAgain(s: SharedState) {
  if (busy || ahead || !usePlayer.getState().track) return;
  busy = true;
  if (!soundsHere()) clearPress(); // paused: one that plays goes first
  setTaking(true);
  let last: SharedState | null = s;
  try {
    for (let i = 0; i < 3 && last; i++) {
      const r = await postShared("take", { device: me, version: last.version });
      const done = r.ok ? await postShared("started", { device: me, ...snapshot(true) }) : r;
      last = done.state;
      noteState(last);
      if (done.ok || !last) break; // claimed; or the server is away: its next state asks again
      if (i === 2) await stopHere();
    }
  } finally {
    setTaking(false);
    if (last) await onState(last);
    release();
  }
}

/** Ask for the player. An older view (the server restarted, say): once more with the new one, unless another device is
 *  taking over. */
async function askFor(s: SharedState) {
  const r = await postShared("take", { device: me, version: s.version });
  if (r.ok || !r.state || r.state.incoming) return r;
  noteState(r.state);
  return postShared("take", { device: me, version: r.state.version });
}

/** The press is done here at once, silent: the track, its list and its place are on screen before the server has answered.
 *  The sound follows with the answer, or without one after TAKE_MS. */
export async function takeOver(action: () => void, resume?: boolean) {
  const s = useShared.getState().state;
  if (busy || ahead || !s) return;
  busy = true;
  notePress();
  const asked = askFor(s), play = resume ?? sharedPlaying(s);
  const { track, history, historyPos } = usePlayer.getState();
  setTaking(true);
  freeze();
  runSleep();
  if (track && (s.active || borrowed() || !loaded(getAudio()))) loadTrack(track, { autoplay: false, startAt: placeOf(track, s) });
  from = null;
  hushed = true;
  act(action, play);
  usePlayer.getState().patch({ playing: wanted });
  try {
    const r = await Promise.race([asked, new Promise<null>((go) => setTimeout(() => go(null), TAKE_MS))]);
    if (!r) {
      unhush();
      return void goAhead(asked);
    }
    if (!r.ok && r.state) {
      // Someone else was faster: this player shows that.
      quiet();
      usePlayer.getState().patch({ history, historyPos });
      setTaking(false);
      return void (await onState(r.state));
    }
    if (!r.ok) {
      drop(); // the server is away
      unhush();
      return;
    }
    noteState(r.state);
    if (!(await sounding()) && wanted) throw new Error("no sound");
    unhush();
    const done = await postShared("started", { device: me, ...snapshot(true) });
    if (!done.ok && done.state) throw new Error("too late");
    setTaking(false);
    if (done.state) await onState(done.state); // active now, without waiting for the event stream
    else drop(); // the server went away meanwhile: the music plays here, and it hears of it when it is back
    usePlayer.getState().patch({ playing: soundIntent(), loading: false });
  } catch {
    quiet();
    void postShared("cancel", { device: me });
    useShared.setState({ failed: true });
    toastError("Could not play here");
  } finally {
    if (!ahead) setTaking(false);
    release();
  }
}

/** Nothing plays here after all. */
function quiet() {
  const el = getAudio();
  more = false;
  dropLoad();
  el.pause();
  el.volume = 1;
  usePlayer.getState().patch({ playing: false, loading: false });
}

/** The track asked to play has sound to give; false when the browser refuses it or it does not come in time. */
async function sounding(): Promise<boolean> {
  const until = Date.now() + START_MS;
  while (soundsHere() && getAudio().readyState < 3 && Date.now() < until) await new Promise((go) => setTimeout(go, 20));
  return soundsHere() && getAudio().readyState >= 3;
}

/** The server takes its time: the track plays here now, and the player is taken over once it answers. Without an answer
 *  it hears of it when it is back, and the last Play pressed wins. */
async function goAhead(asked: ReturnType<typeof askFor>) {
  ahead = true;
  const r = await asked;
  let last = r.state, claim = !r.ok;
  if (r.ok) {
    if (!(await sounding()) && wanted && soundsHere()) {
      quiet();
      last = (await postShared("cancel", { device: me })).state;
      toastError("Could not play here");
    } else {
      const done = await postShared("started", { device: me, ...snapshot(true) });
      last = done.state;
      claim = !done.ok;
    }
  }
  ahead = false;
  setTaking(false);
  if (!last) drop();
  else if (claim && soundsHere()) await claimAgain(last); // another device was quicker: the last Play pressed wins
  else await onState(last);
}

/** Where the track goes on: where the other device is in it, else the position on screen, else the saved one. */
function placeOf(track: LibraryItem, s: SharedState): number {
  if (s.active && s.track_id === trackKey(track)) return sharedPosition(s);
  const saved = readResume();
  return usePlayerTime.getState().currentTime || (saved?.key === trackKey(track) ? saved.t : 0);
}
