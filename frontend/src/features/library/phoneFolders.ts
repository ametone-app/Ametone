import { useQuery } from "@tanstack/react-query";
import { APP_BUILD } from "@/app/appBuild";
import { phoneDoc } from "@/api/local/db";
import { asItem, folderKey } from "@/api/local/library";
import { twinOf } from "@/api/local/links";
import type { LibraryItem } from "@/api";

export interface FolderEntry { key: string; uri: string; name: string; count: number }

const list = {
  queryKey: ["phone-folders", "list"],
  queryFn: async (): Promise<FolderEntry[]> => {
    const d = await phoneDoc();
    return d.folders.filter((f) => !f.moving).map((f) => ({ key: folderKey(f.uri), uri: f.uri, name: f.name, count: d.tracks.filter((t) => t.folder === f.uri).length }));
  },
};

/** The phone's folders, in the app, on a server or not; empty outside it. */
export function usePhoneFolders(): FolderEntry[] {
  const { data } = useQuery({ ...list, enabled: APP_BUILD });
  return APP_BUILD ? (data ?? []) : [];
}

/** The phone's one Music Folder; null without one, undefined until it is known. */
export function useMusicFolder(enabled: boolean): FolderEntry | null | undefined {
  const { data } = useQuery({ ...list, enabled: enabled && APP_BUILD });
  return data && (data[data.length - 1] ?? null);
}

/** A Music Folder song the server has: its heart and plays are the account's (PHN-53). */
export function asThere(t: LibraryItem): LibraryItem {
  const s = twinOf(t);
  return s ? { ...t, favorite: s.favorite, play_count: s.play_count, last_played: s.last_played, listened: s.listened, skips: s.skips, recent_plays: s.recent_plays } : t;
}

/** The phone's tracks as library rows beside a server's library: negative ids, so they never mix
 *  with the server's; calls about them are answered from the phone (api/local phoneSide). */
export function usePhoneItems(enabled: boolean): LibraryItem[] {
  const { data } = useQuery({
    queryKey: ["phone-folders", "items"],
    enabled,
    queryFn: async () => (await phoneDoc()).tracks.map((t) => ({ ...asItem(t), id: -t.id, unresolved: false })),
  });
  return enabled ? (data ?? []) : [];
}
