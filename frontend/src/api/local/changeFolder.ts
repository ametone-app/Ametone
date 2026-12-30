// The phone's one Music Folder is chosen or changed (PHN-51): the new folder is read first, songs known from the old one are
// found in it, and what is missing is moved or left behind. Nothing changes before the answer.
import { toastError } from "@/app/toast";
import { phoneDoc, saveNow, saveSoon, type PhoneDoc, type PhoneFolder, type PhoneTrack } from "./db";
import { readFolder, takeFiles, trackFrom } from "./library";
import { matchMoved } from "./moved";
import { phonePlugin } from "./native";
import { leaveBehind } from "./places";

export interface MoveQuestion { count: number; from: string }
/** What the page adds: the question, and how far a move is. */
export interface MoveUi {
  ask: (q: MoveQuestion) => Promise<"move" | "leave" | null>;
  moving: (total: number, work: (step: (done: number) => void) => Promise<void>) => Promise<void>;
}
let ui: MoveUi | null = null;
export const setMoveUi = (u: MoveUi) => { ui = u; };

const byNewest = (d: PhoneDoc) => d.folders[d.folders.length - 1];

/** Give Android's permission for a folder back once nothing of the app is in it: no songs and no Trash. */
export function letGo(d: PhoneDoc, uri: string) {
  if (d.folders.some((f) => f.uri === uri) || d.trash?.some((t) => t.track.folder === uri) || !uri.startsWith("content:")) return;
  void phonePlugin()?.forget({ uri }).catch(() => {});
}

const dirOf = (rel: string) => rel.split("/").slice(0, -1).join("/");
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Copy a song's file into `folder`, in the subfolder it had, and return the song as it is there. An edit made meanwhile
 *  is in the old file: that one is copied again. */
export async function intoFolder(d: PhoneDoc, folder: PhoneFolder, t: PhoneTrack): Promise<PhoneTrack> {
  const p = phonePlugin()!;
  const f = await p.copyInto({ folder: folder.uri, from: t.uri, name: t.name, dir: dirOf(t.rel) });
  const now = d.tracks.find((x) => x.track_id === t.track_id && x.folder === t.folder);
  if (now && now.updated_at !== t.updated_at) {
    await p.deleteFiles({ uris: [f.uri] }).catch(() => {});
    return intoFolder(d, folder, now);
  }
  // A picture of the file's own is kept in the app; what an answer leaves out stays as it was.
  return trackFrom(d, folder, { ...f, duration: f.duration || t.duration, cover: f.cover ?? (t.cover?.startsWith("file:") ? t.cover : undefined) }, now ?? t);
}

/** An album's picture file (cover.jpg) goes along once, for all songs that show it. */
async function pictureOf(folder: PhoneFolder, from: string | null, to: PhoneTrack, done: Map<string, string | null>): Promise<string | null> {
  if (to.cover || !from?.startsWith("content:")) return to.cover;
  const dir = dirOf(to.rel);
  if (!dir) return null; // at the top it would become the picture of every song there
  const key = `${from}\n${dir}`;
  if (!done.has(key)) done.set(key, await phonePlugin()!.copyInto({ folder: folder.uri, from, name: decodeURIComponent(from).split("/").pop()!, dir }).then((f) => f.uri, () => null));
  return done.get(key)!;
}

const AT_ONCE = 10;

/** Move the songs of the folders marked `moving` into the Music Folder. Each batch is copied, kept in the library's data and
 *  only then deleted in the old folder, so a stop in between loses nothing; the next start goes on. */
async function moveSongs(d: PhoneDoc) {
  const to = byNewest(d)!, p = phonePlugin()!;
  const todo = d.tracks.filter((t) => !t.missing && d.folders.some((f) => f.moving && f.uri === t.folder));
  const pictures = new Map<string, string | null>();
  let failed = 0, full = false;
  const work = async (step: (done: number) => void) => {
    for (let i = 0; i < todo.length && !full; i += AT_ONCE) {
      const gone: string[] = [];
      for (const f of d.folders) if (f.moving) f.copying = todo.slice(i, i + AT_ONCE).filter((t) => t.folder === f.uri).map((t) => t.track_id);
      await saveNow();
      for (const [k, t] of todo.slice(i, i + AT_ONCE).entries()) {
        step(i + k);
        const at = () => d.tracks.findIndex((x) => x.track_id === t.track_id && x.folder === t.folder);
        try {
          if (at() < 0) continue;
          const now = await intoFolder(d, to, t);
          now.cover = await pictureOf(to, t.cover, now, pictures);
          if (at() < 0) { await p.deleteFiles({ uris: [now.uri] }).catch(() => {}); continue; } // deleted meanwhile
          gone.push(t.uri);
          d.tracks[at()] = now;
        } catch (e) {
          if (at() < 0) continue;
          failed++;
          console.warn("Moving a song failed", e);
          full = /space/i.test(message(e));
          if (full) break;
        }
      }
      if (!gone.length) continue;
      await saveNow();
      await p.deleteFiles({ uris: gone }).catch(() => {});
    }
  };
  if (todo.length) await (ui ? ui.moving(todo.length, work) : work(() => {}));
  // No space, or none could be copied: they stay where they are and play from there; Rescan goes on.
  const wait = full || (failed > 0 && failed === todo.length);
  if (full) toastError("Not enough space to move every song", "Free some, then press Rescan.");
  else if (wait) toastError("Your songs could not be moved", "They stay where they are. Rescan tries again.");
  else if (failed) toastError(failed === 1 ? "One song could not be moved" : "Some songs could not be moved", failed === 1 ? "It stays in the old folder." : "They stay in the old folder.");
  if (!wait) dropFolders(d, d.folders.filter((f) => f.moving));
}

