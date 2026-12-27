// What this page knows for its offline copies: the last answers of the server and the files here. Marks, counts and
// grey rows are made from it at once, without asking anyone.
import type { LibraryItem, PlaylistDetail } from "@/api";
import { linkedFile } from "@/api/local/links";
import { APP_BUILD } from "@/app/appBuild";
import { queryClient } from "@/app/queryClient";
import { aheadIds } from "./ahead";
import { knownPlaylist } from "./gone";
import { filesPerTrack, networkAllows, trackPart } from "./here";
import { makePlan, type Plan } from "./plan";
import { useOfflinePrefs, type OfflinePrefs } from "./prefs";
import { publish } from "./publish";
import type { StoredFile, Why } from "./store";
import { trackKey } from "@/util/trackKey";

export const facts = {
  items: [] as LibraryItem[],
  playlists: {} as Record<string, PlaylistDetail>,
  served: null as { sizes: Record<string, number>; compact?: Record<string, number> } | null,
  /** The server's order for automatic copies; before it is known, the tracks already here. */
  autoOrder: null as number[] | null,
  stored: null as unknown as StoredFile[],
  compact: true,
  /** The server answered the last time it was asked. */
  server: true,
  /** Files whose last download try failed, and what they wait for. */
  failed: new Map<string, Why>(),
  /** The phone has almost no free space left (room.ts). */
  lowSpace: false,
};

export let plan: Plan | null = null;

/** The plan for these choices, from what is known now. */
function planFor(chosen: OfflinePrefs) {
  const items = queryClient.getQueryData<{ items: LibraryItem[] }>(["library"])?.items ?? facts.items;
  const stored = facts.stored ?? [];
  // Without Compact copies on the server, everything is kept in the original quality.
  const prefs = facts.compact ? chosen : { ...chosen, offlineQuality: "original" as const };
  const here = filesPerTrack(items, stored);
  // A file here says its own size.
  const sizes: Record<string, number | undefined> = { ...facts.served?.sizes }, compactSizes: Record<string, number | undefined> = { ...facts.served?.compact };
  for (const [id, f] of here) {
    if (f.original !== undefined) sizes[id] = f.original;
    if (f.compact !== undefined) compactSizes[id] = f.compact;
  }
  const playlists = { ...facts.playlists };
  for (const k of prefs.kept) if (k.kind === "playlist") playlists[k.key] = knownPlaylist(k.key) ?? playlists[k.key]!;
  const made = makePlan({
    items, playlists, sizes, compactSizes, prefs, autoOrder: facts.autoOrder ?? [...here.keys()],
    onPhone: APP_BUILD ? (it) => !!linkedFile(trackKey(it)) : undefined,
    ahead: aheadIds(), aheadQuality: facts.compact && chosen.streamingQuality === "compact" ? "compact" : "original",
  });
  return { made, items, stored, here };
}

/** Bytes a smaller budget takes off this device. */
export function removedBy(budgetGb: number): number {
  const { made, stored } = planFor({ ...useOfflinePrefs.getState(), budgetGb });
  const stays = new Set(made.entries.map((e) => trackPart(e.base)));
  return stored.reduce((n, f) => n + (f.complete && !stays.has(trackPart(f.base)) ? f.have : 0), 0);
}

/** Plan again from what is known and show it. */
export function replan(): Plan {
  clearTimeout(timer);
  timer = undefined;
  const prefs = useOfflinePrefs.getState();
  const { made, items, stored, here } = planFor(prefs);
  plan = made;
  if (facts.stored && items.length) {
    const why = !networkAllows() ? "wifi" : !facts.server ? "server" : facts.lowSpace ? "space" : null;
    publish({ plan, items, here, stored, why, failed: facts.failed, auto: prefs.autoCopies });
  }
  return plan;
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** `replan` in a moment, once for several changes together. */
export const soon = () => void (timer ??= setTimeout(replan, 30));
