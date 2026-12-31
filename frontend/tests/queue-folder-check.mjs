// A finished file waits on a server without a library while the phone has no Music Folder (IMP-96): asked for once, never again
// by itself, and taken as soon as there is a folder.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/queue-folder-check.mjs <dir>
import { loadPlaywright, reporter, serveDir, sleep } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright(), { check, finish } = reporter();
const site = await serveDir(process.argv[2]), browser = await chromium.launch({ args: ["--mute-audio"] });
const SRV = "http://192.168.9.9:8000", item = { id: "a", url: "x", video_id: "v", title: "Song", author: "Tester", later: false, state: "ready", reason: "", file: "/tmp/a.mp3", filename: "Song.mp3" };

async function open({ broken = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  let items = [item];
  await ctx.route(`${SRV}/**`, (r) => {
    const path = new URL(r.request().url()).pathname, headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers });
    if (path.endsWith("/dismiss")) items = [];
    const json = path === "/config" ? { library: { mode: "none" }, features: ["import-queue"], sources: [], version: "9999.1.0", server_id: "s1", auth: { enabled: false, user: null }, browser_download_mode: true }
      : path.startsWith("/import-queue") ? { items, active: false } : null;
    return r.fulfill(json ? { status: 200, headers, json } : { status: 403, headers, json: { detail: "Not here" } });
  });
  await ctx.addInitScript(([SRV, broken]) => {
    localStorage["ametone.stories.seen"] = new Date().toLocaleDateString("en-CA"); localStorage["ametone.shared"] = "off"; localStorage["ametone.started"] = "1";
    localStorage["ametone.server"] = JSON.stringify({ base: SRV, token: "", mediaKey: "", addresses: [SRV], serverId: "s1", processing: true });
    globalThis.calls = [];
    const file = { rel: "Song.mp3", name: "Song.mp3", uri: "content://docs/tree/m/document/Song.mp3", title: "Song", artist: "Tester", album: "", size: 9, modified: 17e11, duration: 100 };
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      pickers: async () => ({ folder: true, open: true }), audioAccess: async () => ({ state: "denied" }), listAudio: async () => ({ files: [] }), access: async () => ({ read: true, write: true }), forget: async () => {}, scan: async () => ({ files: [] }),
      pickFolder: async () => { calls.push("folder"); return globalThis.choosing ? { uri: "content://docs/tree/m", name: "Music", kept: true } : {}; },
      downloadInto: async () => { calls.push("take"); if (broken) throw new Error("no room"); return file; },
    } } };
  }, [SRV, broken]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  await p.goto(`${site}/#/import`);
  return { p, count: (c) => p.evaluate((c) => calls.filter((x) => x === c).length, c), close: () => ctx.close() };
}

let s = await open();
const ask = s.p.getByText("Choose a Music Folder", { exact: true });
check(await ask.waitFor().then(() => true, () => false), "a finished file without a Music Folder asks for one");
check(!(await s.count("folder")), "and Android's picker does not open by itself");
if (await ask.count()) await s.p.getByRole("button", { name: "Not Now" }).click();
await sleep(9000);
check(!(await s.count("folder")) && !(await ask.count()), `Not Now is the end of it: nothing opens in 9 s (picker ${await s.count("folder")} times)`);
await s.p.evaluate(() => { globalThis.choosing = true; location.hash = "#/settings"; });
await s.p.getByRole("button", { name: "Choose Folder" }).first().click();
await sleep(6000);
check((await s.count("take")) === 1, "a folder chosen later takes the file, once", String(await s.count("take")));
await s.close();

s = await open();
await s.p.evaluate(() => { globalThis.choosing = true; });
await s.p.getByRole("alertdialog").or(s.p.getByRole("dialog")).getByRole("button", { name: "Choose Folder" }).click();
await sleep(4000);
check((await s.count("take")) === 1 && (await s.count("folder")) === 1, "a folder chosen in the question takes the file at once");
await s.close();

s = await open({ broken: true });
await s.p.evaluate(() => { globalThis.choosing = true; });
await s.p.getByRole("alertdialog").or(s.p.getByRole("dialog")).getByRole("button", { name: "Choose Folder" }).click();
await sleep(11000);
const n = await s.count("take");
check(n >= 1 && n <= 2, `a file that cannot be saved is not tried every 2 s (${n} times in 11 s)`);
await s.close();
await browser.close();
finish();
