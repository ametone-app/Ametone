// Which song of the server a Music Folder file is, per server (PHN-52). `sure`: uploaded or saved by the app, or the same
// audio (sameAudio.ts); only then the phone's file plays for the server's song. A likely one only stops a second upload.
import type { LibraryItem } from "../library";
import { audioVersion, importFiles } from "../library";
import { useAway } from "../away";
import { serverLink } from "../server";
import { loadedDoc, phoneDoc, saveSoon, type PhoneDoc, type PhoneTrack } from "./db";
import { fileSrc } from "./native";
import { proveSame } from "./sameAudio";

export interface Copy {
  phone: string;
  /** The phone file's size then: another one is another file. */
  size: number;
  /** The version of the server's audio it is the same as. */
  audio?: string;
  sure?: boolean;
  /** The version it was compared with and is not. */
  not?: string;
  /** When it was noted (ms). */
  at: number;
}
type Copies = Record<string, Copy>;

const serverKey = () => { const l = serverLink(); return l.serverId || l.addresses[0] || l.base; };
const ofServer = (d: PhoneDoc): Copies => d.copies?.[serverKey()] ?? {};
/** The notes of the server in use, always as a new object: what is looked up by phone song is kept per object. */
const setCopies = (d: PhoneDoc, c: Copies) => { d.copies = { ...(d.copies ?? {}), [serverKey()]: c }; saveSoon(); };

const byPhone = new WeakMap<Copies, Map<string, string>>();
function phoneIndex(c: Copies) {
  let m = byPhone.get(c);
  if (!m) byPhone.set(c, m = new Map(Object.entries(c).map(([tid, x]) => [x.phone, tid])));
  return m;
}

/** The server's songs as last listed, by track id. */
let known = new Map<string, LibraryItem>();

const sameAs = (c: Copy | undefined, it: LibraryItem | Pick<LibraryItem, "updated_at" | "audio_at">) => !!c?.sure && (!c.audio || c.audio === audioVersion(it));

/** The phone file that plays for a server's song. After its audio changed on the server only while that is away. */
export function linkedFile(it: Pick<LibraryItem, "track_id" | "updated_at" | "audio_at">): PhoneTrack | undefined {
  const d = loadedDoc();
  const c = d && ofServer(d)[it.track_id];
  if (!d || !c?.sure || (!sameAs(c, it) && !useAway.getState().away)) return undefined;
  const t = d.tracks.find((x) => x.track_id === c.phone);
  return t && !t.missing && t.size === c.size ? t : undefined;
}

/** The server track a phone track is there as, also when that is only likely. */
export const uploadedAs = (d: PhoneDoc, phoneTrackId: string): string | undefined => phoneIndex(ofServer(d)).get(phoneTrackId);

/** The server's song a Music Folder song surely is: its Favorite, plays and time count there (PHN-53). */
export function twinOf(t: Pick<LibraryItem, "id" | "track_id">): LibraryItem | undefined {
  const d = t.id < 0 ? loadedDoc() : null;
  const tid = d && uploadedAs(d, t.track_id);
  const it = tid ? known.get(tid) : undefined;
  return it && sameAs(ofServer(d!)[tid!], it) ? it : undefined;
}

/** Note that a Music Folder file is this server's track (an upload, or saved from there). */
export function link(d: PhoneDoc, serverTrackId: string, t: PhoneTrack, audio?: string) {
  setCopies(d, { ...ofServer(d), [serverTrackId]: { phone: t.track_id, size: t.size, audio, sure: true, at: Date.now() } });
}

/** After a scan: notes of files that are gone go; a changed file is compared again. */
export function pruneLinks(d: PhoneDoc) {
  const byId = new Map(d.tracks.map((t) => [t.track_id, t]));
  if (d.links) d.links = Object.fromEntries(Object.entries(d.links).filter(([, l]) => byId.has(l.phone)));
  if (!d.copies) return;
  d.copies = Object.fromEntries(Object.entries(d.copies).map(([server, c]) => [server, Object.fromEntries(Object.entries(c).flatMap(([tid, x]): [string, Copy][] => {
    const t = byId.get(x.phone);
    return !t ? [] : [[tid, t.missing || t.size === x.size ? x : { ...x, size: t.size, sure: false, not: undefined }]];
  }))]));
}

/** Only details were written into the file: it holds the same audio. */
export function sameAfterEdit(d: PhoneDoc, t: PhoneTrack) {
  if (!d.copies) return;
  d.copies = Object.fromEntries(Object.entries(d.copies).map(([server, c]) => [server, Object.fromEntries(Object.entries(c).map(([tid, x]) => [tid, x.phone === t.track_id ? { ...x, size: t.size } : x]))]));
}

