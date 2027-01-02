// The device that has the player leads: it says where exactly it is, and the others go by that. Its own sound is left alone.
import { sendBeat } from "@/api";
import { usePlayer } from "@/stores/playerStore";
import { trackKey } from "@/util/trackKey";
import { controlling } from "../controlState";
import { audioPosition, getAudio, onAudio, startLeading } from "../engine";
import { soundIntent } from "../fade";
import { gainOf } from "../output";
import { me, useShared } from "../shared";
import { arrange, arranged, takeArranged } from "./ahead";
import { clockKnown, clockNow, holdClock } from "./clock";
import { group } from "./group";
import { readOutput, Steady } from "./heard";
import { nextKey } from "./next";

const READ_MS = 60;
const BEAT_MS = 2000;
/** Its place moved by this much against what the others were told: they hear it at once. */
const MOVED_S = 0.005, MOVED_OWN_S = 0.012;
/** A track starts this much after it is ready, so all start it together. */
const TOGETHER_MS = 450;
const READY_MS = 4000;

const began = new Steady();
let timer: ReturnType<typeof setInterval> | null = null, letGo = () => {};
let told = { at: 0, began: 0, sure: false };
/** A start all wait for: when, and at which place. */
let ahead: { at: number; pos: number } | null = null;
/** From play to the sound, as measured at the last such start (s). */
let lag = 0.1, learned = false, planned: number | null = null;

function tell() {
  if (!group.lead || !clockKnown()) return;
  const el = getAudio();
  if (el.ended && arranged() && !ahead) return; // the next one starts as it was said to
  const { track } = usePlayer.getState(), sounds = !el.paused && el.readyState >= 3 && soundIntent();
  const now = clockNow();
  if (sounds && planned !== null && learned && !began.known(el)) return; // it starts as it was said to
  if (sounds && !began.some) began.add(el);
  const at = ahead?.at ?? now, playing = !!ahead || sounds;
  const pos = ahead?.pos ?? (sounds ? now / 1000 - began.value : audioPosition() || 0);
  const sure = ahead ? learned : sounds && (began.known(el) || (planned !== null && learned));
  told = { at: now, began: began.value, sure };
  void sendBeat(me, { track_id: track ? trackKey(track) : null, pos, at, playing, sure, next: nextKey(), then: playing && !ahead ? arranged() : null });
}

function read() {
  const el = getAudio();
  readOutput(el);
  if (!clockKnown()) return began.clear(); // a reading by an unknown clock is hours off
  if (el.paused || el.seeking || el.readyState < 3) began.clear();
  else began.add(el);
  const now = began.known(el), moved = now && (!told.sure || planned !== null || Math.abs(began.value - told.began) > (gainOf(el) ? MOVED_S : MOVED_OWN_S));
  if (now && planned !== null) {
    lag = Math.min(0.4, Math.max(0, lag + began.value - planned));
    planned = null;
    learned = true;
  }
  const other = now && !ahead && Number.isFinite(el.duration) && arrange((began.value + el.duration) * 1000, clockNow());
  if (clockNow() - told.at > BEAT_MS || (moved && !ahead) || other) tell();
}

/** At the time the others were told of; else ready first, then a short wait in which they get ready too. */
async function startTogether(el: HTMLAudioElement, pos: number) {
  const src = el.src, until = performance.now() + READY_MS, said = takeArranged(trackKey(usePlayer.getState().track!));
  const soon = said !== null && el.readyState >= 3 && clockKnown();
  if (clockKnown() && !soon) void sendBeat(me, { track_id: trackKey(usePlayer.getState().track!), pos, at: clockNow(), playing: false, sure: false, next: nextKey() });
  while (el.readyState < 3 && performance.now() < until && el.src === src) await new Promise((go) => setTimeout(go, 20));
  if (el.src !== src || !group.waiting) return;
  if (!clockKnown()) {
    group.waiting = false;
    return void el.play().catch(() => {});
  }
  ahead = { at: soon ? Math.max(said, clockNow() + lag * 1000) : clockNow() + TOGETHER_MS, pos: el.currentTime };
  tell();
  await new Promise((go) => setTimeout(go, ahead!.at - clockNow() - lag * 1000));
  planned = ahead ? ahead.at / 1000 - ahead.pos : null;
  ahead = null;
  if (el.src !== src || !group.waiting) return;
  group.waiting = false;
  began.clear();
  void el.play().catch(() => {});
}

const plain = group.start;
function follow() {
  const { state, connected } = useShared.getState();
  const lead = connected && state?.active === me && !!state.with?.length && !controlling();
  if (lead === group.lead) return;
  group.lead = lead;
  if (!lead) {
    if (group.waiting) void getAudio().play().catch(() => {});
    group.waiting = false;
    if (timer) clearInterval(timer);
    timer = null;
    letGo();
    return;
  }
  letGo = holdClock();
  began.clear();
  told.at = 0;
  startLeading();
  timer = setInterval(read, READ_MS);
}

export function startLead() {
  group.start = (el) => {
    const now = !group.lead || group.hurry;
    group.hurry = false;
    if (now) return plain(el);
    group.waiting = true;
    usePlayer.getState().patch({ playing: true });
    void startTogether(el, audioPosition());
  };
  useShared.subscribe((s, prev) => {
    follow();
    if (group.lead && s.state?.with !== prev.state?.with && s.state?.with?.join() !== prev.state?.with?.join()) tell();
  });
  for (const ev of ["playing", "pause", "seeked"] as const) onAudio(ev, () => {
    if (group.waiting) return;
    began.clear();
    tell();
  });
  usePlayer.subscribe((s, prev) => { if (s.playing !== prev.playing && !group.waiting) tell(); });
}
