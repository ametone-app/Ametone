// A playlist's tracks, by its id.
import { getPlaylist, listLibrary, type LibraryItem } from "@/api";
import { queryClient } from "@/app/queryClient";
import { libraryKey } from "@/features/library/data";
import { dynamicTracks } from "@/features/library/filter";

export async function playlistTracks(id: string): Promise<LibraryItem[]> {
  const [list, lib] = await Promise.all([getPlaylist(id), queryClient.ensureQueryData({ queryKey: libraryKey, queryFn: () => listLibrary() })]);
  const items = lib.items.filter((t) => !t.unresolved);
  if (list.kind === "dynamic") return dynamicTracks(items, list.filters, list.sort);
  const by = new Map(items.map((t) => [t.track_id, t]));
  return list.track_ids.flatMap((k) => by.get(k) ?? []);
}
