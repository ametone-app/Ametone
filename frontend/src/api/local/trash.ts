// The phone library's Trash: the file moves into the folder's hidden ".trash" for 30 days, its playlist places kept. It
// answers the same calls as the server's Trash (trash.py).
import { saveSoon, type PhoneDoc, type PhoneTrack } from "./db";
import { intoFolder, letGo } from "./changeFolder";
import { hash, newId } from "./library";
import { phonePlugin } from "./native";
import { putBack, takeOut, type Left } from "./places";

export const TRASH_DAYS = 30;
const DAY = 86400;

/** A deleted song; `track.uri` and `track.rel` are where it was. */
export interface PhoneTrashed extends Left {
  /** The file in .trash. */
  uri: string;
  /** Unix seconds. */
  at: number;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const fail = (status: number, detail: string) => json({ detail }, status);
const now = () => Math.floor(Date.now() / 1000);
const daysLeft = (t: PhoneTrashed) => Math.max(0, TRASH_DAYS - Math.floor((now() - t.at) / DAY));

const retire = (d: PhoneDoc, ids: string[]) => { d.retired = [...new Set([...(d.retired ?? []), ...ids])]; };

/** Move `t` to the Trash. */
export async function trashTrack(d: PhoneDoc, t: PhoneTrack): Promise<Response> {
  const p = phonePlugin();
  if (t.missing) { // no file to keep in the Trash: the track goes for good (LIB-62)
    takeOut(d, [t]);
    retire(d, [t.track_id]);
    saveSoon();
    return json({ deleted: true });
  }
  if (!p?.trashFile) return fail(501, "This version of the app cannot move files to the Trash: update it.");
  let uri: string;
  try {
    uri = (await p.trashFile({ folder: t.folder, uri: t.uri })).uri;
  } catch (e) {
    return fail(409, `${e instanceof Error ? e.message : String(e)}. Choose the Music Folder again in Settings › Library and allow it, then try once more.`);
  }
  (d.trash ??= []).push({ ...takeOut(d, [t])[0]!, uri, at: now() });
  saveSoon();
  return json({ deleted: true, trashed: true });
}

/** Files past their 30 days go for good (the server's purge_old). */
async function purgeOld(d: PhoneDoc) {
  const old = (d.trash ?? []).filter((t) => daysLeft(t) <= 0);
  if (old.length && (await forever(d, old))) saveSoon();
}

async function forever(d: PhoneDoc, items: PhoneTrashed[]): Promise<boolean> {
  const p = phonePlugin();
  if (!p?.deleteFiles || !items.length) return false;
  const r = await p.deleteFiles({ uris: items.map((t) => t.uri) }).catch(() => null);
  // A file already gone (removed by hand, say) leaves the list too; one Android kept stays listed.
  const away = new Set([...(r?.uris ?? []), ...(r?.gone ?? [])]);
  if (!away.size) return false;
  retire(d, (d.trash ?? []).filter((t) => away.has(t.uri)).map((t) => t.track.track_id));
  d.trash = (d.trash ?? []).filter((t) => !away.has(t.uri));
  saveSoon();
  for (const f of new Set(items.map((t) => t.track.folder))) letGo(d, f);
  return true;
}

/** GET /library/trash and the calls under it. `rest` is the path after "trash". */
export async function trashCall(d: PhoneDoc, method: string, id: string | undefined, action: string | undefined): Promise<Response> {
  if (method === "GET" && !id) {
    await purgeOld(d);
    const items = (d.trash ?? []).slice().sort((a, b) => b.at - a.at).map((t) => ({
      track_id: t.track.track_id, title: t.track.tags.title || t.track.name, artists: t.track.tags.artists, album: t.track.tags.album,
      duration: t.track.duration, at: t.at, days_left: daysLeft(t), where: "phone", size: t.track.size,
    }));
    return json({ items, days: TRASH_DAYS });
  }
  if (method === "POST" && id === "empty") {
    const n = (d.trash ?? []).length;
    await forever(d, d.trash ?? []);
    return json({ deleted: n - (d.trash ?? []).length });
  }
  const t = (d.trash ?? []).find((x) => x.track.track_id === id);
  if (!t) return fail(404, "Not in the Trash");
  if (method === "DELETE" && !action) {
    if (!(await forever(d, [t]))) return fail(409, "Android did not delete the file.");
    return json({ deleted: true });
  }
  if (method === "POST" && action === "restore") {
    const p = phonePlugin();
    if (!p?.restoreFile) return fail(501, "This version of the app cannot restore files: update it.");
    let track: PhoneTrack;
    try {
      const now = d.folders[d.folders.length - 1];
      if (now && !d.folders.some((f) => f.uri === t.track.folder)) { // from an old Music Folder: into the one there is now
        track = await intoFolder(d, now, { ...t.track, uri: t.uri });
        await p.deleteFiles({ uris: [t.uri] }).catch(() => {});
      } else track = { ...t.track, uri: (await p.restoreFile({ folder: t.track.folder, uri: t.uri, rel: t.track.rel })).uri };
    } catch (e) {
      return fail(409, e instanceof Error ? e.message : String(e));
    }
    // An older version gave the id to a file that took its place: that one keeps it.
    if (d.tracks.some((x) => x.track_id === track.track_id)) track.track_id = newId(d, hash(track.folder), track.rel);
    d.tracks.push(track);
    putBack(d, { ...t, track });
    d.trash = (d.trash ?? []).filter((x) => x !== t);
    saveSoon();
    letGo(d, t.track.folder);
    return json({ restored: true });
  }
  return fail(405, "Not here");
}
