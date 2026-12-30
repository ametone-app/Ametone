// Whether a phone file holds the same audio as the server's song. Tags stand at the front of most files, so pieces counted
// from the end are compared (backend/ametone/dupes.py `same_sound`); what cannot be shown to be the same is not.
import { serverFetch } from "../server";
import { hasFeature } from "@/api/compat";
import { useConfig } from "@/app/configStore";
import type { PhoneTrack } from "./db";
import { fileSrc } from "./native";

const PIECE = 64 * 1024, MB = 1024 * 1024;
const BACK = [0, MB, 3 * MB];
const AT_ONCE = 40;

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Reads parts of a phone file; the whole of it once when the phone gives no parts. */
export function reader(uri: string, size: number) {
  const url = fileSrc(uri);
  let whole: Blob | null = null;
  return async (from: number, to: number) => {
    if (!whole) {
      const r = await fetch(url, { headers: { Range: `bytes=${from}-${to - 1}` } });
      const b = await r.blob();
      if (r.status === 206 && b.size === to - from) return b.arrayBuffer();
      if (b.size !== size) throw new Error("the phone did not give the file");
      whole = b;
    }
    return whole.slice(from, to).arrayBuffer();
  };
}

/** SHA-1 of the pieces that end 0, 1 and 3 MB before the audio's end, those the file is long enough for. */
async function tails(t: PhoneTrack): Promise<string[]> {
  const read = reader(t.uri, t.size);
  const mark = new Uint8Array(await read(t.size - 128, t.size - 125)); // "TAG": an old tag at the very end
  const end = t.size - (String.fromCharCode(...mark) === "TAG" ? 128 : 0);
  const out: string[] = [];
  for (const back of BACK) if (end >= back + PIECE + (back ? MB : 0)) out.push(hex(await crypto.subtle.digest("SHA-1", await read(end - back - PIECE, end - back))));
  return out;
}

export async function proveSame(ask: { tid: string; t: PhoneTrack; audio: string }[], answer: (tid: string, audio: string, same: boolean) => void) {
  if (!ask.length || !hasFeature(useConfig.getState().config, "same-audio") || !globalThis.crypto?.subtle) return;
  for (let i = 0; i < ask.length; i += AT_ONCE) {
    const files: { track_id: string; tails: string[] }[] = [], some = ask.slice(i, i + AT_ONCE);
    for (const { tid, t } of some) {
      const got = await tails(t).catch(() => []);
      if (got.length) files.push({ track_id: tid, tails: got });
    }
    if (!files.length) continue;
    const r = await serverFetch("/library/same", { method: "POST", body: JSON.stringify({ files }), headers: { "content-type": "application/json" } }).catch(() => null);
    if (!r?.ok) return; // asked again with the next list
    const same = new Set(((await r.json()) as { same: string[] }).same);
    for (const f of files) answer(f.track_id, some.find((x) => x.tid === f.track_id)!.audio, same.has(f.track_id));
  }
}
