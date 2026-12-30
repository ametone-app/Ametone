// PHN-51: another Music Folder is chosen. Read first, songs found again, the rest moved or left behind, nothing lost.
// A stand-in replaces the Android plugin, with folders as lists of files.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/phone-folder-change-check.mjs <dir>
import { loadPlaywright, reporter, serveDir, sleep } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const site = await serveDir(process.argv[2]);
const browser = await chromium.launch({ args: ["--mute-audio"] });
const T0 = 1_700_000_000_000;
const f = (rel, title, n, more = {}) => ({ rel, name: rel.split("/").pop(), title, artist: "Tester", album: "", size: 1000 + n, modified: T0 + n * 9000, duration: 100 + n * 7, ...more });
const songs = [f("a.mp3", "A", 1), f("Rock/b.mp3", "B", 2), f("Rock/c.mp3", "C", 3), f("d.mp3", "D", 4), f("e.mp3", "E", 5)];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => {
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    localStorage.setItem("ametone.shared", "off");
    const read = () => JSON.parse(localStorage.getItem("disk") || "{}"), write = (d) => localStorage.setItem("disk", JSON.stringify(d));
    const tree = (n) => `content://docs/tree/primary%3A${encodeURIComponent(n)}`;
    const uri = (n, rel) => `${tree(n)}/document/primary%3A${encodeURIComponent(`${n}/${rel}`)}`;
    const locate = (u) => { const [, n, doc] = /tree\/primary%3A([^/]+)\/document\/primary%3A(.+)$/.exec(u); return { n: decodeURIComponent(n), full: decodeURIComponent(doc) }; };
    // The disk: full path -> file. A folder shows what lies under it.
    const log = (what) => localStorage.setItem("log", `${localStorage.getItem("log") ?? ""}${what}\n`);
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      pickFolder: async () => { const n = localStorage.getItem("pick"); return n ? { uri: tree(n), name: n.split("/").pop(), kept: true } : {}; },
      access: async () => ({ read: true, write: true }),
      forget: async ({ uri: u }) => log(`forget ${decodeURIComponent(u.split("%3A")[1])}`),
      scan: async ({ uri: u }) => {
        const n = decodeURIComponent(u.split("%3A")[1]);
        if (localStorage.getItem("away") === n) throw new Error("Could not read that folder");
        return { files: Object.entries(read()).filter(([p]) => p.startsWith(`${n}/`) && !p.includes("/.trash/")).map(([p, x]) => ({ ...x, rel: p.slice(n.length + 1), name: p.split("/").pop(), uri: uri(n, p.slice(n.length + 1)) })) };
      },
      copyInto: async ({ folder, from, name, dir }) => {
        const left = Number(localStorage.getItem("copies") ?? 999);
        if (left <= 0) { if (localStorage.getItem("hang")) return new Promise(() => {}); throw new Error("Not enough free space in your Music Folder"); }
        localStorage.setItem("copies", String(left - 1));
        const n = decodeURIComponent(folder.split("%3A")[1]), d = read(), src = d[locate(from).full];
        if (!src) throw new Error("Could not read that file");
        let rel = `${dir ? `${dir}/` : ""}${name}`;
        if (d[`${n}/${rel}`]) rel = rel.replace(/(\.\w+)$/, " (1)$1");
        d[`${n}/${rel}`] = { ...src, modified: Date.now() };
        write(d);
        return { ...src, uri: uri(n, rel), rel, name: rel.split("/").pop(), modified: Date.now() + 5 };
      },
      restoreFile: async () => { throw new Error("that folder is not the Music Folder any more"); },
      deleteFiles: async ({ uris }) => { const d = read(); for (const u of uris) delete d[locate(u).full]; write(d); return { deleted: true, uris, gone: [], failed: [], cancelled: false }; },
    } } };
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => { if (!/localStorage/.test(String(e))) errors.push(String(e)); }); // about:blank has none
  const doc = (change) => p.evaluate((code) => new Promise((ok) => {
    const r = indexedDB.open("ametone-phone");
    r.onsuccess = () => {
      const tx = r.result.transaction("kv", code ? "readwrite" : "readonly"), s = tx.objectStore("kv");
      let d;
      s.get("doc").onsuccess = (e) => { d = e.target.result; if (code) { new Function("d", code)(d); s.put(d, "doc"); } };
      tx.oncomplete = () => { r.result.close(); ok(d); };
    };
  }), change);
  const until = async (fn, ms = 8000) => { for (let t = 0; t < ms; t += 150) { if (await fn()) return true; await sleep(150); } return false; };
  const set = (k, v) => p.evaluate(([a, b]) => (b === null ? localStorage.removeItem(a) : localStorage.setItem(a, b)), [k, v]);
  const disk = (list) => set("disk", JSON.stringify(Object.fromEntries(list)));
  const paths = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("disk"))).sort());
  const open = async (hash) => { await p.goto("about:blank"); await p.goto(`${site}/#/${hash}`); await sleep(1000); };
  const pick = async (name) => { await open("settings"); await set("pick", name); await p.getByRole("button", { name: /^(Change|Choose) Folder$/ }).first().click(); };
  const box = () => p.getByRole("dialog").filter({ hasText: "Move Your Songs Too?" });
  const titles = (d) => d.tracks.filter((t) => !t.missing).map((t) => t.tags.title).sort().join("");
  const list = (d) => d.playlists[0].track_ids.map((id) => d.tracks.find((t) => t.track_id === id)?.tags.title ?? "?").join("");
  /** Five songs in Old, a playlist E D C B A, B a Favorite with 7 plays, and 900 seconds listened. */
  const start = async (more = []) => {
    await open("settings");
    await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("ametone-phone"); r.onsuccess = () => { const tx = r.result.transaction("kv", "readwrite"); tx.objectStore("kv").clear(); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await p.evaluate(() => { for (const k of ["log", "copies", "hang", "away", "disk"]) localStorage.removeItem(k); });
    await open("settings");
    await disk([...songs.map((s) => [`Old/${s.rel}`, s]), ...more]);
    await pick("Old");
    await until(async () => (await doc())?.tracks?.length === 5);
    await sleep(500);
    await open("settings");
    await doc(`const by = Object.fromEntries(d.tracks.map((t) => [t.tags.title, t])); by.B.favorite = true; by.B.play_count = 7; for (const t of d.tracks) t.resolved = true; delete d.folders[0].ask;
      d.playlists = [{ id: "p1", name: "Mine", kind: "manual", filters: [], sort: {}, position: 0, count: 5, has_cover: false, track_ids: ["E", "D", "C", "B", "A"].map((x) => by[x].track_id) }];
      d.stats.days = { "2026-01-01": { s: 900, p: 7, t: { [by.B.track_id]: [900, 7] } } }; d.stats.tracks = { [by.B.track_id]: { s: 900, p: 7, f: 7, k: 0, last: null } };`);
    return doc();
  };
  const b = (d) => d.tracks.find((t) => t.tags.title === "B");

  // Cancel, and a folder that cannot be read: nothing changes.
  const first = await start([["New/n.mp3", f("n.mp3", "N", 20)]]);
  await pick("New");
  await box().waitFor();
  const text = await box().innerText();
  check(/5 songs are still in "Old"/.test(text), `one question, with how many songs and where (${text.replaceAll("\n", " ")})`);
  await box().getByRole("button", { name: "Close" }).click();
  await sleep(700);
  let d = await doc();
  check(titles(d) === "ABCDE" && d.folders.length === 1 && d.folders[0].name === "Old" && list(d) === "EDCBA", "the × keeps the old folder and everything in it");
  await set("away", "New");
  await pick("New");
  await sleep(900);
  d = await doc();
  check(titles(d) === "ABCDE" && d.folders[0].name === "Old" && !(await box().count()), "a folder that cannot be read changes nothing");
  await set("away", null);

  // Move.
  await pick("New");
  await box().getByRole("button", { name: "Move" }).click();
  await until(async () => (await doc()).folders.length === 1 && (await doc()).folders[0].name === "New");
  await sleep(500);
  d = await doc();
  check(titles(d) === "ABCDEN" && list(d) === "EDCBA" && b(d).favorite && b(d).play_count === 7 && b(d).track_id === b(first).track_id, `Move: every song keeps its id, Favorite, plays and playlist place (${titles(d)}, ${list(d)})`);
  check((await paths()).join() === ["New/Rock/b.mp3", "New/Rock/c.mp3", "New/a.mp3", "New/d.mp3", "New/e.mp3", "New/n.mp3"].sort().join(), `the files are in the new folder, in their subfolders (${await paths()})`);
  check(d.tracks.every((t) => t.uri.includes("primary%3ANew")) && d.tracks.length === 6, "and the songs point there");
  await open("library");
  check(/1 Track Found in "New"/.test(await p.locator("body").innerText()), "only the folder's own new song is asked about");

  // A song deleted before the change is restored into the folder there is now.
  await start();
  await doc(`const t = d.tracks.find((x) => x.tags.title === "C"); d.tracks = d.tracks.filter((x) => x !== t); d.playlists[0].track_ids = d.playlists[0].track_ids.filter((x) => x !== t.track_id); d.trash = [{ track: t, uri: t.uri.replace("Old%2FRock%2F", "Old%2F.trash%2F"), at: Math.floor(Date.now() / 1000), places: { p1: 2 }, links: {} }];`);
  await disk(songs.map((s) => [s.name === "c.mp3" ? "Old/.trash/c.mp3" : `Old/${s.rel}`, s]));
  await pick("New");
  await box().getByRole("button", { name: "Move" }).click();
  await until(async () => (await doc()).folders.length === 1 && (await doc()).folders[0].name === "New");
  await sleep(400);
  check(!(await p.evaluate(() => localStorage.getItem("log") ?? "")).includes("forget Old"), "the old folder stays open for the app while its Trash holds a song");
  await open("library/trash");
  await p.getByRole("button", { name: "More actions for C" }).click();
  await p.getByRole("button", { name: "Restore", exact: true }).or(p.getByRole("menuitem", { name: "Restore", exact: true })).click();
  await until(async () => !(await doc()).trash.length);
  await sleep(400);
  d = await doc();
  check(list(d) === "EDCBA" && (await paths()).join() === ["New/Rock/b.mp3", "New/Rock/c.mp3", "New/a.mp3", "New/d.mp3", "New/e.mp3"].sort().join(), `it comes back in the new one (${list(d)}, ${await paths()})`);
  check((await p.evaluate(() => localStorage.getItem("log") ?? "")).includes("forget Old"), "and only then the app lets the old folder go");

  // Leave, then the files turn up again.
  await start([["New/n.mp3", f("n.mp3", "N", 20)], ["New/copy of b.mp3", { ...songs[1] }]]);
  await pick("New");
  check(/4 songs are still/.test(await box().innerText()), "songs the new folder has are found, also under another name");
  await box().getByRole("button", { name: "Leave" }).click();
  await until(async () => (await doc()).folders[0].name === "New");
  await sleep(500);
  d = await doc();
  check(titles(d) === "BN" && list(d) === "B" && b(d).favorite && d.left.length === 4 && !d.tracks.some((t) => t.aside || t.held), "Leave: only what is there stays, nothing goes into Unresolved");
  check(d.stats.days["2026-01-01"].s === 900 && d.stats.tracks[b(d).track_id].p === 7, "the totals stay as they were");
  check((await paths()).filter((x) => x.startsWith("Old/")).length === 5, "no file of the old folder is touched");
  await disk([...songs.map((s) => [`Old/${s.rel}`, s]), ["New/n.mp3", f("n.mp3", "N", 20)], ["New/b.mp3", songs[1]], ["New/sub/d.mp3", songs[3]]]);
  await open("settings");
  await p.getByRole("button", { name: "Rescan" }).click();
  await until(async () => (await doc()).tracks.length === 3);
  await sleep(400);
  d = await doc();
  check(list(d) === "DB" && d.left.length === 3, `a left song is back with its file, in its playlist place (${list(d)})`);
  await pick("Old");
  await box().getByRole("button", { name: "Leave" }).click();
  await until(async () => (await doc()).folders[0].name === "Old");
  await sleep(400);
  d = await doc();
  check(titles(d) === "ABCDE" && list(d) === "EDCBA" && b(d).play_count === 7, `back in the old folder everything is as before (${titles(d)}, ${list(d)})`);

  // The folder above: the same files, no question.
  await start();
  await disk(songs.map((s) => [`Music/Old/${s.rel}`, s]));
  await doc(`const to = (s) => s.replaceAll("primary%3AOld", "primary%3AMusic%2FOld"); d.folders[0].uri = to(d.folders[0].uri); for (const t of d.tracks) { t.uri = to(t.uri); t.folder = to(t.folder); t.size = 1; }`);
  await pick("Music");
  await until(async () => (await doc()).folders[0].name === "Music");
  await sleep(400);
  d = await doc();
  check(!(await box().count()) && titles(d) === "ABCDE" && list(d) === "EDCBA" && b(d).rel === "Old/Rock/b.mp3", "the folder above it holds the same files: no question, all known");

  // No space left, and a stop in the middle.
  for (const [how, say] of [["space", "no space"], ["hang", "the app closed in the middle"]]) {
    await start([["New/n.mp3", f("n.mp3", "N", 20)]]);
    await set("copies", "2");
    if (how === "hang") await set("hang", "1");
    await pick("New");
    await box().getByRole("button", { name: "Move" }).click();
    await until(async () => (await p.evaluate(() => localStorage.getItem("copies"))) === "0");
    await sleep(1200);
    d = await doc();
    check(titles(d) === "ABCDEN" && list(d) === "EDCBA", `${say}: every song is still there and plays from where it is`);
    await set("copies", "99");
    await set("hang", null);
    await open("settings");
    if (how === "space") { await sleep(500); }
    await until(async () => (await doc()).folders.length === 1);
    await sleep(400);
    d = await doc();
    const on = await paths();
    check(titles(d) === "ABCDEN" && list(d) === "EDCBA" && on.length === 6 && on.every((x) => x.startsWith("New/")), `${say}: the next start moves the rest, none twice (${on.length} files)`);
  }
  check(errors.length === 0, `no page errors ${errors.join(" ").slice(0, 200)}`);
} catch (e) {
  check(false, String(e).slice(0, 700));
} finally {
  await browser.close();
}
finish();
