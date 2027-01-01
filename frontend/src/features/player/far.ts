// Another device has the player (PLY-21): presses here are sent there, and this player shows at once what they will do.
// A press nobody answers is done here instead. The other side: controlled.ts.
import { pressThere, type Press, type SharedDevice } from "@/api";
import { show } from "./controlling";
import { me, remoteActive, showShared, stopTicker, useShared } from "./shared";
import { drop } from "./stream";

/** Until then a state from before the last press is not shown. */
const ANSWER_MS = 4000;
/** The other device answers within 2 s, or the server says that it did not. */
const SERVER_MS = 2500;

let seq = Date.now(); // counts on over a restart of this page
let pressedAt = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
/** A device that did not answer, as of its last report: the presses are done here until it reports again. */
let deaf: { id: string; at: number } | null = null;
/** What happens with the press being sent when nobody answers. */
let instead: { again: () => void; sounds: boolean } | null = null;

/** The device that has the player, when it is there and takes presses. */
export function farDevice(): SharedDevice | null {
  const s = remoteActive(), d = s?.track_id ? s.devices.find((x) => x.id === s.active) : undefined;
  return s && d?.online && d.controls && !(deaf?.id === d.id && deaf.at === s.at) ? d : null;
}

/** This state is older than what was pressed here. */
export const beforePress = (ack: Record<string, number> = {}) => (ack[me] ?? 0) < seq && Date.now() - pressedAt < ANSWER_MS;

/** Run `there`, which sends a press; `again` does it once more, when that device is gone: here, then. */
export function pressAcross(there: () => void, again: () => void, sounds: boolean) {
  instead = { again, sounds };
  there();
  instead = null;
}

let sending: Promise<void> = Promise.resolve(); // one after the other: quick presses keep their order

export function pressFar(p: Press) {
  const d = farDevice(), other = instead;
  if (!d) return;
  stopTicker();
  show(p);
  pressedAt = Date.now();
  clearTimeout(timer);
  timer = setTimeout(showShared, ANSWER_MS);
  const press = { ...p, device: me, target: d.id, seq: ++seq };
  sending = sending.then(async () => {
    const s = useShared.getState().state;
    if (s?.active !== d.id) return other?.again(); // the player moved meanwhile
    const heard = farDevice() ? await pressThere(press, SERVER_MS, AbortSignal.timeout(SERVER_MS)) : false;
    if (heard) return;
    pressedAt = 0;
    if (heard === null) drop(); // the server is away: every press works here
    else deaf = { id: d.id, at: useShared.getState().state?.at ?? 0 };
    showShared();
    if (other?.sounds || heard === null) other?.again();
  });
}
