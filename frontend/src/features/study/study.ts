// Study as a whole: the timer (session.ts) and what sounds beside it (now.ts). A session touches the sound at its start, in
// breaks and with the timer's Pause, and at no other time.
import { confirm } from "@/app/confirm";
import { setSessionGate } from "@/app/sessionGate";
import { addSound, quietFor, reserveSound } from "@/app/sounds";
import { togglePlay } from "@/features/player/playback";
import { holdIdleStop, idleStopsToo } from "@/features/player/idleStop";
import { usePlayer } from "@/stores/playerStore";
import { endCard, startCard } from "./card";
import { clock } from "./clock";
import { followPlayer, heardNow, startChosen } from "./now";
import { leftOf, onSessionEnd, pauseSession, resumeSession, startSession, stopSession, useStudy } from "./session";
import { endSound, hush, isVoiced, levelSound, pauseSound, resumeSound, stopIdle, useStudySound } from "./sound";
import { startStudySync } from "./syncLog";

const inSession = () => !!useStudy.getState().s;
export const sessionNow = inSession;

/** What a break or the timer's Pause quieted: it comes back, unless something was played meanwhile. "start": a session
 *  found as the page loaded, whose sound is not there yet. */
let held: "voice" | "start" | number | null = inSession() ? "start" : null;

function quiet() {
  const heard = heardNow();
  if (!heard) return;
  if (heard !== "playlist") {
    hush();
    held = "voice";
    return;
  }
  const { track } = usePlayer.getState();
  togglePlay();
  held = track!.id;
}

function soundBack() {
  const was = held;
  held = null;
  if (was === null || heardNow()) return;
  if (was === "start") startChosen();
  else if (was === "voice") { if (isVoiced(useStudySound.getState())) resumeSound(); }
  else if (usePlayer.getState().track?.id === was) togglePlay();
}

export function begin() {
  held = null;
  startSession();
  if (heardNow()) return;
  quietFor("study");
  startChosen();
}

/** The big button: the timer and the sound, together. */
export function toggleTimer() {
  const { s } = useStudy.getState();
  if (!s) return begin();
  if (s.endsAt) {
    pauseSession();
    return quiet();
  }
  resumeSession();
  if (s.phase === "focus") soundBack();
}

/** A song in Import is about to sound during a session. */
function askToEnd(go: () => void) {
  const { s } = useStudy.getState();
  if (!s) return go();
  void confirm({
    title: "End the session?",
    description: `${clock(leftOf(s, Date.now()))} is left in this ${s.phase === "break" ? "break" : "round"}.`,
    confirmLabel: "End Session",
    cancelLabel: "Keep Studying",
  }).then((ok) => {
    if (!ok) return;
    stopSession();
    go();
  });
}

let started = false;
/** Once, from the app shell. */
export function startStudy() {
  if (started) return;
  started = true;
  startStudySync();
  followPlayer();
  holdIdleStop(inSession);
  idleStopsToo({ on: () => useStudySound.getState().playing, level: levelSound, stop: stopIdle });
  setSessionGate({ runs: inSession, ask: askToEnd });
  onSessionEnd(() => { held = null; endCard(); });
  startCard(toggleTimer);
  useStudy.subscribe((a, b) => {
    if (!a.s !== !b.s) reserveSound(inSession());
    if (a.s && b.s && a.s.phase !== b.s.phase) {
      if (a.s.phase === "break") quiet();
      else soundBack();
    }
  });
  const played = () => { if (heardNow()) held = null; };
  usePlayer.subscribe((a, b) => { if (a.playing && !b.playing) played(); });
  useStudySound.subscribe((a, b) => {
    if ((a.playing || a.loading) && !b.playing && !b.loading) played();
    if (isVoiced(b) && !isVoiced(a) && !inSession()) endCard();
  });
  addSound("study", {
    // A song takes its place; Import only borrows the ears.
    giveWay: (to) => {
      if (!isVoiced(useStudySound.getState())) return;
      if (to === "player" || to === "together") endSound();
      else pauseSound();
    },
    unplugged: pauseSound, // the sound alone: the timer runs on
    // Radio is a media element, which the system pauses itself.
    call: {
      when: () => useStudySound.getState().kind === "ambience",
      pause: hush,
      resume: () => {
        const { s } = useStudy.getState();
        if (useStudySound.getState().wanted && (!s || (s.endsAt && s.phase === "focus"))) resumeSound();
      },
    },
  });
  reserveSound(inSession());
}
