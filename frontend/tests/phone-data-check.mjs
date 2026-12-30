// PHN-49, PHN-06: the phone library's data that cannot be read is never replaced by an empty one. Reading fails on purpose here.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/phone-data-check.mjs <dir>
import { loadPlaywright, reporter, serveDir, sleep } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const site = await serveDir(process.argv[2]);
const browser = await chromium.launch({ args: ["--mute-audio"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => {
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: { access: async () => ({ read: true, write: true }), scan: async () => ({ files: [] }), keepCopy: async ({ data }) => { localStorage.setItem("test.copy", data); }, readCopy: async () => ({ data: localStorage.getItem("test.copy") ?? undefined }), forget: async () => {}, pickFolder: async () => ({ uri: "content://g", name: "Other", kept: true }) } } };
    // "test.fail": how many reads of the library fail in this start ("all": every one).
    const n = localStorage.getItem("test.fail"), get = IDBObjectStore.prototype.get;
    let left = n === "all" ? Infinity : Number(n || 0);
    IDBObjectStore.prototype.get = function (key) {
      if (this.transaction.db.name !== "ametone-phone" || !String(key).startsWith("doc") || left <= 0) return get.call(this, key);
      left--;
      const r = {};
      setTimeout(() => { Object.defineProperty(r, "error", { value: new DOMException("Failed to read large IndexedDB value", "DataError") }); r.onerror?.({ target: r, preventDefault() {}, stopPropagation() {} }); });
      return r;
    };
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const open = async (fail) => { await p.goto("about:blank"); await p.goto(site + "/#/library").catch(() => {}); await p.evaluate((f) => localStorage.setItem("test.fail", f), String(fail)); await p.reload(); await sleep(3500); };
  /** What is stored, by key, read around the app. */
  const stored = () => p.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open("ametone-phone");
    r.onsuccess = () => {
      const s = r.result.transaction("kv").objectStore("kv"), out = {};
      s.openCursor().onsuccess = (e) => { const c = e.target.result; if (c) { out[c.key] = c.value; c.continue(); } else { r.result.close(); ok(out); } };
    };
  }));
  const seed = (day) => p.evaluate((d) => new Promise((ok) => {
    const t = (n) => ({ id: n, track_id: `pht${n}`, uri: `content://f/${n}`, folder: "content://f", rel: `${n}.mp3`, name: `${n}.mp3`, size: 100, cover: null, duration: 100, created_at: "2026-01-01T00:00:00", updated_at: "2026-01-01T00:00:00", tags: { title: `Song ${n}`, artists: ["A"], album: "", albums: [], genres: [], year: null, custom: {} }, favorite: true, play_count: 7, last_played: null });
    const doc = { nextId: 3, folders: [{ uri: "content://f", name: "Music" }], tracks: [t(1), t(2)], playlists: [{ id: "x1", name: "Mine", track_ids: ["pht1"], kind: "manual" }], pins: [], fx: null, seen: [], stats: { days: { "2026-01-01": { s: 900, p: 7, t: {} } }, hours: Array.from({ length: 7 }, () => Array(24).fill(0)), tracks: {} } };
    const r = indexedDB.open("ametone-phone");
    r.onsuccess = () => { const tx = r.result.transaction("kv", "readwrite"), s = tx.objectStore("kv"); s.clear(); s.put(doc, "doc"); if (d) { s.put({ day: d, doc: { ...doc, nextId: 99 } }, "copy"); s.put(d, "copy-day"); } tx.oncomplete = () => { r.result.close(); ok(); }; };
  }), day);
  /** A change made in the app: a Favorite, or on an empty library a Music Folder chosen. */
  const change = async () => {
    const row = p.getByRole("button", { name: "Unfavorite Song 1" }), first = p.getByRole("button", { name: "Choose Music Folder" });
    if (await row.isVisible()) await row.click();
    else if (await first.isVisible()) await first.click();
    await sleep(900);
  };
  const whole = (d) => !!d && d.tracks.length === 2 && d.stats.days["2026-01-01"]?.s === 900 && d.playlists.some((x) => x.name === "Mine");

  await open(0);
  await seed();
  await open(1);
  await change();
  let s = await stored();
  check(whole(s.doc), `one failed read, then a change: everything is still there (${s.doc?.tracks.length} tracks, ${s.doc?.playlists.map((x) => x.name)})`);

  await seed();
  await open("all");
  const says = await p.locator("body").innerText();
  check(/could not be read/i.test(says), "it says so when the library cannot be read at all");
  await change();
  s = await stored();
  check(whole(s.doc), `nothing is written over it (${s.doc?.tracks.length} tracks)`);
  await open(0);
  check((await p.locator("body").innerText()).includes("Song 1"), "the next start reads it again");

  await seed("2026-01-02");
  await p.evaluate(() => localStorage.removeItem("ametone.phone.unread"));
  await open("all");
  await open("all");
  check((await p.locator("body").innerText()).includes("Song 1"), "unreadable at the second start too: the last daily copy is used");
  await change();
  s = await stored();
  check(whole(s.doc) && whole(s[s.at]) && s.at !== "doc", `the unreadable one is kept beside it (now ${s.at})`);

  await p.evaluate(() => localStorage.setItem("test.fail", "0"));
  await seed();
  await open(0);
  await change();
  s = await stored();
  check(whole(s.copy?.doc), "the first change of a day keeps a copy of how it was before");

  // PHN-06: the one file Android backs up, written when the app is left and taken when there is no library.
  await seed();
  await open(0);
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await sleep(300);
  const copy = await p.evaluate(() => localStorage.getItem("test.copy"));
  check(whole(JSON.parse(copy ?? "{}").doc), `leaving the app writes the copy for Android's backup (${copy?.length} letters)`);
  await p.goto("about:blank");
  await p.goto(site + "/update.html").catch(() => {});
  await p.evaluate(() => new Promise((ok) => { const r = indexedDB.deleteDatabase("ametone-phone"); r.onsuccess = r.onerror = r.onblocked = () => ok(); }));
  await open(0);
  s = await stored();
  check((await p.locator("body").innerText()).includes("Song 1") && whole(s.doc), "a phone that has only the copy gets its library back, plays and playlists too");
} finally {
  await browser.close();
}
finish();
