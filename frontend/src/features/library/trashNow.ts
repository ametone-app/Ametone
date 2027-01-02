// Moving tracks to the Trash answers at once (VIS-25): the rows leave the list and the player's list
// before the server is asked; the server moves the files behind them. A refusal puts its row back where it was.
import { deleteForever, deleteTrack, restoreTrack, type LibraryItem, type PlaylistSummary, type TrashItem, type TrashList } from "@/api";
import { queryClient } from "@/app/queryClient";
import { toastError, toastInfo, toastUndo } from "@/app/toast";
import { endEditOf } from "@/features/download/edit/deletedTrack";
import { usePlayer } from "@/features/player";
import { trackKey } from "@/util/trackKey";
import { libraryKey, playlistsKey } from "./data";

type Lib = { items: LibraryItem[] };

/** Take the tracks out of the cached list and the player's list now; returns how to put one back into the library, and
 *  all of them into the player's list. */
function takeOut(ids: Set<number>) {
  const before = queryClient.getQueryData<Lib>(libraryKey)?.items ?? [];
  const at = new Map(before.map((t, i) => [t.id, i] as const));
  queryClient.setQueryData<Lib>(libraryKey, (d) => d && { ...d, items: d.items.filter((t) => !ids.has(t.id)) });
  const { list, patch } = usePlayer.getState(), left = list.filter((t) => !ids.has(t.id));
  patch({ list: left });
  // Only while it is still the same list: another one started since has nothing to get back.
  const playerBack = () => { if (left.length < list.length && usePlayer.getState().list === left) patch({ list }); };
  const putBack = (t: LibraryItem) =>
    queryClient.setQueryData<Lib>(libraryKey, (d) => {
      if (!d || d.items.some((x) => x.id === t.id)) return d;
      const items = [...d.items];
      items.splice(Math.min(at.get(t.id) ?? items.length, items.length), 0, t);
      return { ...d, items };
    });
  return { putBack, playerBack, at };
}

/** Move the counts of the playlists the server took the track out of (-1) or put it back into (+1). */
function moveCounts(pids: string[] | undefined, by: number) {
  if (!pids?.length) return;
  const these = new Set(pids);
  queryClient.setQueryData<{ items: PlaylistSummary[] }>(playlistsKey, (d) =>
    d && { ...d, items: d.items.map((p) => (these.has(p.id) ? { ...p, count: Math.max(0, p.count + by) } : p)) });
}
const lowerCounts = (pids: string[] | undefined) => moveCounts(pids, -1);

/** Take entries out of the cached Trash list now; returns how to put one back where it was. */
function outOfTrash(ids: Set<string>) {
  const before = queryClient.getQueryData<TrashList>(["trash"])?.items ?? [];
  const at = new Map(before.map((t, i) => [t.track_id, i] as const));
  queryClient.setQueryData<TrashList>(["trash"], (d) => d && { ...d, items: d.items.filter((t) => !ids.has(t.track_id)) });
  return (t: TrashItem) =>
    queryClient.setQueryData<TrashList>(["trash"], (d) => {
      if (!d || d.items.some((x) => x.track_id === t.track_id)) return d;
      const items = [...d.items];
      items.splice(Math.min(at.get(t.track_id) ?? items.length, items.length), 0, t);
      return { ...d, items };
    });
}

/** Restore these Trash entries: they leave the Trash at once and rejoin the library from the server's answer.
 *  Resolves with the ones the server refused. */
export async function restoreNow(entries: TrashItem[]): Promise<TrashItem[]> {
  const putBack = outOfTrash(new Set(entries.map((t) => t.track_id)));
  const refused: TrashItem[] = [];
  let unknown = false;
  for (const t of entries) {
    try {
      const r = await restoreTrack(t.track_id);
      if (r?.item) {
        const row = r.item;
        queryClient.setQueryData<Lib>(libraryKey, (d) => d && (d.items.some((x) => x.id === row.id) ? d : { ...d, items: [row, ...d.items] }));
        moveCounts(r.playlists, 1);
      } else unknown = true;
    } catch (e) {
      console.warn("Restore failed", e);
      putBack(t);
      refused.push(t);
    }
  }
  // full-refetch: an older server, or the phone's own Trash, answers without the track's row.
  if (unknown) await Promise.all([queryClient.invalidateQueries({ queryKey: libraryKey }), queryClient.invalidateQueries({ queryKey: playlistsKey })]);
  void queryClient.invalidateQueries({ queryKey: ["phone-folders"] });
  return refused;
}

