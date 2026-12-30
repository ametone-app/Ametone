// NTC-09: the five decisions in the capsule, one by one and together with work that goes on. Each button does what it says, closing
// answers nothing, an answer outlives a restart and is given once, and nothing on the page moves.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/notices-check.mjs <dir> [folder for screenshots]
import path from "node:path";
import { loadPlaywright, newContext, reporter, serveDir, sleep, startBackend, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright(), { check, finish } = reporter();
const site = await serveDir(process.argv[2]), shots = process.argv[3], app = await startBackend("notices");
const browser = await chromium.launch({ args: ["--mute-audio"] });
const cap = (p) => p.locator(".going"), line = (p, text) => p.locator("[data-going-line]").filter({ hasText: text });
const shot = (p, name) => shots && p.screenshot({ path: path.join(shots, `notice-${name}.png`) });
const openIt = async (p) => { await p.locator(".going-hit").click(); await p.getByRole("dialog", { name: "Going On" }).waitFor(); await sleep(450); };
const quiet = () => { localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")); localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.rain", "off"); };
/** Where everything on the page is; only what the capsule is not part of. */
const places = (p) => p.evaluate(() => JSON.stringify([...document.querySelectorAll("#app-main *")].filter((e) => e.checkVisibility()).slice(0, 250).map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.height)]; })) + scrollY + document.getElementById("app-main").scrollTop);

