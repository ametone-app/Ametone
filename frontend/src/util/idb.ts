// The browser's own storage (IndexedDB): opened on first use and kept open; opened again after a failure or when the browser
// closed it.

/** A way to the database `name`; `make` lays it out the first time. */
export function idb(name: string, make: (d: IDBDatabase) => void) {
  let opened: Promise<IDBDatabase> | null = null;
  return () => {
    if (opened) return opened;
    const mine = new Promise<IDBDatabase>((ok, fail) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => make(r.result);
      r.onerror = () => fail(r.error);
      r.onsuccess = () => {
        const d = r.result, forget = () => { if (opened === mine) opened = null; };
        d.onclose = forget;
        d.onversionchange = () => { d.close(); forget(); }; // somebody wants to delete it
        ok(d);
      };
    });
    mine.catch(() => { if (opened === mine) opened = null; });
    return (opened = mine);
  };
}

/** One request in one store. */
export async function ask<T>(db: () => Promise<IDBDatabase>, store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const s = (await db()).transaction(store, mode).objectStore(store);
  return new Promise<T>((ok, fail) => {
    const r = fn(s);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}

/** A database of one store: `run` makes one request in it. */
export function idbStore(name: string, store: string) {
  const db = idb(name, (d) => d.createObjectStore(store));
  return <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => ask(db, store, mode, fn);
}
