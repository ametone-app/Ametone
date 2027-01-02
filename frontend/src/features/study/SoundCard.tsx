import { useState } from "react";
import { Bell, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger, Switch } from "my-you-eye";
import { IslandLight } from "@/app/IslandLight";
import { noKeyboard } from "@/app/noKeyboard";
import { useOpensFrom } from "@/app/towardsMiddle";
import { usePlaylists } from "@/features/library/data";
import { PlayPauseIcon } from "@/features/player/PlayIcon";
import { Box } from "@/features/stats/parts";
import { usePlayer } from "@/stores/playerStore";
import { KINDS } from "./kinds";
import { ListRow } from "./ListRow";
import { MixList } from "./MixList";
import { pressKind, pressPlaylist, toggleHeard, useNow } from "./now";
import { setStudyPrefs, useStudyPrefs, type SoundKind } from "./prefs";
import { RadioList } from "./RadioList";
import { allStations } from "./stations";

function Playlists({ heard }: { heard: boolean }) {
  const { playlists, status } = usePlaylists();
  const label = usePlayer((s) => s.contextLabel);
  return (
    <ul aria-label="Playlists" className="m-0 h-64 list-none overflow-y-auto p-0">
      {!playlists.length && <li className="px-2.5 py-2 text-sm text-muted">{status === "pending" ? "Loading" : status === "error" ? "Your playlists can't be reached" : "No playlists yet"}</li>}
      {playlists.map((p) => <ListRow key={p.id} name={p.name} on={heard && label === p.name} onPick={() => pressPlaylist({ id: p.id, name: p.name })} />)}
    </ul>
  );
}

/** What sounds in Study, and the bell. A tile is marked and glows while its sound is heard; None while silence is chosen. */
export function SoundCard() {
  const { from, press } = useOpensFrom();
  const { bell } = useStudyPrefs();
  const { heard, kind, name, none } = useNow();
  const [open, setOpen] = useState<SoundKind | null>(null); // the list it shows
  const change = (o: boolean) => {
    setOpen(o ? kind : null);
    if (o) return;
    // The station heard as the list closes joins your stations.
    const { station, stations, sound } = useStudyPrefs.getState();
    if (sound === "radio" && !allStations(stations).some((s) => s.id === station.id || s.url === station.url)) setStudyPrefs({ stations: [...stations, station] });
  };
  const list = (went: boolean) => { if (!went) setOpen("playlist"); }; // no playlist yet: pick one
  return (
    <Box title="Sound">
      <div role="group" aria-label="Sound" className="grid grid-cols-4 gap-2">
        {KINDS.map(({ id, name: label, icon: Icon }) => {
          const on = id === "none" ? none : heard === id;
          return (
            <button key={id} type="button" aria-pressed={on} data-on={on ? "" : undefined} onClick={() => list(pressKind(id))} className="study-tile relative flex min-w-0 flex-col items-center gap-1.5 py-2.5 text-xs">
              {on && id !== "none" && <IslandLight moves slow={id !== "playlist"} />}
              <Icon aria-hidden className="size-4" />
              <span className="max-w-full truncate">{label}</span>
            </button>
          );
        })}
      </div>
      <Popover open={!!open} onOpenChange={change}>
        <div className="mt-2 flex items-center border-b border-border">
          <button type="button" disabled={none} aria-label={heard ? "Pause Sound" : "Play Sound"} onClick={() => list(toggleHeard())} className="relative z-[1] -ml-3.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-ui focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50 [&_svg]:size-4">
            <PlayPauseIcon playing={!!heard} />
          </button>
          <PopoverTrigger asChild {...press}>
            <button type="button" disabled={none} aria-label={`Change ${none ? "sound" : name}`} className="-ml-1.5 flex min-h-11 min-w-0 flex-1 cursor-pointer rounded-ui pl-1.5 items-center gap-3 text-left text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50">
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <ChevronDown aria-hidden className="size-4 shrink-0" />
            </button>
          </PopoverTrigger>
        </div>
        <PopoverContent side="top" {...from} onOpenAutoFocus={noKeyboard} className="max-h-(--radix-popover-content-available-height) w-88 max-w-[calc(100vw-2rem)] overflow-y-auto">
          {(open ?? kind) === "radio" ? <RadioList /> : (open ?? kind) === "playlist" ? <Playlists heard={heard === "playlist"} /> : <MixList />}
        </PopoverContent>
      </Popover>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
        <Bell aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0 flex-1">Bell After Each Round</span>
        <Switch size="sm" aria-label="Bell After Each Round" checked={bell} onCheckedChange={(on) => setStudyPrefs({ bell: on })} />
      </label>
    </Box>
  );
}