/** Folders that are no longer the Music Folder go; songs still in them are remembered. */
function dropFolders(d: PhoneDoc, old: PhoneFolder[]) {
  const uris = new Set(old.map((f) => f.uri));
  leaveBehind(d, d.tracks.filter((t) => uris.has(t.folder)));
  d.folders = d.folders.filter((f) => !uris.has(f.uri));
  saveSoon();
  for (const u of uris) letGo(d, u);
}

let running = false;
/** Go on with a move that was interrupted: files that arrived before the stop are found again, the rest is moved. */
export async function finishMove(): Promise<boolean> {
  const d = await phoneDoc();
  const old = d.folders.filter((f) => f.moving), to = byNewest(d);
  if (running || !old.length || !to || !phonePlugin()) return false;
  running = true;
  try {
    const from = new Set(old.map((f) => f.uri)), begun = new Set(old.flatMap((f) => f.copying ?? []));
    const files = await readFolder(d, to), was = new Map(d.tracks.filter((t) => from.has(t.folder)).map((t) => [t.track_id, t]));
    takeFiles(d, to, files, [...was.values()]);
    const copied = d.tracks.filter((t) => t.folder === to.uri && begun.has(t.track_id) && was.get(t.track_id)?.size === t.size).map((t) => was.get(t.track_id)!.uri);
    await saveNow();
    if (copied.length) await phonePlugin()!.deleteFiles({ uris: copied }).catch(() => {});
    await moveSongs(d);
    return true;
  } finally {
    running = false;
  }
}

const BUSY = "Your songs are still moving, try again when they are done";
export const isMoving = () => running;

export async function rescanAll() {
  if (running) throw new Error(BUSY);
  await finishMove();
  const d = await phoneDoc();
  let n = 0;
  for (const f of d.folders) { takeFiles(d, f, await readFolder(d, f)); n += d.tracks.filter((t) => t.folder === f.uri && !t.missing).length; }
  return n;
}

/** Pick the phone's one Music Folder. Returns how many songs it holds, or null when it stays as it was. */
export async function chooseMusicFolder(initial?: string): Promise<number | null> {
  const p = phonePlugin();
  if (!p) throw new Error("A Music Folder on the phone needs the Android app.");
  if (running) throw new Error(BUSY);
  const picked = await p.pickFolder(initial ? { initial } : undefined);
  if (!picked.uri) return null;
  if (picked.kept === false) toastError("Android forgets this folder when the app closes", "Choose it again then.");
  const d = await phoneDoc();
  const same = d.folders.find((f) => f.uri === picked.uri || f.copiedFrom === picked.uri);
  const folder: PhoneFolder = same ?? { uri: picked.uri, name: picked.name ?? "Folder" };
  running = true;
  try {
    const files = await readFolder(d, folder).catch((e: unknown) => { letGo(d, folder.uri); throw e; });
    const rest = d.folders.filter((f) => f !== folder), from = new Set(rest.map((f) => f.uri));
    const others = () => d.tracks.filter((t) => from.has(t.folder));
    const readable = new Set<string>();
    for (const f of rest) if (!p.access || (await p.access({ uri: f.uri }).catch(() => ({ read: false }))).read) readable.add(f.uri);
    const found = new Set(matchMoved(others(), files).values());
    const missing = others().filter((t) => !found.has(t) && !t.missing && readable.has(t.folder));
    const answer = missing.length && ui ? await ui.ask({ count: missing.length, from: rest[rest.length - 1]!.name }) : "leave";
    if (!answer) { letGo(d, folder.uri); return null; }
    d.folders = [...d.folders.filter((f) => f !== folder), folder];
    const fresh = takeFiles(d, folder, files, others());
    // New songs in it: the capsule asks once what to do with them (features/library/folderQuestion.ts).
    if (!same && fresh.length) folder.ask = fresh;
    if (answer === "move") {
      for (const f of rest) f.moving = true;
      await saveNow();
      await moveSongs(d);
    } else dropFolders(d, rest);
    saveSoon();
    return d.tracks.filter((t) => t.folder === folder.uri && !t.missing).length;
  } finally {
    running = false;
  }
}
