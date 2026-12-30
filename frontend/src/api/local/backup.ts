// A backup file of the phone library (Q1): everything in the app's own document (folders, tag
// edits, playlists, Favorites, plays, pins, stats). The music files are not in it; they stay in their folders.
import { checked, KIND } from "./checkedDoc";
import { phoneDoc, replaceDoc, saveSoon, type PhoneDoc } from "./db";
import { scanFolder } from "./library";
import { phonePlugin } from "./native";

/** Save a backup through the system's save dialog. False when the user cancelled. */
export async function exportBackup(): Promise<boolean> {
  const p = phonePlugin();
  if (!p) throw new Error("Backups need the Android app.");
  const d = await phoneDoc();
  const data = JSON.stringify({ kind: KIND, version: 1, saved_at: new Date().toISOString(), doc: d });
  const r = await p.saveFile({ name: `Ametone Backup ${new Date().toISOString().slice(0, 10)}.json`, mime: "application/json", data });
  return !!r.uri;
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
