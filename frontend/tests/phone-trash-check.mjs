// The phone's Trash (PHN-27, PHN-50, SEC-39): a deleted song's id is never given to another file, a backup's Trash is
// checked, and Empty Trash beside a server says what goes. A stand-in replaces the Android plugin.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/phone-trash-check.mjs <dir>
import path from "node:path";
import { loadPlaywright, reporter, serveDir, sleep, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const site = await serveDir(process.argv[2]);
const browser = await chromium.launch({ args: ["--mute-audio"] });
const T0 = 1_700_000_000_000;
const TREE = "content://docs/tree/primary%3AMusic", at = (rel) => `${TREE}/document/primary%3AMusic%2F${encodeURIComponent(rel)}`;
const file = (rel, title, n) => ({ uri: at(rel), rel, name: rel.split("/").pop(), title, artist: "Tester", album: "", size: 1000 + n, modified: T0 + n * 9000, duration: 100 + n * 7 });
let be;
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript((tree) => {
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    localStorage.setItem("ametone.shared", "off");
    globalThis.asked = [];
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      pickFolder: async () => ({ uri: tree, name: "Music", kept: true }), access: async () => ({ read: true, write: true }), forget: async () => {},
      scan: async () => ({ files: JSON.parse(localStorage.getItem("test.files") || "[]") }),
      trashFile: async ({ uri }) => ({ uri: uri.replace("%3AMusic%2F", "%3AMusic%2F.trash%2F") }),
      restoreFile: async ({ uri }) => ({ uri: uri.replace("%2F.trash%2F", "%2F").replace(".mp3", " (1).mp3") }),
      deleteFiles: async ({ uris }) => { globalThis.asked.push(...uris); return { deleted: true, uris, gone: [], failed: [], cancelled: false }; },
    } } };
  }, TREE);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const kv = (put) => p.evaluate((next) => new Promise((ok) => {
    const r = indexedDB.open("ametone-phone");
    r.onsuccess = () => {
      const tx = r.result.transaction("kv", next ? "readwrite" : "readonly"), s = tx.objectStore("kv");
      let doc;
      if (next) s.put(next, "doc"); else s.get("doc").onsuccess = (e) => { doc = e.target.result; };
      tx.oncomplete = () => { r.result.close(); ok(doc); };
    };
  }), put);
  const until = async (fn, ms = 7000) => { for (let t = 0; t < ms; t += 150) { if (await fn()) return true; await sleep(150); } return false; };
  const go = async (hash) => { await p.goto("about:blank"); await p.goto(`${site}/#/${hash}`); await sleep(900); };
  const files = (list) => p.evaluate((l) => localStorage.setItem("test.files", JSON.stringify(l)), list);
  const rescan = async (n) => { await go("settings"); await p.getByRole("button", { name: "Rescan" }).click(); await until(async () => (await kv()).tracks.filter((t) => !t.missing).length === n); await sleep(500); };
  const row = (name) => p.getByRole("button", { name: `More actions for ${name}` });
  const remove = async (name) => {
    await go("library");
    await row(name).click();
    await p.getByRole("button", { name: /^(Delete|Move to Trash)/ }).last().click();
    await p.getByRole("alertdialog").or(p.getByRole("dialog")).getByRole("button", { name: /^(Delete|Move to Trash)$/ }).last().click();
    await until(async () => !(await kv()).tracks.some((t) => t.tags.title === name));
    await sleep(500);
  };
  const ask = async () => {
    await go("library/trash");
    await p.getByRole("button", { name: "Empty Trash" }).first().click();
    const box = p.getByRole("alertdialog").or(p.getByRole("dialog"));
    return { text: await box.innerText(), press: (name) => box.getByRole("button", { name, exact: true }).click() };
  };

  await p.goto(`${site}/#/settings`);
  await files([file("a.mp3", "First", 1), file("b.mp3", "Other", 2)]);
  await p.getByRole("button", { name: "Choose Folder" }).first().click();
  await until(async () => (await kv())?.tracks?.length === 2);
  await sleep(600);
  const first = (await kv()).tracks.find((t) => t.tags.title === "First");
  await remove("First");
  await files([file("a.mp3", "Second", 3), file("b.mp3", "Other", 2)]);
  await rescan(2);
  const second = (await kv()).tracks.find((t) => t.tags.title === "Second");
  check(second.track_id !== first.track_id, `a new file in a deleted song's place has an id of its own (${first.track_id} / ${second.track_id})`);
  await go("library/trash");
  await row("First").click();
  await p.getByRole("button", { name: "Restore", exact: true }).or(p.getByRole("menuitem", { name: "Restore", exact: true })).click();
  await until(async () => (await kv()).tracks.length === 3);
  const ids = (await kv()).tracks.map((t) => t.track_id);
  check(ids.length === 3 && new Set(ids).size === 3 && ids.includes(first.track_id), "restored beside it: every song has its own id, the old one keeps its");
  await files([{ ...file("a.mp3", "Second", 3) }, file("b.mp3", "Other", 2), { ...file("a (1).mp3", "First", 1) }]);
  await remove("Second");
  let q = await ask();
  await q.press("Empty Trash");
  await until(async () => !(await kv()).trash.length);
  await sleep(500);
  await files([file("a.mp3", "Third", 4), file("b.mp3", "Other", 2), file("a (1).mp3", "First", 1)]);
  await rescan(3);
  const third = (await kv()).tracks.find((t) => t.tags.title === "Third");
  check(![first.track_id, second.track_id].includes(third.track_id), "nor is the id of a song that is deleted for good given away");

  // A backup file is only text: what it lists must lie in its own Music Folder.
  const doc = await kv(), one = doc.tracks[0];
  const trashed = (uri, id, more = {}) => ({ track: { ...one, id: 900, track_id: id, uri: at(`${id}.mp3`), rel: `${id}.mp3`, tags: { ...one.tags, title: id }, ...more }, uri, at: Math.floor(Date.now() / 1000), places: {}, links: {} });
  const backup = { kind: "ametone-phone-library", version: 1, doc: { ...doc, nextId: 1, trash: [
    trashed(at(".trash/good.mp3"), "good"), trashed("content://media/external/audio/media/7", "media"), trashed("content://docs/tree/primary%3ADCIM/document/primary%3ADCIM%2Fx.mp3", "elsewhere"),
    trashed(at("b.mp3"), "listed"), trashed(at(".trash/up.mp3"), "climbs", { rel: "../../up.mp3" }), trashed("file:///data/data/x/files/library/../../secret", "path"), null, { uri: 5 },
  ], tracks: [...doc.tracks, { ...one, id: 77, track_id: "alien", uri: "content://media/external/audio/media/8", tags: { ...one.tags, title: "Alien" } }] } };
  await go("settings");
  await p.locator("input[type=file][accept*=json]").setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  const yes = p.getByRole("alertdialog").or(p.getByRole("dialog")).getByRole("button", { name: /Restore|Import|Replace/ });
  if (await until(() => yes.count(), 1500)) await yes.last().click();
  await until(async () => (await kv()).trash?.length !== 0);
  await sleep(1200);
  const after = await kv();
  check(after.trash.length === 1 && after.trash[0].track?.track_id === "good", `only what lies in the Music Folder's Trash is taken over (${after.trash.map((t) => t?.track?.track_id ?? "broken")})`);
  check(!after.tracks.some((t) => t.uri.includes("://media/")), "no song points at another place");
  check(after.nextId > Math.max(...after.tracks.map((t) => t.id), 900), `new songs get numbers nobody has (${after.nextId})`);
  q = await ask();
  await q.press("Empty Trash");
  await until(async () => !(await kv()).trash.length);
  const asked = await p.evaluate(() => globalThis.asked);
  check(asked.length === 1 && asked[0].includes(".trash"), `Empty Trash hands over only that file (${asked.length})`);

  // Beside a server: the question names what goes, and where.
  await remove("Third");
  be = await startBackend("phone-trash");
  const mp3 = path.join(be.dir, "s.mp3");
  tone(mp3, 3);
  for (const n of ["One", "Two"]) await be.upload({ id: `srv${n}`, title: n, audio: mp3 });
  await p.evaluate((base) => localStorage.setItem("ametone.server", JSON.stringify({ base, token: "", mediaKey: "" })), be.base);
  q = await ask();
  check(/1 song on this phone/.test(q.text) && !/server/.test(q.text), `only the phone's: said (${q.text.replaceAll("\n", " ")})`);
  await q.press("Cancel");
  for (const it of await be.items()) await be.api("DELETE", `/library/${it.id}`);
  q = await ask();
  check(/2 songs on the server/.test(q.text) && /1 (song )?on this phone/.test(q.text), `both: said (${q.text.replaceAll("\n", " ")})`);
  await q.press("Empty Trash");
  check(await until(async () => !(await kv()).trash.length && !(await be.api("GET", "/library/trash")).items.length), "and both are empty then");
} catch (e) {
  check(false, String(e).slice(0, 600));
} finally {
  await be?.stop();
  await browser.close();
}
finish();
