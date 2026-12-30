// Several Devices in Play On (PLY-73): which devices have a box, a tick, and what a press on one does.
import { create } from "zustand";
import { postShared, type SharedDevice, type SharedState } from "@/api";
import { toastError } from "@/app/toast";
import { control } from "../handover";
import { me, sharedPlaying, useShared } from "../shared";

/** The boxes are shown, also while only one device plays. */
export const useMany = create<{ open: boolean }>(() => ({ open: false }));

const NO_ANSWER_MS = 12_000;

/** The devices that play the shared music: the one that has the player, and those along with it. */
export const playingOn = (s: SharedState | null) => (s?.active && s.with?.length ? [s.active, ...s.with] : []);

const choose = (ids: string[]) => postShared("together", { device: me, with: ids });

/** The last row: boxes to tick, or back to one device. */
export function toggleMany(s: SharedState) {
  const many = !!s.with?.length || useMany.getState().open;
  useMany.setState({ open: !many });
  stopWatch();
  if (many && s.with?.length) void choose([]);
}

/** Tick a device, or take its tick away. The last one keeps it. */
export function toggleDevice(s: SharedState, d: SharedDevice) {
  const along = s.with ?? [];
  stopWatch();
  if (d.id === s.active) {
    const to = along.includes(me) ? me : along[0];
    if (to === me) control(() => {}, sharedPlaying(s)); // another one leads from now on, where this one was
    else if (to) void postShared("transfer", { device: me, target: to, version: s.version });
  } else if (along.includes(d.id)) void choose(along.filter((x) => x !== d.id));
  else {
    void choose([...along, d.id]);
    if (d.id !== me) watch(d);
  }
}

let stopWatch = () => {};
/** A device that takes its own tick away again could not play. */
function watch(d: SharedDevice) {
  let was = false;
  const stop = useShared.subscribe(({ state }) => {
    const on = !!state?.with?.includes(d.id);
    if (was && !on) {
      stopWatch();
      if (state?.active !== d.id) toastError(`Could not play on ${d.name}`);
    }
    was ||= on;
  });
  const timer = setTimeout(() => stopWatch(), NO_ANSWER_MS);
  stopWatch = () => { stop(); clearTimeout(timer); stopWatch = () => {}; };
}
