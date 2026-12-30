// Android's own backup holds one small file: the phone library's document. All the page stores would be too large, and
// Google then backs up nothing. Written when the app is left, read when the app has no library of its own.
import { checked, KIND } from "./checkedDoc";
import { loadedDoc, type PhoneDoc } from "./db";
import { phonePlugin } from "./native";

const MAX = 20e6;
let kept = true;

/** The document changed: the copy is written again when the app is left. */
export const copyLater = () => { kept = false; };

/** The copy as text, or "" for a library with nothing in it. Pictures of one's own go when it would be too large. */
export function copyText(d: PhoneDoc): string {
  if (!d.folders.length && !d.tracks.length && !d.playlists.length) return "";
  const write = (small: boolean) => JSON.stringify({ kind: KIND, version: 1, doc: d }, small ? (_, v: unknown) => (typeof v === "string" && v.startsWith("data:") ? null : v) : undefined);
  const all = write(false);
  return all.length > MAX ? write(true) : all;
}

async function keep() {
  const d = loadedDoc(), p = phonePlugin();
  if (kept || !d || !p?.keepCopy) return;
  const data = copyText(d);
  if (!data) return;
  kept = true;
  await p.keepCopy({ data }).catch(() => { kept = false; });
}

export function startAndroidBackup() {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void keep(); });
}

/** The library a backup brought to this phone; undefined when there is none or it cannot be used. */
export async function fromAndroidBackup(): Promise<PhoneDoc | undefined> {
  try {
    const data = (await phonePlugin()?.readCopy?.())?.data;
    const v = data ? (JSON.parse(data) as { kind?: string; doc?: PhoneDoc }) : undefined;
    return v?.kind === KIND && Array.isArray(v.doc?.tracks) ? checked(v.doc!) : undefined;
  } catch {
    return undefined;
  }
}
