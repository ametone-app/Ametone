// PHN-09: connecting to a server, signing out and removing an account change nothing in the phone's own playlists, Favorites
// and stats, and what a removed account had is not added to them. A stand-in replaces the Android plugin.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/phone-apart-check.mjs <dir>
import { loadPlaywright, reporter, serveDir, sleep, startBackend } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const site = await serveDir(process.argv[2]);
const srv = await startBackend("apart", { AMETONE_AUTH: "", AMETONE_SETUP_CODE: "TEST2345" });
const pw = "a-test-password";
const send = async (path, body, token) => (await fetch(srv.base + path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) })).json();
const boss = (await send("/auth/setup", { name: "boss", password: pw, code: "TEST2345", app: true })).token;
await send("/auth/users", { name: "guest", password: pw, role: "listener" }, boss);
const browser = await chromium.launch();
const tags = (title) => ({ title, artists: ["A"], album: "", albums: [], genres: [], year: null, custom: {} });
const song = (id, more) => ({ id, track_id: `pht${id}`, uri: `content://f/${id}.mp3`, folder: "content://f", rel: `${id}.mp3`, name: `${id}.mp3`, size: 100, cover: null, duration: 100, created_at: "2026-01-01T00:00:00", updated_at: "2026-01-01T00:00:00", tags: tags(`Song ${id}`), favorite: false, play_count: 0, last_played: null, ...more });
const seed = {
  nextId: 3, folders: [{ uri: "content://f", name: "Music" }], tracks: [song(1, { favorite: true, play_count: 7, last_played: "2026-02-01T00:00:00" }), song(2, { play_count: 2 })],
  playlists: [{ id: "x1", name: "Mine", track_ids: ["pht1", "pht2"], kind: "manual" }], pins: [], fx: null, seen: [],
  stats: { days: { "2026-01-01": { s: 900, p: 9, t: {} } }, hours: Array.from({ length: 7 }, () => Array(24).fill(0)), tracks: { pht1: { s: 700, p: 7, f: 7, k: 0, last: null } } },
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript((files) => {
    localStorage.setItem("ametone.shared", "off");
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: { access: async () => ({ read: true, write: true }), forget: async () => {}, scan: async () => ({ files }) } } };
  }, [1, 2].map((n) => ({ uri: `content://f/${n}.mp3`, rel: `${n}.mp3`, name: `${n}.mp3`, title: `Song ${n}`, artist: "A", album: "", size: 100, modified: 1_700_000_000_000, duration: 100 })));
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const db = (doc) => p.evaluate((doc) => new Promise((ok) => {
    const r = indexedDB.open("ametone-phone");
    r.onsuccess = () => {
      const tx = r.result.transaction("kv", "readwrite"), s = tx.objectStore("kv");
      let d;
      if (doc) s.put(doc, "doc"); else s.get("doc").onsuccess = (e) => (d = e.target.result);
      tx.oncomplete = () => { r.result.close(); ok(d); };
    };
  }), doc);
  /** What must stay: Favorites and plays per song, playlists, stats. */
  const own = (d) => JSON.stringify({ songs: d.tracks.map((t) => [t.track_id, t.tags.title, t.favorite, t.play_count, t.last_played]), lists: d.playlists.map((l) => [l.id, l.name, l.track_ids]), stats: d.stats });
  await p.goto(`${site}/#/library`);
  await sleep(1200);
  await db(seed);
  await p.reload();
  await p.getByText("Song 1", { exact: true }).first().waitFor();
  const before = own(await db());
  const same = async (when) => { await sleep(900); const now = own(await db()); check(now === before, `${when}: the phone's playlists, Favorites and stats are the same${now === before ? "" : `\n${before}\n${now}`}`); };

  const connect = async () => {
    await p.goto(`${site}/#/settings/library`);
    await p.getByRole("button", { name: "Connect", exact: true }).first().click();
    await p.getByRole("textbox", { name: "Server Address" }).fill(srv.base);
    await p.getByRole("button", { name: "Connect", exact: true }).last().click();
    await p.getByLabel("Username").fill("guest");
    await p.getByLabel("Password").last().fill(pw);
    await p.getByRole("button", { name: "Connect", exact: true }).last().click();
    await p.getByLabel("Server Address").waitFor({ state: "detached" });
    await p.goto(`${site}/#/settings/account`);
    await p.locator("[data-account-end]").waitFor();
  };
  await connect();
  await same("connected and signed in");
  const token = (await send("/auth/login", { name: "guest", password: pw, app: true })).token;
  await send("/playlists", { name: "On the server" }, token);
  await send("/stats/study", { device: "d", day: "2026-01-01", s: 600 }, token);
  await p.locator("[data-account-end]").getByRole("button", { name: "Sign Out" }).click();
  await p.getByRole("button", { name: "Sign Out", exact: true }).last().click().catch(() => {});
  await p.getByLabel("Username").waitFor();
  await same("signed out");
  await p.getByLabel("Username").fill("guest");
  await p.getByLabel("Password").last().fill(pw);
  await p.getByLabel("Password").last().press("Enter");
  await p.goto(`${site}/#/settings/account`);
  await p.locator("[data-account-end]").getByRole("button", { name: "Remove Account" }).click();
  const ask = p.getByRole("dialog", { name: "Remove Account?" });
  await ask.getByLabel("Enter Password to Remove").fill(pw);
  await ask.getByRole("button", { name: "Remove" }).click();
  await ask.waitFor({ state: "detached" });
  await sleep(1500);
  const users = await (await fetch(`${srv.base}/auth/users`, { headers: { authorization: `Bearer ${boss}` } })).json();
  check(!JSON.stringify(users).includes("guest"), "the account is gone on the server");
  await same("account removed");
  const link = await p.evaluate(() => JSON.parse(localStorage.getItem("ametone.server") ?? "{}"));
  await p.evaluate(() => localStorage.setItem("ametone.server", JSON.stringify({ base: "phone:", token: "", mediaKey: "", addresses: [], serverId: "" })));
  await p.goto(`${site}/#/library`);
  await p.reload();
  check(await p.getByText("Song 1", { exact: true }).first().waitFor().then(() => true, () => false), `back in the phone's own library (it was at ${link.base})`);
  await same("alone again");
} catch (e) {
  check(false, String(e).slice(0, 700));
} finally {
  await browser.close();
  await srv.stop();
}
finish();
