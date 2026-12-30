// A backup file of the phone library (Q1): everything in the app's own document (folders, tag
// edits, playlists, Favorites, plays, pins, stats). The music files are not in it; they stay in their folders.
import { phoneDoc, replaceDoc, saveSoon, type PhoneDoc, type PhoneTrack } from "./db";
import { scanFolder } from "./library";
import { phonePlugin } from "./native";

const KIND = "ametone-phone-library";

/** Save a backup through the system's save dialog. False when the user cancelled. */
export async function exportBackup(): Promise<boolean> {
  const p = phonePlugin();
  if (!p) throw new Error("Backups need the Android app.");
  const d = await phoneDoc();
  const data = JSON.stringify({ kind: KIND, version: 1, saved_at: new Date().toISOString(), doc: d });
  const r = await p.saveFile({ name: `Ametone Backup ${new Date().toISOString().slice(0, 10)}.json`, mime: "application/json", data });
  return !!r.uri;
}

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
function checked(doc: PhoneDoc): PhoneDoc {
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

/** Replace the phone library with a backup, then read its folders again. Folders the app may not read are named; picking
 *  one again keeps its plays and edits. */
export async function importBackup(file: File): Promise<{ tracks: number; unreadable: string[] }> {
  let text: string;
  try {
    text = await file.text();
  } catch {
    throw new Error("Could not read that file.");
  }
  let parsed: { kind?: string; doc?: PhoneDoc };
  try {
    parsed = JSON.parse(text) as typeof parsed;
  } catch {
    throw new Error("That file is not an Ametone backup.");
  }
  if (parsed.kind !== KIND || !parsed.doc || !Array.isArray(parsed.doc.tracks)) throw new Error("That file is not an Ametone backup.");
  const d = await replaceDoc(checked(parsed.doc));
  const unreadable: string[] = [];
  for (const f of d.folders) {
    try {
      await scanFolder(d, f);
    } catch {
      unreadable.push(f.name);
    }
  }
  const here = new Set(d.tracks.map((t) => t.uri)); // what the folder holds is not deleted
  if (d.trash?.some((t) => here.has(t.uri))) { d.trash = d.trash.filter((t) => !here.has(t.uri)); saveSoon(); }
  return { tracks: d.tracks.length, unreadable };
}
