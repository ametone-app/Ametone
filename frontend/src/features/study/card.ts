// The session in the phone's notification and lock screen, and in a computer's media entry: the round, when it ends, and
// Study's picture. Without a session a station or mix is shown by its name; a song has the player's own entry.
import { clock } from "./clock";
import { claimMedia, releaseMedia, type Entry } from "./media";
import { loadOwnPicture, useOwnPicture } from "./ownPicture";
import { PICTURES } from "./pictures";
import { trackTitle } from "@/api";
import { usePlayer } from "@/stores/playerStore";
import { useStudyPrefs } from "./prefs";
import { leftOf, roundsOf, useStudy, type Session } from "./session";
import { playSilence } from "./silence";
import { heardNow, stepHeard } from "./now";
import { isVoiced, pauseSound, resumeSound, stepSound, useStudySound } from "./sound";

const at = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** The two lines. */
export function cardText(s: Session, rounds: number, sound: string): { title: string; sub: string } {
  const rest = s.phase === "break", round = `Round ${s.round + 1} of ${roundsOf(s, rounds)}`;
  if (!s.endsAt) return { title: `Paused · ${rest ? "Break" : round}`, sub: `${clock(s.left)} left` };
  if (rest) return { title: "Break", sub: `Until ${at(s.endsAt)} · Next: round ${s.round + 2}` };
  return { title: `Focus · ${round}`, sub: [`Until ${at(s.endsAt)}`, sound].filter(Boolean).join(" · ") };
}

function picture(): string {
  const id = useStudyPrefs.getState().picture, own = useOwnPicture.getState().url;
  return id === "own" && own ? own : (PICTURES.find((p) => p.id === id) ?? PICTURES[0]).small;
}

let ran = false; // a session found paused as the page loads has no entry until it runs

function show(toggle: () => void) {
  const { s } = useStudy.getState(), snd = useStudySound.getState();
  if (!s) {
    if (!isVoiced(snd) || !(snd.wanted || snd.playing)) return;
    return claimMedia({ title: snd.title, sub: snd.sub, track: null, playing: snd.playing, on: { play: resumeSound, pause: pauseSound, step: stepSound } });
  }
  if (s.endsAt && !ran) loadOwnPicture();
  ran ||= !!s.endsAt;
  if (!ran) return;
  const p = useStudyPrefs.getState(), heard = heardNow(), { track } = usePlayer.getState();
  const name = isVoiced(snd) ? snd.title : heard && track ? trackTitle(track) : "", left = leftOf(s, Date.now());
  const entry: Entry = {
    ...cardText(s, p.rounds, name), track: null, playing: !!s.endsAt, picture: picture(),
    part: { length: s.length / 1000, position: (s.length - left) / 1000 },
    on: { play: () => { if (!useStudy.getState().s?.endsAt) toggle(); }, pause: () => { if (useStudy.getState().s?.endsAt) toggle(); }, step: p.sound === "none" && !name ? null : stepHeard },
  };
  playSilence(!!s.endsAt);
  claimMedia(entry);
}

/** The session, or a station or mix without one, is over. What still sounds keeps an entry of its own. */
export function endCard() {
  ran = false;
  playSilence(null);
  if (isVoiced(useStudySound.getState())) show(() => {});
  else releaseMedia();
}

/** Once: the entry follows the timer, the sound, the rounds and the picture. `toggle`: the timer's Play and Pause. */
export function startCard(toggle: () => void) {
  const now = () => show(toggle);
  useStudy.subscribe((a, b) => { if (a.s && a.s !== b.s) now(); });
  useStudySound.subscribe((a, b) => { if (a.title !== b.title || a.sub !== b.sub || a.playing !== b.playing || a.wanted !== b.wanted) now(); });
  usePlayer.subscribe((a, b) => { if (useStudy.getState().s && (a.track !== b.track || a.playing !== b.playing)) now(); });
  useStudyPrefs.subscribe((a, b) => { if (useStudy.getState().s && (a.rounds !== b.rounds || a.picture !== b.picture || a.sound !== b.sound)) now(); });
  useOwnPicture.subscribe(() => { if (useStudy.getState().s) now(); });
}
