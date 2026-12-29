// Where the phone library's document is kept: IndexedDB "ametone-phone". One that cannot be read is never written over
// (PHN-49).
import { toastError } from "@/app/toast";

/** `at`: the key in use (none: "doc"). `copy`: the document as it was before the first change of the day `copy-day`. */
const FIRST = "doc";
/** Set when a start could not read it, so that the next start may go on from the copy. */
const UNREAD = "ametone.phone.unread";
const TRIES_MS = [0, 300, 1000];

let key = FIRST;
let copied = "";
let failedNow = false;
const today = () => new Date().toLocaleDateString("en-CA");

function open(): Promise<IDBDatabase> {
  return new Promise((ok, bad) => {
    const r = indexedDB.open("ametone-phone", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  });
}

async function get<T>(k: string): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise((ok, bad) => {
      const g = db.transaction("kv").objectStore("kv").get(k);
      g.onsuccess = () => ok(g.result as T | undefined);
      g.onerror = () => bad(g.error);
    });
  } finally {
    db.close();
  }
}

/** The stored document, or undefined on a fresh install. Throws when there is one that cannot be read. */
export async function readDoc<T>(): Promise<T | undefined> {
  for (const ms of TRIES_MS) {
    if (ms) await new Promise((r) => setTimeout(r, ms));
    try {
      key = (await get<string>("at")) ?? FIRST;
      const doc = await get<T>(key);
      copied = (await get<string>("copy-day").catch(() => "")) ?? "";
      localStorage.removeItem(UNREAD);
      return doc;
    } catch (e) {
      console.warn("The phone's library could not be read", e);
    }
  }
  if (localStorage.getItem(UNREAD) && !failedNow) {
    const copy = await get<{ day: string; doc: T }>("copy").catch(() => undefined);
    if (copy) {
      await writeDoc(copy.doc, true);
      toastError(`This phone's library could not be read, so it is back as it was on ${copy.day}`);
      return copy.doc;
    }
  }
  failedNow = true;
  localStorage.setItem(UNREAD, "1");
  throw new Error("This phone's library could not be read. Close the app and open it again.");
}

/** Store the document. `beside`: under a new key, so that what is there stays as it is. */
export async function writeDoc(doc: unknown, beside = false): Promise<void> {
  const db = await open();
  try {
    await new Promise<void>((ok, bad) => {
      const tx = db.transaction("kv", "readwrite"), s = tx.objectStore("kv");
      tx.oncomplete = () => ok();
      tx.onerror = tx.onabort = () => bad(tx.error);
      if (beside) {
        key = `doc-${Date.now()}`;
        s.put(key, "at");
        localStorage.removeItem(UNREAD);
      } else if (copied !== today()) {
        const day = today(), old = s.get(key);
        old.onsuccess = () => { if (old.result) { s.put({ day, doc: old.result as unknown }, "copy"); s.put(day, "copy-day"); } s.put(doc, key); copied = day; };
        old.onerror = (e) => { e.preventDefault(); s.put(doc, key); };
        return;
      }
      s.put(doc, key);
    });
  } finally {
    db.close();
  }
}
