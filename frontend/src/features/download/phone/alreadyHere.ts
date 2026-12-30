// Whether a picked file is in the phone's own library already: the same name and size say that it may be, its bytes that it is.
import { phoneDoc, type PhoneTrack } from "@/api/local/db";
import type { ScannedFile } from "@/api/local/native";
import { reader } from "@/api/local/sameAudio";

const STEP = 1024 * 1024;
const plain = (name: string) => name.replace(/ \(\d+\)(\.[^.]+)$/, "$1"); // "Song (1).mp3": a copy under a free name

async function sameBytes(a: string, b: string, size: number): Promise<boolean> {
  if (a === b) return true;
  const one = reader(a, size), two = reader(b, size);
  for (let at = 0; at < size; at += STEP) {
    const [x, y] = await Promise.all([one, two].map(async (read) => new Uint8Array(await read(at, Math.min(size, at + STEP)))));
    if (x!.length !== y!.length || x!.some((v, i) => v !== y![i])) return false;
  }
  return true;
}

/** The library's track that is this very file, or undefined; also when one of the two cannot be read. */
export async function alreadyHere(f: Pick<ScannedFile, "uri" | "name" | "size">): Promise<PhoneTrack | undefined> {
  for (const t of (await phoneDoc()).tracks)
    if (!t.missing && t.size === f.size && plain(t.name) === plain(f.name) && (await sameBytes(f.uri, t.uri, f.size).catch(() => false))) return t;
  return undefined;
}