const norm = (s: string) => s.trim().toLowerCase();
const nameKey = (title: string, artists: string[]) => `${norm(title)}\u0000${artists.map(norm).sort().join("\u0001")}`;
const JUST_NOW = 60_000;

/** After each list of the server's songs: notes of songs that are gone there end, likely ones are found by title, artists
 *  and length, and the server is asked which of them hold the same audio. True: something changed. */
export async function syncLinks(server: LibraryItem[]): Promise<boolean> {
  known = new Map(server.map((it) => [it.track_id, it]));
  const d = await phoneDoc();
  if (!d.tracks.length) return false;
  const key = serverKey(), before = ofServer(d), c: Copies = {};
  // Noted by its address, before the server said its id.
  for (const a of serverLink().addresses) if (a !== key && d.copies?.[a]) { Object.assign(c, d.copies[a]); delete d.copies[a]; }
  for (const [tid, x] of Object.entries(before)) {
    const it = known.get(tid);
    if (!it && !useAway.getState().away && Date.now() - x.at > JUST_NOW) continue;
    c[tid] = it && x.sure && !x.audio ? { ...x, audio: audioVersion(it) } : x;
  }
  // Noted by an older version, without a server and by title too: likely until compared.
  for (const [tid, l] of Object.entries(d.links ?? {})) if (known.has(tid)) { c[tid] ??= { phone: l.phone, size: l.size, at: Date.now() }; delete d.links![tid]; }
  const has = phoneIndex({ ...c }), byName = new Map<string, LibraryItem[]>();
  for (const it of server) if (it.artists.length && !c[it.track_id]) { const k = nameKey(it.title, it.artists); byName.set(k, [...(byName.get(k) ?? []), it]); }
  for (const t of d.tracks) {
    if (has.has(t.track_id)) continue;
    const g = { ...t.tags, ...(t.edit ?? {}) };
    const hit = (byName.get(nameKey(g.title, g.artists)) ?? []).find((it) => !c[it.track_id] && Math.abs((it.duration || 0) - t.duration) <= 2);
    if (hit) c[hit.track_id] = { phone: t.track_id, size: t.size, at: Date.now() };
  }
  let changed = JSON.stringify(c) !== JSON.stringify(before);
  if (changed) setCopies(d, c);
  const byId = new Map(d.tracks.map((t) => [t.track_id, t]));
  const ask = Object.entries(c).flatMap(([tid, x]) => {
    const it = known.get(tid), t = byId.get(x.phone);
    return it && t && !t.missing && !sameAs(x, it) && x.not !== audioVersion(it) ? [{ tid, t, audio: audioVersion(it) }] : [];
  });
  await proveSame(ask, (tid, audio, same) => {
    const now = ofServer(d), x = now[tid];
    if (!x) return;
    setCopies(d, { ...now, [tid]: same ? { ...x, sure: true, audio, not: undefined } : { ...x, not: audio } });
    if (same) changed = true;
  });
  return changed;
}

/** Upload phone tracks in their folder's name. Returns how many went and each phone track with its server track. */
export async function uploadTracks(ids: number[], onTrack?: (at: number, name: string) => void): Promise<{ sent: number; errors: string[]; pairs: { phone: string; server: string }[] }> {
  const d = await phoneDoc();
  const errors: string[] = [];
  const pairs: { phone: string; server: string }[] = [];
  let sent = 0;
  for (const [at, id] of ids.entries()) {
    const t = d.tracks.find((x) => x.id === id);
    if (!t || t.missing || uploadedAs(d, t.track_id)) continue;
    const folder = d.folders.find((f) => f.uri === t.folder)?.name ?? "Phone";
    onTrack?.(at, t.name);
    try {
      const blob = await fetch(fileSrc(t.uri)).then((r) => { if (!r.ok) throw new Error("the phone did not give the file"); return r.blob(); });
      const r = await importFiles([new File([blob], `${folder}/${t.rel}`, { type: blob.type })]);
      // Already on the server (the same file): link to that track instead of copying it again.
      const got = r.imported[0] ?? (r.already?.[0]?.track_id ? { track_id: r.already[0].track_id } : undefined);
      if (!got) { errors.push(`${t.name}: ${r.errors[0]?.error ?? "not taken"}`); continue; }
      link(d, got.track_id, t);
      pairs.push({ phone: t.track_id, server: got.track_id });
      sent++;
    } catch (e) {
      errors.push(`${t.name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { sent, errors, pairs };
}
