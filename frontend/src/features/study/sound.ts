// A radio station or a mix, on elements of their own, so the player keeps its track and place. A playlist is the player's
// (now.ts). `wanted`: Pause clears it, a break and the timer's Pause do not.
import { create } from "zustand";
import { quietFor, soundStarts, soundStops, watchElement } from "@/app/sounds";
import { toastError } from "@/app/toast";
import { mixById, MIXES } from "@/features/ambient/mixes";
import { useAmbientPrefs } from "@/features/ambient/prefs";
import { audio, setVolume, startVoice, type Voice } from "@/features/ambient/voice";
import { fadeTo } from "@/features/player/fade";
import { setStudyPrefs, useStudyPrefs, type SoundKind, type StudyPrefs } from "./prefs";
import { allStations } from "./stations";

export type Voiced = Extract<SoundKind, "radio" | "ambience">;
export interface StudySound {
  kind: Voiced | "none";
  title: string;
  sub: string;
  playing: boolean;
  loading: boolean;
  wanted: boolean;
}

const SILENT: StudySound = { kind: "none", title: "", sub: "", playing: false, loading: false, wanted: false };
export const useStudySound = create<StudySound>(() => SILENT);
/** A station or mix has the small player, playing or paused. */
export const isVoiced = (s: StudySound) => s.kind !== "none" && !!s.title;

const FADE_S = 0.6;
const MIX_FADE_S = 6;
const RADIO_TRIES = 3;
const RADIO_WAIT_MS = 3000;

let el: HTMLAudioElement | null = null;
let voice: Voice | null = null;
let gen = 0; // a newer press ends what an older one was still loading
let fades = 0; // what the element plays next ends a fade still running on it
let turn: ReturnType<typeof setTimeout> | undefined;
let again: ReturnType<typeof setTimeout> | undefined;
let tries = 0;
let mixNow: string | null = null;

const set = (patch: Partial<StudySound>) => useStudySound.setState(patch);
useStudySound.subscribe((s, p) => {
  if (s.playing !== p.playing) (s.playing ? soundStarts : soundStops)("study");
});

function element(): HTMLAudioElement {
  if (el) return el;
  const a = (el = watchElement(new Audio()));
  a.addEventListener("playing", () => { tries = 0; set({ playing: true, loading: false }); });
  a.addEventListener("waiting", () => set({ loading: true }));
  a.addEventListener("ended", broke);
  a.addEventListener("error", () => { if (a.getAttribute("src")) broke(); });
  return a;
}

/** The stream stopped answering: it is tried again a few times. */
function broke() {
  const { kind, wanted } = useStudySound.getState();
  if (!wanted || kind !== "radio") return;
  if (tries++ < RADIO_TRIES) {
    set({ loading: true });
    clearTimeout(again);
    again = setTimeout(() => void play(), RADIO_WAIT_MS);
    return;
  }
  tries = 0;
  silence(0);
  set({ playing: false, loading: false, wanted: false });
  toastError("This station does not answer", "Try another one.");
}

/** Everything of Study's that sounds fades out. */
function silence(seconds: number) {
  gen++;
  clearTimeout(turn);
  clearTimeout(again);
  voice?.stop(Math.max(0.05, seconds));
  voice = null;
  const a = el, my = ++fades;
  if (!a || a.paused) return;
  void fadeTo(a, 0, seconds * 1000, () => my === fades).then(() => {
    if (my !== fades) return;
    a.pause();
    a.volume = 1;
  });
}

