// The Trash. Beside a server, the Android app's also holds Music Folder files: one list, each item going back to where it
// lives. A phone track's id starts with "ph".
import { APP_BUILD } from "@/app/appBuild";
import { apiDelete, apiGet, apiPost } from "./client";
import type { LibraryItem } from "./library";
import { phoneFetch } from "./local";
import { isPhoneLibrary } from "./server";

export interface TrashItem {
  track_id: string;
  title: string;
  artists: string[];
  album: string;
  duration: number;
  /** Unix seconds when it was deleted. */
  at: number;
  days_left: number;
  /** Bytes of its file (0 or missing from a server before 2026.12.3). */
  size?: number;
  /** "phone": a Music Folder file in the phone's Trash (api/local/trash.ts); else the server's. */
  where?: "phone" | "server";
}
export type TrashList = { items: TrashItem[]; days: number };

/** The Android app beside a server: two libraries, two Trashes. */
export const besideServer = () => APP_BUILD && !isPhoneLibrary();
const phoneCall = async <T>(method: string, path: string): Promise<T> => {
  const r = await phoneFetch(method, path, undefined);
  const v = (await r.json()) as T & { detail?: string };
  if (!r.ok) throw new Error(v.detail || `Failed (${r.status})`);
  return v;
};

const onPhone = (trackId: string) => besideServer() && trackId.startsWith("ph");
/** `server` false: a listener's, who has no part in the server's Trash, only in their own phone's. */
export async function listTrash(server = true): Promise<TrashList> {
  if (!server && besideServer()) return phoneCall<TrashList>("GET", "/library/trash").then((d) => ({ ...d, items: d.items.map((i) => ({ ...i, where: "phone" as const })) }));
  const main = await apiGet<TrashList>("/library/trash");
  if (!besideServer()) return main;
  const phone = await phoneCall<TrashList>("GET", "/library/trash").catch(() => ({ items: [], days: main.days }));
  if (!phone.items.length) return main;
  return { days: main.days, items: [...main.items.map((i) => ({ ...i, where: "server" as const })), ...phone.items].sort((a, b) => b.at - a.at) };
}
/** `item`: the track's row as /library lists it, `playlists`: the ones it went back into (servers from 2026.12.5). */
export type Restored = { restored?: boolean; item?: LibraryItem | null; playlists?: string[] };
export const restoreTrack = (trackId: string) => onPhone(trackId)
  ? phoneCall<Restored>("POST", `/library/trash/${encodeURIComponent(trackId)}/restore`)
  : apiPost<Restored>(`/library/trash/${encodeURIComponent(trackId)}/restore`);
export const deleteForever = (trackId: string) => onPhone(trackId)
  ? phoneCall<unknown>("DELETE", `/library/trash/${encodeURIComponent(trackId)}`)
  : apiDelete<unknown>(`/library/trash/${encodeURIComponent(trackId)}`);
/** `server` false: only the phone's own. */
export async function emptyTrash(server = true) {
  const r = server ? await apiPost<{ deleted: number }>("/library/trash/empty") : { deleted: 0 };
  if (besideServer()) r.deleted += (await phoneCall<{ deleted: number }>("POST", "/library/trash/empty").catch(() => ({ deleted: 0 }))).deleted;
  return r;
}
