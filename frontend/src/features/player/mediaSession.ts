// The browser's media controls for library playback. `mediaOwner` decides between it and Import's preview: whoever plays
// last sets its own details and handlers.
import { trackCoverUrl, artistText, trackTitle, type LibraryItem } from "@/api";
import { sessionRuns } from "@/app/sessionGate";
import { getMediaOwner, setMediaOwner } from "@/util/mediaOwner";
import { usePlayer, usePlayerTime } from "@/stores/playerStore";
import { getAudio, seekAudio, soundsHere } from "./engine";
import { pressPause, pressPlay } from "./headset";
import { previousOrRestart, seek, step } from "./playback";
import { controlling } from "./controlState";
import { farDevice } from "./far";
import { bindNative, nativeStop, nativeUpdate } from "./nativePlayback";
import { noteUse } from "./idleStop";

const SEEK_DEFAULT = 10;
const supported = () => "mediaSession" in navigator;

export function updateMetadata(track: LibraryItem | null = usePlayer.getState().track) {
  if (!track || getMediaOwner() === "study") return;
  const src = new URL(trackCoverUrl(track, 600), window.location.href).href; // absolute; the app's page is elsewhere
  nativeUpdate({ title: trackTitle(track), artist: artistText(track), album: track.album || "", artwork: src });
  if (!supported()) return;
  // Firefox can throw on artwork shapes it dislikes; never let that break playback.
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: trackTitle(track),
      artist: artistText(track),
      album: track.album || "",
      artwork: ["96x96", "256x256", "512x512"].map((sizes) => ({ src, sizes, type: "image/jpeg" })),
    });
  } catch {
    /* ignore */
  }
}

export function updatePosition(el = getAudio()) {
  if (!el.duration || !Number.isFinite(el.duration) || getMediaOwner() === "study") return;
  nativeUpdate({ position: el.currentTime, duration: el.duration });
  if (!supported() || !navigator.mediaSession.setPositionState) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: el.duration,
      position: Math.min(el.currentTime, el.duration),
      playbackRate: el.playbackRate || 1,
    });
  } catch {
    /* ignore */
  }
}

export function bindHandlers() {
  const el = () => getAudio(); // asked at each press: a crossfade swaps the element
  // The headset and the lock screen too press where the music is, also on another device.
  const elsewhere = () => !!controlling() || !!farDevice();
  const goTo = (t: number) => (elsewhere() ? seek(t) : seekAudio(t));
  const by = (s: number) => goTo(elsewhere() ? usePlayerTime.getState().currentTime + s : Math.min(el().duration || 1e9, el().currentTime + s));
  bindNative({
    play: pressPlay,
    pause: pressPause,
    stop: pressPause,
    previous: previousOrRestart,
    next: () => step(1),
    seekto: (t) => {
      if (t != null) goTo(t);
      updatePosition();
    },
  });
  if (!supported()) return;
  const ms = navigator.mediaSession;
  const set = (a: MediaSessionAction, fn: MediaSessionActionHandler | null) => {
    try {
      ms.setActionHandler(a, fn && ((d) => { if (!noteUse()) fn(d); })); // a headset press counts as being there
    } catch {
      /* unsupported action */
    }
  };
  set("play", pressPlay);
  set("pause", pressPause);
  set("previoustrack", previousOrRestart);
  set("nexttrack", () => step(1));
  set("seekto", (d) => {
    if (d.seekTime != null) {
      goTo(d.seekTime);
      updatePosition();
    }
  });
  set("seekbackward", (d) => by(-(d.seekOffset || SEEK_DEFAULT)));
  set("seekforward", (d) => by(d.seekOffset || SEEK_DEFAULT));
}

/** Library `play`: take the session (Firefox/Zen only pick metadata + handlers up after a play).
 *  During a Study session they stay the session's. */
export function claimSession() {
  if (sessionRuns()) return;
  setMediaOwner("library");
  nativeUpdate({ playing: true });
  if (!supported()) {
    updateMetadata();
    bindHandlers();
    return;
  }
  navigator.mediaSession.playbackState = "playing";
  updateMetadata();
  bindHandlers();
}

/** Study let go of the controls: they are this player's again, as it is now; without a track they go. */
export function giveBackSession() {
  setMediaOwner("library");
  const { track } = usePlayer.getState();
  if (track && soundsHere()) return claimSession();
  if (supported()) {
    navigator.mediaSession.playbackState = track ? "paused" : "none";
    if (!track) navigator.mediaSession.metadata = null;
  }
  if (!track) return nativeStop();
  updateMetadata(track);
  bindHandlers();
  updatePosition();
  markPaused();
}

export function markPaused(el = getAudio()) {
  if (getMediaOwner() === "study") return;
  nativeUpdate({ playing: false, position: el.currentTime });
  if (supported() && getMediaOwner() === "library") navigator.mediaSession.playbackState = "paused";
}