async function play() {
  const p = useStudyPrefs.getState(), kind = p.sound;
  const was = useStudySound.getState();
  if (kind !== "radio" && kind !== "ambience") return endSound();
  silence(FADE_S);
  const my = gen;
  quietFor("study");
  const start = async (url: string) => {
    const a = element();
    if (my !== gen) return;
    fades++;
    a.volume = 1;
    a.src = url;
    await a.play().catch((e: DOMException) => {
      if (my === gen && e.name === "NotAllowedError") set({ playing: false, loading: false, wanted: false });
    });
  };
  if (kind === "radio") {
    set({ kind, title: p.station.name, sub: "Radio", wanted: true, loading: true, playing: was.playing && was.kind === kind });
    return start(p.station.url);
  }
  el?.pause();
  const mix = mixById(p.order === "one" ? p.mix : (mixNow ?? p.mix))!;
  mixNow = mix.id;
  set({ kind, title: mix.name, sub: "Ambience", wanted: true, loading: true, playing: was.playing && was.kind === kind });
  const { ctx } = audio();
  setVolume(useAmbientPrefs.getState().volume);
  if (ctx.state !== "running") await ctx.resume().catch(() => {});
  const next = await startVoice(mix, was.playing && was.kind === kind ? MIX_FADE_S / 3 : FADE_S).catch(() => null);
  if (my !== gen) return void next?.stop(0.1);
  voice = next;
  set({ playing: !!next, loading: false, wanted: !!next });
  if (!next) return toastError("Could not load this mix");
  nextMixLater();
}

/** All in Turn and Shuffle: the next mix after the chosen time. */
function nextMixLater() {
  clearTimeout(turn);
  const { order, every } = useStudyPrefs.getState();
  if (order !== "one" && voice) turn = setTimeout(() => stepSound(1), every * 1000);
}

export const startSound = () => { mixNow = null; tries = 0; void play(); };

/** Paused by hand. */
export function pauseSound() {
  hush();
  set({ wanted: false });
}
/** Quiet without forgetting that it should sound: a break, the timer's Pause. */
export function hush(seconds = FADE_S) {
  if (useStudySound.getState().kind === "none") return;
  silence(seconds);
  if (useStudySound.getState().kind === "radio" && el) { // a live stream is not held open
    const a = el;
    setTimeout(() => { if (a.paused) { a.removeAttribute("src"); a.load(); } }, FADE_S * 1000 + 300);
  }
  set({ playing: false, loading: false });
}
export const resumeSound = () => void play();
export const toggleSound = () => (useStudySound.getState().playing || useStudySound.getState().loading ? pauseSound() : resumeSound());

/** Stop When Idle For: how loud it is as it fades, and the stop at the end. */
export const levelSound = (v: number) => {
  if (el) el.volume = v;
  if (voice) setVolume(useAmbientPrefs.getState().volume * v);
};
export const stopIdle = () => { hush(0); set({ wanted: false }); };

/** The next or previous station or mix. */
export function stepSound(d: 1 | -1) {
  const p = useStudyPrefs.getState(), at = (i: number, n: number) => (((i + d) % n) + n) % n;
  if (p.sound === "radio") {
    const all = allStations(p.stations), now = all.findIndex((s) => s.id === p.station.id);
    const { id, name, url } = all[now < 0 && d < 0 ? all.length - 1 : at(now, all.length)]!;
    setStudyPrefs({ station: { id, name, url } });
    tries = 0;
  } else if (p.sound === "ambience") {
    const cur = mixNow ?? p.mix;
    let i = at(MIXES.findIndex((m) => m.id === cur), MIXES.length);
    if (p.order === "shuffle") while (MIXES[i]!.id === cur) i = Math.floor(Math.random() * MIXES.length);
    mixNow = MIXES[i]!.id;
    if (p.order === "one") setStudyPrefs({ mix: mixNow });
  }
  void play();
}

/** A pick in the card's lists: heard at once, and paused by a second press. */
export function pickSound(patch: { station: StudyPrefs["station"] } | { mix: string }) {
  const { kind, title, playing, loading } = useStudySound.getState();
  const sound: Voiced = "station" in patch ? "radio" : "ambience";
  const name = "station" in patch ? patch.station.name : mixById(patch.mix)?.name;
  if ((playing || loading) && kind === sound && title === name) return pauseSound();
  if ("mix" in patch) mixNow = patch.mix;
  setStudyPrefs({ ...patch, sound });
  void play();
}
/** How long mixes play or in what order was changed. */
export const reorderSound = (patch: Parameters<typeof setStudyPrefs>[0]) => { setStudyPrefs(patch); nextMixLater(); };

export function endSound() {
  silence(FADE_S * 2);
  useStudySound.setState(SILENT);
}
