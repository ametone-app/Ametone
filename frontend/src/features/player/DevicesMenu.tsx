import { Check, Globe, Monitor, MonitorSmartphone, Smartphone, Speaker } from "lucide-react";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Tooltip } from "my-you-eye";
import { postShared, type SharedDevice } from "@/api";
import { control } from "./handover";
import { usePlayer } from "@/stores/playerStore";
import { onOthersToo, useControlling } from "./controlState";
import { controlDevice, endControl } from "./controlling";
import { playingOn, toggleDevice, toggleMany, useMany } from "./together/many";
import { useFeature } from "@/app/configStore";
import { me, sharedPlaying, useShared } from "./shared";

const ICON = { desktop: Monitor, phone: Smartphone, browser: Globe } as const;
const KIND = { desktop: "Desktop app", phone: "Phone", browser: "Browser" } as const;

/** A device's kind icon (desktop app, phone, browser). */
export function DeviceIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = ICON[kind as keyof typeof ICON] ?? Globe;
  return <Icon aria-hidden className={className} />;
}

/** D1: the speaker button beside Sleep and Up Next; in the accent colour while another device plays. Its list moves the music. */
export function DevicesMenu() {
  const state = useShared((s) => s.state), connected = useShared((s) => s.connected);
  const target = useControlling((s) => s.device);
  const targetPlays = usePlayer((s) => s.playing);
  const onlyHere = usePlayer((s) => !!s.track && !onOthersToo(s.track));
  const canMany = useFeature("together"), open = useMany((s) => s.open);
  if (!connected || !state) return null;
  const on = playingOn(state);
  const many = !target && (on.length > 0 || (open && !!state.active));
  const elsewhere = target ? true : !!state.active && state.active !== me;
  const activeName = target?.name ?? state.devices.find((d) => d.id === state.active)?.name;
  const label = on.length ? `Playing on ${on.length} devices` : elsewhere && activeName ? `Playing on ${activeName}` : "Play on another device";
  const choose = (d: SharedDevice) => {
    if (target) {
      endControl();
      if (d.id === me) return;
    }
    if (d.id === state.active) return;
    if (d.id === me) control(() => {}, sharedPlaying(state)); // the music comes here, as it was (playing or paused)
    else void postShared("transfer", { device: me, target: d.id, version: state.version });
  };
  // An app from before this feature cannot lead or play along.
  const able = (id: string | null) => !!state.devices.find((d) => d.id === id)?.together;
  // Connected devices only (a closed tab lingers on the server for a minute), plus the playing one even when it
  // stops answering, so the list can say so.
  const devices = state.devices.filter((d) => d.online || d.id === state.active || d.id === me).sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : a.name.localeCompare(b.name)));
  return (
    <DropdownMenu onOpenChange={(now) => { if (!now) useMany.setState({ open: false }); }}>
      <Tooltip content={label}>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost-soft" shape="round" aria-label={label}>
            <Speaker aria-hidden className={elsewhere || on.length ? "text-primary" : undefined} />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Play On</DropdownMenuLabel>
        {devices.map((d) => {
          const playing = !target && (d.id === state.active || on.includes(d.id));
          const kind = KIND[d.kind as keyof typeof KIND] ?? "Browser";
          return (
            <DropdownMenuItem
              key={d.id} disabled={many && !able(d.id)} {...(many ? { role: "menuitemcheckbox", "aria-checked": playing } : {})}
              onSelect={(e) => {
                if (!many) return choose(d);
                e.preventDefault(); // the list stays open for the next tick
                if (on.length || !playing) toggleDevice(state, d);
              }}
              media={<span className={`grid size-full place-items-center rounded-ui-sm ${playing ? "bg-primary-soft text-primary" : "bg-secondary text-muted"}`}><DeviceIcon kind={d.kind} className="size-4" /></span>}
              // "This device" on the second line: beside the name it cut the name off.
              description={<span className={playing ? "text-primary" : undefined}>{[d.id === me ? "This device" : "", many && !able(d.id) ? "Needs a newer Ametone" : playing ? (!d.online ? "Not answering" : on.length ? "Playing" : "Playing now") : d.id === me ? "" : kind].filter(Boolean).join(" · ")}</span>}
              trailing={many ? <Box ticked={playing} /> : playing && d.online ? <Bars moving={sharedPlaying(state)} /> : <i aria-hidden className={`block size-2 shrink-0 rounded-full ${d.online ? "bg-success" : "bg-fg/25"}`} />}
            >
              <span className="font-medium">{d.name}</span>
            </DropdownMenuItem>
          );
        })}
        {(state.apart ?? []).map((d) => {
          const on = d.id === target?.id;
          return (
            <DropdownMenuItem
              key={d.id} disabled={onlyHere} onSelect={() => void (on || controlDevice(d))}
              description={<span className={on ? "text-primary" : undefined}>{onlyHere ? "This track is only on this device" : on ? "Controlling" : "Standalone"}</span>}
              media={<span className={`grid size-full place-items-center rounded-ui-sm ${on ? "bg-primary-soft text-primary" : "bg-secondary text-muted"}`}><DeviceIcon kind={d.kind} className="size-4" /></span>}
              trailing={on ? <Bars moving={targetPlays} /> : <i aria-hidden className="block size-2 shrink-0 rounded-full bg-success" />}
            >
              <span className="font-medium">{d.name}</span>
            </DropdownMenuItem>
          );
        })}
        {canMany && !target && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={onlyHere || !able(state.active)} onSelect={(e) => { e.preventDefault(); toggleMany(state); }}
              media={<span className={`grid size-full place-items-center rounded-ui-sm ${many ? "bg-primary-soft text-primary" : "bg-secondary text-muted"}`}><MonitorSmartphone aria-hidden className="size-4" /></span>}
              description={<span className={on.length ? "text-primary" : undefined}>{onlyHere ? "This track is only on this device" : on.length ? `Playing on ${on.length}` : "Choose where it plays"}</span>}
              trailing={on.length ? <Bars moving={sharedPlaying(state)} /> : null}
            >
              <span className="font-medium">Several Devices</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Box({ ticked }: { ticked: boolean }) {
  return (
    <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-ui-sm border ${ticked ? "border-primary bg-primary text-primary-fg" : "border-border"}`}>
      {ticked && <Check className="size-3.5" />}
    </span>
  );
}

/** "Playing now" glyph: three small bars, moving while it plays, like those on the playing track's picture. */
function Bars({ moving }: { moving: boolean }) {
  return (
    <span aria-hidden className="flex h-3 shrink-0 items-end gap-0.5">
      {[6, 12, 8].map((h, i) => <i key={i} className={`block w-[3px] origin-bottom rounded-[1px] bg-primary ${moving ? "animate-eq-bar motion-reduce:animate-none motion-reduce:odd:scale-y-50" : ""}`} style={{ height: moving ? 12 : h, animationDelay: moving ? `${i * -0.35}s` : undefined }} />)}
    </span>
  );
}
