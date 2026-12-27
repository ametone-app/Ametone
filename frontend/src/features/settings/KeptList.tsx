import { useState } from "react";
import { Disc3, Heart, ListMusic, Music, Plus, Tag, User, X } from "lucide-react";
import { Button, Tooltip } from "my-you-eye";
import { keptKey } from "@/features/offline/plan";
import { useOfflinePrefs, type KeptItem } from "@/features/offline/prefs";
import { toggleKeep, useKeptProgress, useWaitsFor } from "@/features/offline/keep";
import type { Why } from "@/features/offline/store";
import { GroupHeading } from "@/app/GroupHeading";
import { fmtBytes } from "./format";
import { KeptPicker } from "./KeptPicker";

const ICON: Record<KeptItem["kind"], typeof Music> = { track: Music, playlist: ListMusic, album: Disc3, artist: User, favorites: Heart, group: Tag };

const FOR: Record<Why, string> = { wifi: "Wi-Fi", server: "the server", space: "space" };

/** Everything kept on this device: progress and unmark. Quality is one setting for all (Offline Quality). */
export function KeptList() {
  const kept = useOfflinePrefs((s) => s.kept);
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex min-w-0 flex-col py-2">
      {/* The + ends over the rows' ×. */}
      <GroupHeading
        title="Kept Offline" level={3} className="pe-2" info="Press +, or choose Keep offline in the menu of a song, playlist, album or artist."
        action={
          <Tooltip content="Keep More Offline">
            <Button variant="ghost" size="icon-sm" aria-label="Keep More Offline" onClick={() => setPicking(true)}><Plus aria-hidden /></Button>
          </Tooltip>
        }
      />
      {!kept.length && <p className="m-0 py-2 text-xs text-muted">Nothing kept yet.</p>}
      {kept.map((k) => <KeptRow key={keptKey(k)} item={k} />)}
      <KeptPicker open={picking} onOpenChange={setPicking} />
    </div>
  );
}

function KeptRow({ item: k }: { item: KeptItem }) {
  const Icon = ICON[k.kind];
  const st = useKeptProgress(k.kind, k.key);
  const why = useWaitsFor(k.kind, k.key);
  const line = st ? `${st.stored} of ${st.total} · ${fmtBytes(st.bytes)}` : "Waiting for the next check";
  return (
    <div className="grid min-w-0 grid-cols-[2.25rem_minmax(0,1fr)_2rem] items-center gap-2.5 py-1.5">
      <span className="grid size-9 place-items-center rounded-ui-sm bg-secondary text-muted"><Icon aria-hidden className="size-4" /></span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">{k.name}</span>
        <span className="truncate text-xs text-muted">
          {line}
          {st?.waiting ? <span className="text-warning"> · {st.waiting} waiting{why ? ` for ${FOR[why]}` : ""}</span> : null}
        </span>
      </span>
      <Tooltip content="Stop keeping offline">
        <Button variant="ghost" size="icon-sm" aria-label={`Stop keeping ${k.name} offline`} onClick={() => void toggleKeep(k)}>
          <X aria-hidden />
        </Button>
      </Tooltip>
    </div>
  );
}
