// The whole pictures behind the adjusted covers of the phone's own tracks (LIB-77), beside its library document.
import { idbStore } from "@/util/idb";
import type { Whole } from "../pictures";

const run = idbStore("ametone-whole-pictures", "kv");

/** One key for a track in the phone's library and beside a server (there its id is negative). */
const key = (id: number) => Math.abs(id);
export const readWhole = async (id: number) => (await run<Whole | undefined>("readonly", (s) => s.get(key(id)) as IDBRequest<Whole | undefined>)) ?? null;
export const writeWhole = (id: number, w: Whole) => run("readwrite", (s) => s.put(w, key(id)));
export const dropWhole = (id: number) => run("readwrite", (s) => s.delete(key(id)));
