// What a backup of the phone library may bring in: the file is only text.
import type { PhoneDoc, PhoneTrack } from "./db";

export const KIND = "ametone-phone-library";

function ownFolder(uri: unknown): boolean {
  if (typeof uri !== "string") return false;
  if (uri.startsWith("content://")) return true;
  return uri.startsWith("file://") && /\/files\/library\/[^/]+(\/|$)/.test(uri) && !climbs(uri);
}

const plain = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
const climbs = (s: string) => /(^|[/:])\.\.(\/|$)/.test(plain(s));

/** `uri` lies in the folder `folder`. */
const inside = (folder: string, uri: unknown): uri is string =>
  typeof uri === "string" && !climbs(uri) && plain(uri).startsWith(`${plain(folder).replace(/\/+$/, "")}/`);

/** The songs and the Trash of a backup file that lie in its own Music Folder. The file is only text: it must not point the
 *  app at other files, nor list a song as deleted (SEC-39). */
export function checked(doc: PhoneDoc): PhoneDoc {
  const folders = (Array.isArray(doc.folders) ? doc.folders : []).filter((f) => ownFolder(f?.uri));
  const known = new Set(folders.map((f) => f.uri));
  const own = (t?: PhoneTrack) => !!t && known.has(t.folder) && inside(t.folder, t.uri) && typeof t.track_id === "string" && typeof t.rel === "string" && !climbs(t.rel);
  const tracks = doc.tracks.filter(own);
  const songs = new Set(tracks.map((t) => t.uri)), ids = new Set(tracks.map((t) => t.track_id));
  const trash = (Array.isArray(doc.trash) ? doc.trash : []).filter((t) => own(t?.track) && inside(t.track.folder, t.uri) && !songs.has(t.uri) && !ids.has(t.track.track_id) && Number.isFinite(t.at))
    .map((t) => ({ ...t, places: t.places ?? {}, links: t.links ?? {} }));
  const nextId = Math.max(0, Number(doc.nextId) - 1 || 0, ...[...tracks, ...trash.map((t) => t.track)].map((t) => t.id || 0)) + 1;
  const left = (Array.isArray(doc.left) ? doc.left : []).filter((l) => typeof l?.track?.track_id === "string" && typeof l.track.uri === "string" && Array.isArray(l.track.tags?.artists) && !ids.has(l.track.track_id))
    .map((l) => ({ track: l.track, places: l.places ?? {}, links: l.links ?? {} }));
  return { ...doc, folders: folders.map((f) => ({ ...f, moving: undefined, copying: undefined })), tracks, trash, left, orders: doc.orders && typeof doc.orders === "object" ? doc.orders : undefined, nextId, retired: Array.isArray(doc.retired) ? doc.retired.filter((x) => typeof x === "string") : [] };
}
