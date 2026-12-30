// Play and Pause on the headphones, the lock screen or the notification: like a press here, on the device that has the player.
import { usePlayer } from "@/stores/playerStore";
import { controlling } from "./controlState";
import { drive } from "./controlling";
import { borrowed, getAudio } from "./engine";
import { softPause, softPlay } from "./fade";
import { farDevice } from "./far";
import { control, handoverBusy } from "./handover";
import { togglePlay } from "./playback";
import { notePress } from "./press";
import { needsTakeover } from "./shared";

/** Never a pause. */
export function pressPlay() {
  if (controlling() || !usePlayer.getState().track) return togglePlay();
  if ((needsTakeover() || borrowed()) && !handoverBusy()) return control(() => {}, true, () => drive({ do: "toggle", playing: true }));
  control(() => {
    notePress();
    softPlay(getAudio());
  }, true);
}

export function pressPause() {
  if (controlling() || farDevice()) drive({ do: "toggle", playing: false });
  else softPause(getAudio());
}
