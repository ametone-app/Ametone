// The phone library's data, kept in this app's IndexedDB: one document, loaded once and
// written back shortly after each change.
import { copyLater, fromAndroidBackup } from "./androidBackup";
import type { PlaylistDetail } from "../playlists";
import type { PhoneTrashed } from "./trash";
import type { Copy } from "./links";
import type { Left } from "./places";
import type { Pin } from "../pins";
import { readDoc, writeDoc } from "./docStore";

export interface PhoneTrack {
  id: number;
  track_id: string;
  uri: string;
  folder: string;
  rel: string;
  name: string;
  size: number;
  /** The file's last-modified time when it was read: a rescan skips a file with the same size and time. */
  modified?: number;
  cover: string | null;
  duration: number;
  created_at: string;
  updated_at: string;
  /** Read from the file; `edit` holds the user's changes on top (the file itself is not written). */
  tags: { title: string; subtitle?: string; artists: string[]; album: string; albums: string[]; genres: string[]; year: string | null; custom: Record<string, string> };
  edit?: Partial<PhoneTrack["tags"]>;
  /** A cover chosen in the editor (data URL), shown instead of the file's. */
  cover_edit?: string | null;
  /** Older installs only: the file had no title or artist tag and waits in Unresolved until its details are saved. New files are never marked. */
  untagged?: boolean;
  /** Its file was not in the folder at the last scan (moved or deleted outside the app): it keeps its place (LIB-59). */
  missing?: boolean;
  /** Its details were saved here once: it stays out of Unresolved, as on the server. */
  resolved?: boolean;
  /** Review Later was chosen (a new Music Folder, a file skipped in a review): it waits in Unresolved, tagged or not. */
  held?: boolean;
  /** Moved to Unresolved from the library: there until it is resolved or its details are saved. */
  aside?: boolean;
  favorite: boolean;
  play_count: number;
  last_played: string | null;
}

export interface PhoneFolder {
  uri: string;
  name: string;
  /** Copied into the app (the original may be gone); the original's address. */
  copiedFrom?: string;
  scanned?: string;
  /** Chosen and read for the first time: the Library asks once about its new songs (Add, Review or Review Later). `true`
   *  is an older version's: all of them. */
  ask?: boolean | string[];
  /** The old Music Folder while its songs move into the new one (changeFolder.ts). */
  moving?: boolean;
  /** The songs being copied out of it now: after a stop, a finished copy's original goes. */
  copying?: string[];
}

export interface PhoneStats {
  days: Record<string, { s: number; p: number; t: Record<string, [number, number]>; a?: number }>;
  hours: number[][];
  tracks: Record<string, { s: number; p: number; f: number; k: number; last: string | null }>;
}

export interface PhoneDoc {
  nextId: number;
  folders: PhoneFolder[];
  tracks: PhoneTrack[];
  playlists: PlaylistDetail[];
  pins: Pin[];
  fx: unknown;
  stats: PhoneStats;
  seen: string[];
  /** Server (its id) -> server track id -> the phone song that is it (links.ts). */
  copies?: Record<string, Record<string, Copy>>;
  /** The same as an older version noted it, without the server: checked with the next list (links.ts). */
  links?: Record<string, { phone: string; size: number; updated_at: string }>;
  /** Deleted tracks, their files in the Music Folder's .trash for 30 days (trash.ts). */
  trash?: PhoneTrashed[];
  /** Songs left in an old Music Folder (places.ts): their plays, Favorite and playlist places wait here. */
  left?: Left[];
  /** Playlist id -> the order it had with them. */
  orders?: Record<string, string[]>;
  /** Ids of songs deleted for good: no other file gets one (PHN-50). */
  retired?: string[];
}

const empty = (): PhoneDoc => ({
  nextId: 1, folders: [], tracks: [], playlists: [], pins: [], fx: null, seen: [],
  stats: { days: {}, hours: Array.from({ length: 7 }, () => Array<number>(24).fill(0)), tracks: {} },
});

let doc: PhoneDoc | null = null;
let loading: Promise<PhoneDoc> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export function phoneDoc(): Promise<PhoneDoc> {
  if (doc) return Promise.resolve(doc);
  loading ??= readDoc<PhoneDoc>().then(async (d) => {
    const back = d ? undefined : await fromAndroidBackup();
    if (doc) return doc;
    doc = { ...empty(), ...(d ?? back ?? {}) };
    copyLater();
    if (back) saveSoon();
    return doc;
  }, (e: unknown) => {
    loading = null; // asked for again: read again
    throw e;
  });
  return loading;
}

/** Put a whole document in place (a backup being restored) and write it at once. */
export async function replaceDoc(next: PhoneDoc) {
  const beside = await phoneDoc().then(() => false, () => true);
  clearTimeout(timer);
  doc = { ...empty(), ...next };
  copyLater();
  await writeDoc(doc, beside);
  return doc;
}

/** The document as loaded (null before the first phoneDoc()). For synchronous readers such as media addresses. */
export const loadedDoc = () => doc;

/** Write the document now: what comes next must not happen before it is kept. */
export async function saveNow() {
  clearTimeout(timer);
  copyLater();
  if (doc) await writeDoc(doc);
}

/** Write the document back soon (changes come in bursts: a scan, a drag). */
export function saveSoon() {
  clearTimeout(timer);
  copyLater();
  timer = setTimeout(() => {
    if (doc) void writeDoc(doc).catch((e: unknown) => console.warn("The phone's library could not be stored", e));
  }, 300);
}
