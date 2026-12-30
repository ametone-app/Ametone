import type { ReactNode } from "react";
import { MonitorSmartphone } from "lucide-react";
import { cn } from "my-you-eye";
import { usePlayer } from "@/stores/playerStore";
import { DisconnectX } from "./ControlLine";
import { useControlling } from "./controlState";
import { DeviceIcon } from "./DevicesMenu";
import { me, useShared } from "./shared";
import { playingOn } from "./together/many";

/** The small line over the title (PLY-20): the device that plays or is controlled, else where playback comes from.
 *  With shared playback on it keeps its height when empty. */
export function PlayerHeading() {
  const label = usePlayer((s) => s.contextLabel);
  const state = useShared((s) => (s.connected ? s.state : null));
  const target = useControlling((s) => s.device);
  const other = state?.active && state.active !== me ? state.devices.find((d) => d.id === state.active) : undefined;
  if (target) return <Line text={`Controlling ${target.name}`} kind={target.kind}><DisconnectX /></Line>;
  const many = playingOn(state).length;
  if (many) return <Line text={`Playing on ${many} devices`} kind="many" />;
  if (other) return <Line text={other.online ? `Playing on ${other.name}` : `${other.name} is not answering`} kind={other.kind} />;
  return label || state ? <Line text={label && `Playing from ${label}`} /> : null;
}

/** `kind`: the device named in it, whose icon stands before the text. */
function Line({ text, kind, children }: { text: string; kind?: string; children?: ReactNode }) {
  return (
    <p className={cn("m-0 flex h-[1.03125rem] min-w-0 items-center gap-1.5 text-[0.6875rem] font-medium uppercase tracking-wider", kind ? "text-primary" : "text-muted")}>
      {kind === "many" ? <MonitorSmartphone aria-hidden className="size-3.5 shrink-0" /> : kind && <DeviceIcon kind={kind} className="size-3.5 shrink-0" />}
      <span className="truncate" title={text || undefined}>{text}</span>
      {children}
    </p>
  );
}
