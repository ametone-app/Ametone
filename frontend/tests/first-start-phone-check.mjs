// PHN-02: the Android app's first start: one page, once, with On This Phone, On Your Server and Look Around First; a song or link
// opened with the app comes first. SET-61: the Privacy window at the end of Settings.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/first-start-phone-check.mjs <dir> [folder for screenshots]
import path from "node:path";
import { loadPlaywright, reporter, serveDir, sleep } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const [dir, shots] = process.argv.slice(2);
const site = await serveDir(dir);
const browser = await chromium.launch({ args: ["--mute-audio"] });
const file = { uri: "content://f/1", rel: "One.mp3", name: "One.mp3", size: 100, modified: 1, title: "Song One", artists: ["Ann"], duration: 100 };

async function start({ size = { width: 390, height: 844 }, pickers = { folder: true, open: true, save: true, get: true }, hash = "#/library", old = false, pick = true, music = true } = {}) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: size.width < 700 });
  await ctx.addInitScript(([pickers, pick, old, file]) => {
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    if (old) localStorage.setItem("ametone.started", "1");
    if (!pickers.folder) globalThis.ametoneTv = true;
    globalThis.pick = pick;
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      access: async () => ({ read: true, write: true }), pickers: async () => pickers, forget: async () => {},
      pickFolder: async () => (globalThis.pick ? { uri: "content://f", name: "Music" } : { uri: null }),
      scan: async () => ({ files: file ? [file] : [] }), audioAccess: async () => ({ granted: false }), listAudio: async () => ({ files: [] }),
    } } };
  }, [pickers, pick, old, music ? file : null]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  await p.goto(`${site}/${hash}`);
  await sleep(1500);
  return { ctx, p, title: p.getByRole("heading", { name: "Welcome to Ametone" }) };
}
const shot = (p, name) => shots && p.screenshot({ path: path.join(shots, `${name}.png`) });

let s = await start();
check(await s.title.isVisible() && (await s.p.locator("[data-topbar]").count()) === 0, "a fresh install opens on the first page, without the tabs");
await shot(s.p, "welcome");
await s.p.getByRole("button", { name: /^On Your Server/ }).click();
check(await s.p.getByLabel("Server Address").isVisible(), "On Your Server leads to the server's address");
await s.p.goBack();
await s.title.waitFor();
await s.p.evaluate(() => { globalThis.pick = false; });
await s.p.getByRole("button", { name: /^On This Phone/ }).click();
await sleep(800);
check(await s.title.isVisible() && await s.p.getByRole("button", { name: /^On This Phone/ }).isEnabled(), "Back, and a folder not chosen, stay on the page");
await s.p.evaluate(() => { globalThis.pick = true; });
await s.p.getByRole("button", { name: /^On This Phone/ }).click();
check(await s.p.locator("[data-topbar]").waitFor().then(() => true, () => false) && !(await s.title.count()), "a chosen folder opens the Library");
await s.p.reload();
await sleep(1500);
check(!(await s.title.count()), "the next start does not show it");
await s.ctx.close();

s = await start();
await s.p.getByRole("button", { name: "Look Around First" }).click();
check(await s.p.getByRole("button", { name: "Choose Music Folder" }).waitFor().then(() => true, () => false), "Look Around First opens the empty Library with its two choices");
await s.p.reload();
await sleep(1500);
check(!(await s.title.count()) && await s.p.getByRole("button", { name: "Choose Music Folder" }).isVisible(), "also at the next start");
await s.p.goto(`${site}/#/settings`);
await s.p.getByRole("button", { name: "Privacy" }).click();
const box = s.p.getByRole("dialog", { name: "Privacy" });
await box.waitFor();
await sleep(400);
const text = await box.innerText();
check(["Ametone collects nothing", "On the way", "Other services", "Backup"].every((t) => text.includes(t)), "Privacy opens its window, with Backup in the app");
check(await box.evaluate((e) => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().bottom <= innerHeight + 1), "it fits the phone");
await shot(s.p, "privacy");
await s.p.keyboard.press("Escape");
await box.waitFor({ state: "detached" });
await s.ctx.close();

// LIB-86: a folder without music: it is not asked for again, and Browse keeps its tabs.
s = await start({ music: false });
await s.p.getByRole("button", { name: /^On This Phone/ }).click();
check(await s.p.getByText('No music in "Music" yet').waitFor().then(() => true, () => false), "an empty folder is named");
check(!(await s.p.getByRole("button", { name: "Choose Music Folder" }).count()) && await s.p.getByRole("button", { name: "Import Files" }).isVisible() && await s.p.getByRole("button", { name: "Connect to a Server" }).isVisible(), "Import Files and Connect to a Server, no second folder");
check(await s.p.getByText("Albums", { exact: true }).isVisible() && !(await s.p.getByText("Nothing to group yet").count()), "Browse keeps its tabs, with one message only");
await shot(s.p, "empty-folder");
await s.ctx.close();

s = await start({ old: true });
check(!(await s.title.count()), "an app that was used before does not show it");
await s.ctx.close();

s = await start({ hash: "#/import" });
check(!(await s.title.count()) && await s.p.locator("[data-topbar]").isVisible(), "a link shared to the app opens at once", `${await s.title.count()} ${(await s.p.locator("body").innerText()).slice(0, 200)}`);
await shot(s.p, "import");
await s.p.goto(`${site}/#/library`);
await sleep(600);
check(!(await s.title.count()), "and the page does not come after it");
await s.ctx.close();

s = await start({ size: { width: 960, height: 540 }, pickers: { folder: false, open: false, save: false, get: false } });
check(await s.p.getByRole("button", { name: /^On This Phone/ }).isDisabled() && await s.p.getByText("This device has no folder picker.").isVisible(), "a TV without a folder picker: greyed, with the reason");
await shot(s.p, "welcome-tv");
await s.p.keyboard.press("ArrowDown");
await sleep(300);
check(await s.p.evaluate(() => !!document.activeElement?.closest("button")), "  the remote reaches the choices");
await s.ctx.close();
for (const [w, h] of [[320, 568], [844, 390], [800, 1280]]) {
  s = await start({ size: { width: w, height: h } });
  const last = s.p.getByRole("button", { name: "Look Around First" });
  await last.scrollIntoViewIfNeeded();
  check(await s.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await last.isVisible(), `${w} × ${h}: everything can be reached`);
  await shot(s.p, `welcome-${w}`);
  await s.ctx.close();
}
await browser.close();
finish();