try {
  // On the phone: a new Music Folder, and one that cannot be read any more.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.addInitScript(quiet);
  await ctx.addInitScript(() => {
    const uri = "content://docs/tree/primary%3AMusic", file = (n) => ({ rel: `${n}.mp3`, name: `${n}.mp3`, uri: `${uri}/document/${n}`, title: `Song ${n}`, artist: "Tester", album: "", size: 1000 + n, modified: 17e11 + n * 9000, duration: 100 + n });
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      pickers: async () => ({ folder: !localStorage.getItem("no-picker"), open: true }),
      pickFolder: async () => { localStorage.setItem("picked", Number(localStorage.getItem("picked") ?? 0) + 1); if (localStorage.getItem("refuse")) return {}; localStorage.removeItem("lost"); return { uri, name: "Music", kept: true }; },
      access: async () => ({ read: !localStorage.getItem("lost"), write: true }),
      forget: async () => {}, scan: async () => ({ files: [1, 2, 3].map(file) }),
    } } };
  });
  const p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => { if (!/localStorage/.test(String(e))) errors.push(String(e)); });
  const doc = () => p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("ametone-phone"); r.onsuccess = () => { const g = r.result.transaction("kv").objectStore("kv").get("doc"); g.onsuccess = () => { r.result.close(); ok(g.result); }; }; }));
  const set = (k, v) => p.evaluate(([a, b]) => (b === null ? localStorage.removeItem(a) : localStorage.setItem(a, b)), [k, v]);
  const open = async (hash = "library") => { await p.goto("about:blank"); await p.goto(`${site}/#/${hash}`); await sleep(900); };
  const fresh = async () => {
    await open("settings");
    await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("ametone-phone"); r.onsuccess = () => { const tx = r.result.transaction("kv", "readwrite"); tx.objectStore("kv").clear(); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await open("settings");
    await p.getByRole("button", { name: "Choose Folder" }).first().click();
    await cap(p).getByText("3 Tracks Found", { exact: true }).waitFor();
  };
  await fresh();
  await sleep(500);
  await shot(p, "1-name");
  check(!(await p.getByText(/^Added/).count()), "a new folder: \"3 Tracks Found\" beside the mark, and nothing says they were added");
  await p.evaluate(() => { location.hash = "#/library/all"; });
  await until(async () => !(await cap(p).getAttribute("data-named").catch(() => null)));
  await sleep(400);
  const box = await cap(p).boundingBox(), before = await places(p);
  check(Math.round(box.width) === 48 && Math.round(box.height) === 6 && (await cap(p).getAttribute("data-needs")) === "true", `then only the amber mark (${Math.round(box.width)} x ${Math.round(box.height)})`);
  await openIt(p);
  await shot(p, "1-open");
  check(await line(p, '3 Tracks Found in "Music"').getByRole("button", { name: "Add" }).isVisible() && (await p.getByRole("button", { name: "Review Later" }).count()) === 1, "a press opens it with its three buttons, and it is nowhere else");
  const during = await places(p);
  await p.keyboard.press("Escape");
  await sleep(500);
  check(before === during && before === (await places(p)), "nothing on the page moves when it opens and closes");
  await open();
  await cap(p).getByText("3 Tracks Found", { exact: true }).waitFor();
  check((await doc()).folders[0].ask, "closed without an answer, it asks again after a restart");
  await openIt(p);
  await p.evaluate(() => { const b = [...document.querySelectorAll("[data-ask] button")].find((x) => x.textContent === "Add"); b.click(); b.click(); });
  await cap(p).getByText("Added 3 tracks").waitFor();
  await sleep(600);
  let d = await doc();
  check(!d.folders[0].ask && d.tracks.length === 3 && d.tracks.every((t) => t.resolved) && !(await p.locator("[data-ask]").count()), "Add takes all three, once, also with a double tap, and the capsule closes");
  await fresh();
  await openIt(p);
  await line(p, "3 Tracks Found").getByRole("button", { name: "Review Later" }).click();
  await until(() => p.evaluate(() => location.hash.includes("unresolved")));
  d = await doc();
  check(d.tracks.every((t) => t.held) && !d.folders[0].ask && !(await p.getByRole("dialog", { name: "Going On" }).count()), "Review Later: they are in Unresolved, which opens");
  await fresh();
  await openIt(p);
  await line(p, "3 Tracks Found").getByRole("button", { name: "Review", exact: true }).click();
  check(await until(() => p.evaluate(() => location.hash.includes("edit/"))), "Review opens the first in the editor");

  await fresh();
  await openIt(p);
  await p.getByRole("button", { name: "Add", exact: true }).click();
  await cap(p).getByText("Added 3 tracks").waitFor();
  await set("lost", "1"); await set("refuse", "1");
  await open();
  await cap(p).getByText("Folder Access Needed").waitFor();
  await openIt(p);
  await shot(p, "2-access");
  const again = p.getByRole("button", { name: "Allow Again" });
  await again.click();
  await sleep(500);
  check((await p.evaluate(() => localStorage.getItem("picked"))) > 0 && await again.isEnabled() && (await doc()).tracks.length === 3, "lost access: the picker left without a choice keeps the notice and every track");
  await set("refuse", null);
  await again.click();
  check(await until(async () => !(await p.locator("[data-ask]").count())), "access given: it goes by itself");
  await set("lost", "1"); await set("no-picker", "1");
  await open();
  await openIt(p);
  check(await p.getByRole("button", { name: "Allow Again" }).isDisabled() && /cannot be opened again here/.test(await p.locator("[data-ask]").innerText()), "without a folder picker the button is off and it says why");
  check(!errors.length, `phone: no page errors ${errors.slice(0, 2)}`);
  await ctx.close();

  // The others, from the server's answers. `patch` changes /config.
  const page = async (patch, { stats, phone = false, init } = {}) => {
    const c = await newContext(browser, phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
    await c.addInitScript(quiet);
    if (init) await c.addInitScript(init);
    await c.route("**/config", async (r) => { const j = await (await r.fetch()).json(); await r.fulfill({ json: patch(j) }); });
    if (stats) await c.route("**/stats?*", async (r) => { const j = await (await r.fetch()).json(); await r.fulfill({ json: { ...j, notice: stats } }); });
    const q = await c.newPage();
    q.setDefaultTimeout(8000);
    return q;
  };
  const cases = [["app-old", { api: 99 }, "Update This App"], ["server-old", { api: 0 }, "This Server Needs an Update"], ["owner-old", { owner_compat: "owner-old" }, "The Library Server Needs an Update"], ["owner-new", { owner_compat: "owner-new" }, "Update Ametone on This Computer"]];
  for (const [name, more, title] of cases) {
    const q = await page((j) => ({ ...j, ...more }), { phone: name === "server-old" });
    await q.goto(`${app.base}/#/library`);
    await cap(q).getByText("Update Needed").waitFor();
    await openIt(q);
    const l = line(q, title);
    await l.getByRole("button", { name: "Details" }).click();
    await sleep(500);
    await shot(q, `3-${name}`);
    const whole = await cap(q).evaluate((e) => e.clientHeight >= e.querySelector(".going-list").offsetHeight - 1);
    check((await l.innerText()).split("\n").length >= 4 && (await l.getByRole("button").count()) === 1 && whole, `${name}: "${title}", Details adds a line, and no button promises an update`);
    await q.context().close();
  }

  // Stats: both kinds, and OK remembered on this device; with another decision each folds up.
  const kept = { at: "2026-05-14T10:00:00", kept_as: "a-very-long-file-name-without-any-room-to-break-stats-14-may.json", restored: "2026-05-12" };
  for (const [notice, title] of [[kept, "Stats Restored from a Copy"], [{ ...kept, at: "2026-05-15T10:00:00", restored: null }, "Stats Started Over"]]) {
    const q = await page((j) => j, { stats: notice, phone: true });
    await q.goto(`${app.base}/#/stats`);
    await cap(q).getByText(notice.restored ? "Stats Restored" : "Stats Started Over", { exact: true }).first().waitFor();
    await openIt(q);
    await q.getByRole("button", { name: "Details" }).click();
    const l = line(q, title), wide = await l.evaluate((e) => e.scrollWidth <= e.clientWidth);
    await shot(q, `4-${notice.restored ? "restored" : "over"}`);
    check(/14 May|May 14|15 May|May 15/.test(await l.innerText()) && (await l.innerText()).includes(kept.kept_as) && wide, `${title}: the day, and the kept file under Details, inside the box`);
    await q.getByRole("button", { name: "Close" }).click();
    await sleep(500);
    check(await q.evaluate(() => localStorage.getItem("ametone.stats.notice")) === null, "closing does not count as OK");
    await openIt(q);
    await q.getByRole("button", { name: "OK" }).click();
    await until(async () => !(await q.locator("[data-ask]").count()));
    await q.reload();
    await sleep(2500);
    check(!(await q.locator("[data-ask]").count()) && !(await cap(q).getAttribute("data-needs")), "OK is remembered on this device");
    await q.context().close();
  }

  const desk = () => { globalThis.ametoneDesktop = { getLibrary: async () => ({ libraryDir: null }), chooseFolder: async () => { localStorage.setItem("chose", "1"); return null; }, setLibrary: async () => ({ libraryDir: null }) }; localStorage.setItem("ametone.setupAsked", "1"); };
  const bare = (j) => ({ ...j, library: { ...j.library, mode: "none" }, server_save_mode: false });
  let q = await page(bare, { init: desk });
  await q.goto(`${app.base}/#/import`);
  await cap(q).getByText("Set Up Your Library").first().waitFor();
  await openIt(q);
  await shot(q, "5-setup");
  await q.getByRole("button", { name: "Ametone Server" }).click();
  await q.getByRole("dialog", { name: /Connect to Your Server/ }).waitFor();
  check(!(await q.locator("[data-ask]").count()), "setting up the desktop app: Ametone Server opens the connect window, and the notice is away meanwhile");
  await q.keyboard.press("Escape");
  await sleep(700);
  await openIt(q);
  await q.getByRole("button", { name: "Folder on This Computer" }).click();
  await sleep(700);
  check(await q.evaluate(() => localStorage.getItem("chose")) === "1" && (await q.locator(".going[data-needs]").count()) === 1, "Folder on This Computer opens the picker; left without a choice, the notice stays");
  await openIt(q);
  await q.getByRole("button", { name: "Don't Show Again" }).click();
  await sleep(500);
  await q.reload();
  await sleep(1500);
  check(!(await q.locator("[data-ask]").count()), "Don't Show Again holds after a restart");
  await q.context().close();

  // Two decisions and work that goes on.
  q = await page((j) => ({ ...j, api: 99 }), { stats: kept, phone: true });
  await q.goto(`${app.base}/#/stats`);
  await cap(q).getByText("2 Items Need Attention").waitFor();
  await openIt(q);
  await shot(q, "6-several");
  const first = line(q, "Update This App"), second = line(q, "Stats Restored from a Copy");
  check(await first.getByRole("button", { name: "Details" }).isVisible() && !(await second.getByRole("button", { name: "OK" }).count()), "several: the most pressing is open, the other folded up");
  await second.getByRole("button").first().click();
  await q.waitForTimeout(200);
  check(await second.getByRole("button", { name: "OK" }).isVisible() && await first.getByRole("button", { name: "Details" }).isVisible(), "a press opens the other too, and closes nothing that is being read");
  await second.getByRole("button", { name: "OK" }).click();
  await until(async () => (await q.locator("[data-ask]").count()) === 1);
  check(await q.getByRole("dialog", { name: "Going On" }).isVisible() && await q.evaluate(() => document.querySelector(".going").contains(document.activeElement)), "after OK the list stays for what is left, and keeps the focus");
  await q.goBack().catch(() => {});
  await sleep(500);
  check(!(await q.locator(".going[data-open]").count()) && q.url().includes("#/stats"), "Back closes it and stays on the page");
  await q.context().close();
} catch (e) { check(false, String(e.stack).slice(0, 600)); }
await browser.close();
site.close?.();
finish(app.stop);
