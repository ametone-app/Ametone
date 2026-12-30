// A song leaving the phone's library (Trash, or left in the old Music Folder) keeps its places in playlists and its link to
// the server's copy, and gets them again when it comes back.
import type { PhoneDoc, PhoneTrack } from "./db";
import type { Copy } from "./links";

export interface Places {
  /** Playlist id -> position it had. */
  places: Record<string, number>;
  links: Record<string, { phone: string; size: number; updated_at: string }>;
  /** Its notes per server: [server, track id there, note]. */
  copies?: [string, string, Copy][];
}
/** A song whose file stayed in an old Music Folder: out of the library until a file of it is found again (PHN-51). */
export interface Left extends Places { track: PhoneTrack }

/** Take songs out of the library; what is returned puts them back. */
export function takeOut(d: PhoneDoc, tracks: PhoneTrack[]): Left[] {
  const ids = new Set(tracks.map((t) => t.track_id));
  const at = d.playlists.map((pl) => [String(pl.id), new Map(pl.track_ids.map((id, i) => [id, i]))] as const);
  const notes = Object.entries(d.copies ?? {}).flatMap(([server, c]) => Object.entries(c).map(([tid, x]): [string, string, Copy] => [server, tid, x]));
  const out = tracks.map((track): Left => ({
    track,
    places: Object.fromEntries(at.flatMap(([pl, on]) => (on.has(track.track_id) ? [[pl, on.get(track.track_id)!]] : []))),
    links: Object.fromEntries(Object.entries(d.links ?? {}).filter(([, l]) => l.phone === track.track_id)),
    copies: notes.filter(([, , x]) => x.phone === track.track_id),
  }));
  for (const pl of d.playlists) pl.track_ids = pl.track_ids.filter((id) => !ids.has(id));
  if (d.links) d.links = Object.fromEntries(Object.entries(d.links).filter(([, l]) => !ids.has(l.phone)));
  if (d.copies) d.copies = Object.fromEntries(Object.entries(d.copies).map(([server, c]) => [server, Object.fromEntries(Object.entries(c).filter(([, x]) => !ids.has(x.phone)))]));
  const gone = new Set(tracks);
  d.tracks = d.tracks.filter((t) => !gone.has(t));
  return out;
}

/** `list` with the ids `add` in it again, each after the nearest one that stood before it in `order`. */
function weave(list: string[], order: string[], add: Set<string>): string[] {
  const has = new Set(list), first: string[] = [], after = new Map<string, string[]>();
  let before: string | null = null;
  for (const id of order) {
    if (has.has(id)) before = id;
    else if (add.has(id)) {
      if (before) after.set(before, [...(after.get(before) ?? []), id]);
      else first.push(id);
    }
  }
  return [...first, ...list.flatMap((id) => [id, ...(after.get(id) ?? [])])];
}

const idsOf = (l: Left[]) => new Set(l.map((x) => x.track.track_id));

/** Songs that stay in an old Music Folder leave the library and are remembered, with the order of the playlists as it was. */
export function leaveBehind(d: PhoneDoc, tracks: PhoneTrack[]) {
  if (!tracks.length) return;
  const before = idsOf(d.left ?? []);
  d.orders = Object.fromEntries(d.playlists.map((pl) => [String(pl.id), weave(pl.track_ids, d.orders?.[String(pl.id)] ?? [], before)]));
  d.left = [...(d.left ?? []), ...takeOut(d, tracks)];
}

/** Left songs whose file was found: back in their playlists and linked again (they are in `d.tracks` already). */
export function comeBack(d: PhoneDoc, back: Left[]) {
  const ids = idsOf(back);
  for (const pl of d.playlists) {
    const pid = String(pl.id), mine = idsOf(back.filter((b) => b.places[pid] !== undefined));
    if (mine.size) pl.track_ids = weave(pl.track_ids, d.orders?.[pid] ?? [...mine], mine);
  }
  linkAgain(d, back);
  d.left = (d.left ?? []).filter((l) => !ids.has(l.track.track_id));
  if (!d.left.length) delete d.orders;
}

function linkAgain(d: PhoneDoc, back: Left[]) {
  for (const b of back) {
    if (Object.keys(b.links).length) d.links = { ...(d.links ?? {}), ...b.links };
    for (const [server, tid, x] of b.copies ?? []) d.copies = { ...(d.copies ?? {}), [server]: { ...(d.copies?.[server] ?? {}), [tid]: { ...x, phone: b.track.track_id } } };
  }
}

/** The playlist places and links of a song that is back from the Trash. */
export function putBack(d: PhoneDoc, b: Left) {
  for (const pl of d.playlists) {
    const at = b.places[String(pl.id)];
    if (at !== undefined && !pl.track_ids.includes(b.track.track_id)) pl.track_ids.splice(Math.min(at, pl.track_ids.length), 0, b.track.track_id);
  }
  linkAgain(d, [b]);
}