/** Delete these Trash entries for good: gone from the Trash at once; the library list is not touched. */
export async function forgetNow(entries: TrashItem[]): Promise<TrashItem[]> {
  const putBack = outOfTrash(new Set(entries.map((t) => t.track_id)));
  const refused: TrashItem[] = [];
  for (const t of entries) {
    try {
      await deleteForever(t.track_id);
    } catch (e) {
      console.warn("Delete for good failed", e);
      putBack(t);
      refused.push(t);
    }
  }
  return refused;
}

export interface Trashed {
  /** The ones the server refused, which are back in the list. */
  refused: LibraryItem[];
  /** Puts all of it back; null when nothing of it is in the Trash (tracks without a file). */
  undo: (() => Promise<void>) | null;
}

/** Move these tracks to the Trash: gone from the screen at once, then one server call each. */
export async function trashNow(items: LibraryItem[]): Promise<Trashed> {
  const { putBack, playerBack, at } = takeOut(new Set(items.map((t) => t.id)));
  const refused: LibraryItem[] = [], kept: { t: LibraryItem; playlists?: string[] }[] = [];
  for (const t of items) {
    try {
      const r = await deleteTrack(t.id);
      lowerCounts(r.trashed?.playlists);
      if (r.trashed) kept.push({ t, playlists: r.trashed.playlists });
      endEditOf(t.id);
    } catch (e) {
      console.warn("Move to the Trash failed", e);
      putBack(t);
      refused.push(t);
    }
  }
  trashChanged();
  const undo = async () => {
    // The rows and counts are back at once, where they were; the server follows.
    for (const { t } of [...kept].sort((a, b) => (at.get(a.t.id) ?? 0) - (at.get(b.t.id) ?? 0))) putBack(t);
    for (const { playlists } of kept) moveCounts(playlists, 1);
    playerBack();
    let failed = 0, unknown = false;
    // The last one first: each goes back to the place in its playlists it had when it left.
    for (const { t, playlists } of [...kept].reverse()) {
      try {
        const row = (await restoreTrack(trackKey(t)))?.item;
        if (row) queryClient.setQueryData<Lib>(libraryKey, (d) => d && { ...d, items: d.items.map((x) => (x.id === t.id ? row : x)) });
        else unknown = true;
      } catch (e) {
        console.warn("Undo failed", e);
        takeOut(new Set([t.id]));
        lowerCounts(playlists);
        failed++;
      }
    }
    trashChanged();
    // full-refetch: an older server, or the phone's own Trash, answers without the track's row.
    if (unknown) await Promise.all([queryClient.invalidateQueries({ queryKey: libraryKey }), queryClient.invalidateQueries({ queryKey: playlistsKey })]);
    if (failed === 1) toastError("Could not restore the track", "It is still in the Trash.");
    else if (failed) toastError(`${failed} tracks not restored`, "They are still in the Trash.");
  };
  return { refused, undo: kept.length ? undo : null };
}

/** Says that it is done, with Undo when it can be undone. */
export function offerUndo(title: string, { undo }: Trashed) {
  if (undo) toastUndo(title, () => void undo()); // toast-passthrough: the callers' own sentences
  else toastInfo(title); // toast-passthrough: the callers' own sentences
}

function trashChanged() {
  // The Trash is its own short list: fetching it again is not the whole library.
  void queryClient.invalidateQueries({ queryKey: ["trash"] });
  // The phone's tracks beside a server live in their own small list.
  void queryClient.invalidateQueries({ queryKey: ["phone-folders"] });
}
