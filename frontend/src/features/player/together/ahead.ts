// The song that follows by itself, on the leading device: loaded before its turn, and the others are told when it starts.
import type { NextStart } from "@/api";
import { hasFeature } from "@/api/compat";
import { useConfig } from "@/app/configStore";
import { usePlayer } from "@/stores/playerStore";
import { trackKey } from "@/util/trackKey";
import { onOthersToo } from "../controlState";
import { loadAhead } from "../engine";
import { nextTrack } from "./next";

const LOAD_MS = 20_000, TELL_MS = 6000;
/** From the last sound of a song to the first of the next: room for the browser to change over. */
const GAP_MS = 150;
/** An end measured anew counts as moved from here on. */
const MOVED_MS = 8;

let loaded: { key: string; el: HTMLAudioElement } | null = null;
let plan: NextStart | null = null;

/** The start the others are told of. */
export const arranged = () => plan;

/** Looked at while a song sounds that ends at `end` (the server's clock). True: the others have to hear of a change. */
export function arrange(end: number, now: number): boolean {
  const was = plan, { track } = usePlayer.getState(), next = nextTrack(), key = next && onOthersToo(next) ? trackKey(next) : null;
  if (!key || !track || key === trackKey(track) || end - now > LOAD_MS || !hasFeature(useConfig.getState().config, "together-next")) {
    if (loaded) loadAhead(null);
    loaded = plan = null;
    return !!was;
  }
  if (loaded?.key !== key) {
    loaded = { key, el: loadAhead(next) };
    plan = null;
  }
  if (end - now > TELL_MS) plan = null;
  else if (loaded.el.readyState >= 3 && (!plan || Math.abs(end + GAP_MS - plan.at) > MOVED_MS)) plan = { track_id: key, at: end + GAP_MS };
  return plan !== was;
}

/** The track now on is the one arranged: when it starts. Used up by asking. */
export function takeArranged(key: string): number | null {
  const at = plan?.track_id === key ? plan.at : null;
  loaded = plan = null;
  return at;
}
