// What this device plays, as the server and the other devices hear it.
import { usePlayer } from "@/stores/playerStore";
import { audioPosition, getAudio } from "./engine";
import { soundIntent } from "./fade";
import { withoutList } from "./keepList";
import { pressedHere, sharedListIds } from "./shared";
import { trackKey } from "@/util/trackKey";

/** The last press done here for each other device. */
export const acks: Record<string, number> = {};

let lastListSig = "";
/** The next report sends the whole list again. */
export const forgetSentList = () => void (lastListSig = "");

/** What this device plays, for the server. The play list only when it changed (or `full`). */
export function snapshot(full = false) {
  const p = usePlayer.getState();
  const el = getAudio();
  const ids = p.list.map(trackKey);
  const sig = `${ids.length}:${ids.join(",")}`;
  const withList = full || sig !== lastListSig || sharedListIds().join(",") !== ids.join(",");
  lastListSig = sig;
  const list = withoutList() ? {} : {
    pos: p.pos, order: p.order, queue: p.queue.map((e) => trackKey(e.track)), shuffle: p.shuffle, repeat: p.repeat, label: p.contextLabel,
    ...(withList ? { list: ids } : {}),
  };
  return {
    position: audioPosition() || 0, playing: soundIntent(), pressed: pressedHere(), duration: Number.isFinite(el.duration) ? el.duration : 0,
    track_id: p.track ? trackKey(p.track) : null, ...list,
    ack: acks, sleep: p.sleep, sleepLeft: p.sleepEndsAt ? Math.max(0, p.sleepEndsAt - Date.now()) : 0,
  };
}
