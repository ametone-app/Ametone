import { ApiError } from "@/api/client";
import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getPlaylist, listLibrary, listPlaylists, type LibraryItem, type PlaylistDetail, type PlaylistSummary } from "@/api";
import { syncLibrary } from "@/features/player";
import { queryClient } from "@/app/queryClient";
import { besideServer } from "@/api/library";
import { syncLinks } from "@/api/local/links";

export const libraryKey = ["library"] as const;
export const playlistsKey = ["playlists"] as const;
export const playlistKey = (id: string) => ["playlists", id] as const;

/** A list that was loaded once stays on screen when asking for it again fails (LIB-83). */
const shownStatus = (q: { status: "pending" | "error" | "success"; data?: unknown }) => (q.data === undefined ? q.status : "success");

/** The one `GET /library` payload; unresolved stubs stay out of the resolved list. */
export function useLibrary() {
  // Each load asks only for what changed since the list held here, so loading on every mount is cheap.
  const query = useQuery({
    queryKey: libraryKey,
    queryFn: () => listLibrary(queryClient.getQueryData<Awaited<ReturnType<typeof listLibrary>>>(libraryKey)),
    refetchOnMount: "always",
  });
  const all = query.data?.items;
  // Keep the player's copies (favorite, stats, updated_at) and queue in step after every fetch.
  useEffect(() => {
    if (all) syncLibrary(all);
    if (all && besideServer()) noteCopies(all);
  }, [all]);
  const split = useMemo(() => {
    const items: LibraryItem[] = [];
    const unresolved: LibraryItem[] = [];
    for (const it of all ?? []) (it.unresolved ? unresolved : items).push(it);
    return { items, unresolved };
  }, [all]);
  return { ...split, status: shownStatus(query), error: query.error, refetch: query.refetch };
}

let copies: ReturnType<typeof setTimeout> | undefined;
/** Which of the server's songs the Music Folder holds, noted a moment after each list (PHN-52). */
function noteCopies(all: LibraryItem[]) {
  clearTimeout(copies);
  copies = setTimeout(() => void syncLinks(all).then((changed) => { if (changed) void queryClient.invalidateQueries({ queryKey: ["phone-folders"] }); }, (e: unknown) => console.warn("Comparing the Music Folder with the server failed", e)), 800);
}

const NONE: PlaylistSummary[] = [];
export function usePlaylists() {
  const query = useQuery({ queryKey: playlistsKey, queryFn: listPlaylists, refetchOnMount: "always" });
  const playlists = query.data?.items ?? NONE;
  // The ones tracks can be added to. One list for as long as nothing changes: rows compare it (TrackRow's memo).
  const manual = useMemo(() => playlists.filter((p) => p.kind !== "dynamic"), [playlists]);
  return { playlists, manual, status: shownStatus(query) };
}

export function usePlaylistDetail(id: string | null) {
  return useQuery<PlaylistDetail>({
    queryKey: playlistKey(id ?? ""),
    queryFn: () => getPlaylist(id ?? ""),
    enabled: id !== null,
    gcTime: Infinity, // seen once, a playlist opens at once for as long as the page is open
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 3, // gone is gone: no retries
  });
}

/** "gone": the server has no such playlist; "error": it could not be asked, and nothing is held here. */
export const playlistStatusOf = (q: ReturnType<typeof usePlaylistDetail>) => (q.error instanceof ApiError && q.error.status === 404 ? "gone" as const : shownStatus(q));

/** What the playlists list already says of one playlist: its name, picture, count and rules. */
export function usePlaylistSummary(id: string | null) {
  return useQuery({ queryKey: playlistsKey, queryFn: listPlaylists, enabled: false, select: (d) => d.items.find((p) => p.id === id) }).data;
}

/** Fetches the playlists whose tracks are not held here yet, or changed since, one after another (LIB-81). */
export function useWarmPlaylists(playlists: PlaylistSummary[]) {
  useEffect(() => {
    let stop = false;
    const old = playlists.filter((p) => queryClient.getQueryData<PlaylistDetail>(playlistKey(p.id))?.updated_at !== p.updated_at);
    void (async () => {
      for (const p of old) {
        if (stop) return;
        await queryClient.prefetchQuery({ queryKey: playlistKey(p.id), queryFn: () => getPlaylist(p.id), gcTime: Infinity });
      }
    })();
    return () => { stop = true; };
  }, [playlists]);
}
