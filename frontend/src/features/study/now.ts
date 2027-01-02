// What sounds as Study sees it: a station or mix (sound.ts), or the player's music, which stands under Playlist. In silence
// it is the last choice, which Start plays.
import { create } from "zustand";
import { artistText, trackTitle } from "@/api";
import { toastError } from "@/app/toast";
import { playList, previousOrRestart, step, togglePlay } from "@/features/player/playback";
import { usePlayer, type PlayerState } from "@/stores/playerStore";
import { playlistTracks } from "./list";
import { setStudyPrefs, soundName, useStudyPrefs, type SoundKind, type StudyPrefs } from "./prefs";
import { useStudy } from "./session";
import { endSound, isVoiced, pauseSound, resumeSound, startSound, stepSound, useStudySound, type StudySound } from "./sound";

/** The player's track that was paused in Study or during a session: it is the last choice until another one is made. */
const useKept = create<{ id: number | null }>(() => ({ id: null }));
const inStudy = () => !!useStudy.getState().s || /^#\/study/.test(location.hash);

const heardIn = (v: StudySound, p: Pick<PlayerState, "playing" | "track">): SoundKind | null =>
  v.playing || v.loading ? v.kind : p.playing && p.track ? "playlist" : null;
/** What is heard now, or about to be; null in silence. */
export const heardNow = () => heardIn(useStudySound.getState(), usePlayer.getState());
const keptNow = () => { const { track } = usePlayer.getState(); return !!track && useKept.getState().id === track.id && !isVoiced(useStudySound.getState()); };

/** Once, from study.ts. */
export function followPlayer() {
  usePlayer.subscribe((a, b) => {
    if (b.playing && !a.playing && a.track && inStudy()) useKept.setState({ id: a.track.id });
  });
  useStudySound.subscribe((a, b) => { if (isVoiced(a) && !isVoiced(b)) useKept.setState({ id: null }); });
}

const NAMES: Record<SoundKind, string> = { radio: "Radio", playlist: "Playlist", ambience: "Ambience", none: "Study" };

export interface Now {
  heard: SoundKind | null;
  /** The kind the card's line is about, and its name there. */
  kind: SoundKind;
  name: string;
  /** The two lines of the timer. */
  title: string;
  sub: string;
  /** There is nothing to play or to skip. */
  none: boolean;
}

/** All of it for the screen. */
export function useNow(): Now {
  const p = useStudyPrefs(), v = useStudySound(), kept = useKept((s) => s.id);
  const track = usePlayer((s) => s.track), playing = usePlayer((s) => s.playing), label = usePlayer((s) => s.contextLabel);
  const rest = useStudy((x) => x.s?.phase === "break");
  const heard = heardIn(v, { playing, track });
  const resting = rest && !heard ? "Paused for the break" : "";
  if (isVoiced(v)) return { heard, kind: v.kind, name: v.title, title: v.title, sub: resting || v.sub, none: false };
  if (track && (heard || kept === track.id)) return { heard, kind: "playlist", name: label || trackTitle(track), title: trackTitle(track), sub: resting || artistText(track), none: false };
  const none = p.sound === "none";
  return { heard, kind: p.sound, name: soundName(p), title: soundName(p), sub: none ? NAMES.none : resting || NAMES[p.sound], none };
}

async function startPlaylist({ id, name }: NonNullable<StudyPrefs["playlist"]>) {
  const { track, contextLabel } = usePlayer.getState();
  if (track && contextLabel === name) return togglePlay(); // it goes on where it was
  const tracks = await playlistTracks(id).catch(() => null);
  if (!tracks?.length) return toastError(tracks ? "This playlist has no tracks" : "Could not open this playlist");
  playList(tracks, 0, name, { shuffle: false });
}

/** The last choice sounds. False: there is none yet, a playlist has to be picked. */
export function startChosen(): boolean {
  const p = useStudyPrefs.getState(), v = useStudySound.getState();
  if (keptNow()) togglePlay();
  else if (p.sound === "playlist") {
    if (!p.playlist) return false;
    void startPlaylist(p.playlist);
  } else if (v.kind === p.sound && p.sound !== "none") resumeSound();
  else if (p.sound !== "none") startSound();
  return true;
}

export function pauseHeard() {
  const { playing, loading } = useStudySound.getState();
  if (playing || loading) pauseSound();
  else if (usePlayer.getState().playing) togglePlay();
}

/** The card's Play and Pause. False: a playlist has to be picked first. */
export function toggleHeard(): boolean {
  if (!heardNow()) return startChosen();
  pauseHeard();
  return true;
}

/** A tile: what it says sounds at once, and a press on what sounds pauses it. False: a playlist has to be picked first. */
export function pressKind(kind: SoundKind): boolean {
  if (kind === heardNow()) {
    pauseHeard();
    return true;
  }
  const again = kind === "playlist" && keptNow();
  if (kind === "playlist" && !again && !useStudyPrefs.getState().playlist) return false; // nothing changes until one is picked
  setStudyPrefs({ sound: kind });
  if (!again) useKept.setState({ id: null });
  if (kind !== "none") return startChosen();
  if (usePlayer.getState().playing) togglePlay();
  useKept.setState({ id: null });
  endSound();
  return true;
}

/** A playlist picked in the card's list. */
export function pressPlaylist(playlist: NonNullable<StudyPrefs["playlist"]>) {
  const { playing, contextLabel } = usePlayer.getState();
  setStudyPrefs({ sound: "playlist", playlist });
  useKept.setState({ id: null });
  if (heardNow() === "playlist" && playing && contextLabel === playlist.name) return togglePlay();
  void startPlaylist(playlist);
}

/** Previous and Next of what the card names. */
export function stepHeard(d: 1 | -1) {
  const { sound } = useStudyPrefs.getState();
  const voiced = isVoiced(useStudySound.getState());
  if (voiced || (heardNow() !== "playlist" && !keptNow() && sound !== "playlist")) return stepSound(d);
  if (!usePlayer.getState().track) return void startChosen();
  if (d > 0) step(1);
  else previousOrRestart();
}
