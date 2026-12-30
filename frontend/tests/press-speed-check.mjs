// VIS-51: every press is answered within 0.1 s, also with a large library. The main presses of every screen are timed with
// 1500 made-up tracks: from the press to the first frame with its answer, several times each, the middle one counts. At the
// phone's size the browser is slowed down, a rough stand-in for a phone, so the limit there is 0.2 s.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/press-speed-check.mjs [computer|phone]   (N=<tracks>, TIMES=<runs>,
// KEEP=1 stores the times as the ones to stay near, tests/press-times.json, SLOW=<how many times slower the phone's processor is, 4>, SKIP_LIMIT=1 only prints; run it with nothing else going on)
import fs from "node:fs";
import { loadPlaywright, reporter, sleep } from "./guard-lib.mjs";
import { longLibrary } from "./long-library.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const size = process.argv[2] ?? "computer", phone = size === "phone";
const N = Number(process.env.N ?? 1500), TIMES = Number(process.env.TIMES ?? 3), LIMIT = phone ? 200 : 100, SLOW = phone ? Number(process.env.SLOW ?? 4) : 1;
const KEPT = new URL("./press-times.json", import.meta.url);
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const { srv, ctx, p } = await longLibrary(browser, "press-speed", { phone, n: N });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const cdp = await ctx.newCDPSession(p);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: SLOW });
await p.addInitScript(() => {
  const seen = (e) => e && e.checkVisibility?.();
  window.T = {
    all: (q) => [...document.querySelectorAll(q)].filter(seen),
    btn: (name, last) => { const f = T.all("button, [role=tab], [role=switch]").filter((b) => (b.getAttribute("aria-label") ?? b.textContent.trim()) === name); return last ? f.at(-1) : f[0]; },
    tab: (name) => T.all("header a, header button").find((b) => b.textContent.trim() === name || b.getAttribute("aria-label") === name),
    group: (name) => T.all('[aria-label="Group by"] label').find((l) => l.textContent.trim() === name),
    fav: () => T.all('[data-pick-index="4"] button').find((b) => /avorite/.test(b.getAttribute("aria-label") ?? "")),
    row: (i) => T.all("[data-pick-index] [data-row-main]")[i],
    type: (el, text) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, text); el.dispatchEvent(new Event("input", { bubbles: true })); },
    click: (el, more = {}) => { for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup"]) el.dispatchEvent(new (t.startsWith("p") ? PointerEvent : MouseEvent)(t, { bubbles: true, cancelable: true, button: 0, pointerType: "mouse", ...more })); if (more.ctrlKey) el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...more })); else el.click(); },
    key: (k) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })),
    /** From the press to the end of the first frame in which `done` holds. */
    async time(press, done) {
      const go = (0, eval)(`(${press})`), ok = (0, eval)(`(${done})`), t = performance.now();
      go();
      const frame = () => new Promise((r) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }));
      do { await frame(); if (performance.now() - t > 8000) throw new Error("no answer"); } while (!ok());
      return performance.now() - t;
    },
  };
});

const times = {}, trouble = {};
/** The pause between presses is longer than the one in which the app drops a second press (VIS-52).
 *  `before` brings the page into place, `press` is timed until `done` holds, `after` puts it back. */
async function press(name, how, done, { before, after, wait = 450 } = {}) {
  if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) { if (process.env.ONLY && !after) await p.evaluate(`T.time(${JSON.stringify(String(how))}, ${JSON.stringify(String(done))})`).catch(() => {}); return; }
  for (let i = 0; i < (after || before ? TIMES : 1); i++) {
    try {
      if (before) { await p.evaluate(`(${before})()`); await sleep(wait); }
      (times[name] ??= []).push(await p.evaluate(([h, d]) => window.T.time(h, d), [String(how), String(done)]));
      await sleep(wait);
      if (after) { await p.evaluate(`(${after})()`); await sleep(wait); }
      if (i === TIMES - 1 || !(after || before)) console.log(`  ${name.padEnd(30)} ${times[name].map(Math.round).join(", ")} ms`);
    } catch (e) { trouble[name] = String(e.message ?? e).split("\n")[0].slice(0, 140); await p.keyboard.press("Escape"); return; }
  }
}
const go = (hash) => `() => { location.hash = "${hash}"; }`;
const rows = () => T.all("[data-pick-index]").length > 5;

await p.goto(`${srv.base}/#/library/all`);
await p.locator("[data-pick-index]").first().waitFor();
await sleep(4500);

await press("Browse: show as a grid", () => T.click(T.btn("Show as a grid")), () => !!T.btn("Show as a row"), { after: () => T.click(T.btn("Show as a row")) });
await press("Browse: show as a row", () => T.click(T.btn("Show as a row")), () => !!T.btn("Show as a grid"), { before: () => T.click(T.btn("Show as a grid")) });
await press("Browse: another group, row", () => T.click(T.group("Genres")), () => T.group("Genres").querySelector("input, [data-state=checked]") !== null, { after: () => T.click(T.group("Artists")) });
await press("Browse: another group, grid", () => T.click(T.group("Albums")), () => T.all("[data-flip]").some((c) => /^Album/.test(c.textContent.trim().replace(/^\d+/, ""))), { before: () => { if (T.btn("Show as a grid")) T.click(T.btn("Show as a grid")); }, after: () => T.click(T.group("Artists")) });
await p.evaluate(() => { const b = T.btn("Show as a row"); if (b) T.click(b); });
await sleep(600);
await press("Row: start selecting", () => T.click(T.row(2), { ctrlKey: true }), () => T.all('[data-pick-index][aria-selected="true"]').length === 1, { after: () => T.click(T.btn("Clear Selection")) });
await press("Row: one more", () => T.click(T.row(3)), () => T.all('[data-pick-index][aria-selected="true"]').length === 2, { before: () => T.click(T.row(2), { ctrlKey: true }), after: () => T.click(T.btn("Clear Selection")) });
await press("Row: stop selecting", () => T.click(T.btn("Clear Selection")), () => !T.all("[data-pick-index][aria-selected]").length, { before: () => T.click(T.row(2), { ctrlKey: true }) });
await press("Row: Favorite", () => T.click(T.fav()), () => T.fav().getAttribute("aria-pressed") !== window.was, { before: () => { window.was = T.fav().getAttribute("aria-pressed"); } });
await press("Row: its menu", () => T.click(T.all('[data-pick-index="1"] button[aria-haspopup]')[0]), () => T.all('[role=menu], [role=dialog]').length > 0, { after: () => { T.key("Escape"); if (T.btn("Close")) T.click(T.btn("Close")); }, wait: 500 });
await press("Row: play it", () => T.click(T.row(window.at = ((window.at ?? 0) + 1) % 5)), () => T.all(`[data-pick-index="${window.at}"]`)[0].innerHTML.includes("data-playing") || !!T.all(`[data-pick-index="${window.at}"] [aria-current]`).length || T.all(".island").length > 0, { before: () => {} });
await press("Search: one letter", () => T.type(T.all("#app-main input[type=search], #app-main input[placeholder*=earch]")[0], "Song 12"), () => T.row(0).textContent.includes("Song 12"), { after: () => T.type(T.all("#app-main input[type=search], #app-main input[placeholder*=earch]")[0], "") });
await press("Search: cleared", () => T.type(T.all("#app-main input[type=search], #app-main input[placeholder*=earch]")[0], ""), rows, { before: () => T.type(T.all("#app-main input[type=search], #app-main input[placeholder*=earch]")[0], "Song 1234") });
await press("Filter panel", () => T.click(T.btn("Filters")), () => T.btn("Filters").getAttribute("aria-expanded") === "true" || T.all("[role=dialog]").length > 0, { after: () => { if (T.btn("Filters")?.getAttribute("aria-expanded") === "true") T.click(T.btn("Filters")); else T.key("Escape"); }, wait: 500 });
await press("List: its numbers", () => T.click(T.all("[data-list-stats]")[0]), () => T.all("[data-last-days]").length > 0, { before: () => { location.hash = "#/library/favorites"; }, after: () => { T.key("Escape"); location.hash = "#/library/all"; }, wait: 600 });
if (phone) await press("The panel with the lists", () => T.click(T.all("[data-lists]")[0]), () => T.all("[data-lists-panel]").length > 0, { after: () => T.key("Escape"), wait: 600 });
await press("List: Favorites", go("#/library/favorites"), () => T.all("h1, h2").some((h) => /Favorites/.test(h.textContent)) && T.all("[data-pick-index]").length > 5, { after: go("#/library/all"), wait: 450 });
await press("List: back to Browse", go("#/library/all"), () => !!T.group("Genres") && T.all("[data-pick-index]").length > 5, { before: go("#/library/favorites"), wait: 450 });
await press("An artist's page", () => T.click(T.all("[data-flip] button, [data-flip]")[1]), () => /browse/.test(location.hash) && T.all("[data-pick-index]").length > 0 && !T.group("Genres"), { after: go("#/library/all"), wait: 450 });
for (const [name, hash, ready] of [["Import", "#/import", () => T.all('[aria-label="Files"]').length > 0], ["Study", "#/study", () => T.all("[role=timer]").length > 0], ["Stats", "#/stats", () => T.all("#app-main h2, #app-main [data-tiles]").length > 0], ["Settings", "#/settings", () => T.all('nav[aria-label="Settings sections"], [id^="settings-"]').length > 0]]) {
  await press(`Tab: ${name}`, go(hash), ready, { after: go("#/library/all"), wait: 450 });
}
await press("Tab: Library again", go("#/library/all"), rows, { before: go("#/settings"), wait: 450 });
await press("Full player: open", () => T.click(T.btn("Open Player") ?? T.btn("Open player") ?? T.all(".island button")[0]), () => T.all("[role=dialog]").length > 0, { after: () => { const b = T.btn("Minimize") ?? T.btn("Close"); if (b) T.click(b, {}); else T.key("Escape"); }, wait: 800 });
await p.evaluate(() => { location.hash = "#/settings/display"; });
await sleep(900);
await press("Settings: a switch", () => T.click(window.sw = T.all("#app-main [role=switch]")[0]), () => window.sw.getAttribute("aria-checked") !== window.was, { before: () => { window.was = T.all("#app-main [role=switch]")[0].getAttribute("aria-checked"); } });
await p.evaluate(() => { location.hash = "#/study"; });
await sleep(900);
await press("Study: start", () => T.click(T.btn("Start Session", true)), () => T.all("[data-study-full], [role=dialog]").length > 0, { after: () => { T.click(T.btn("Stop Session", true)); }, wait: 900 });

const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
console.log(`\n${N} tracks, ${size}${phone ? ` (${SLOW} times slower)` : ""}; the middle of ${TIMES}`);
for (const [name, why] of Object.entries(trouble)) console.log(`  ${name.padEnd(30)} not timed: ${why}`);
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(Object.fromEntries(Object.entries(times).map(([k, t]) => [k, Math.round(mid(t))])), null, 1));
if (process.env.KEEP) fs.writeFileSync(KEPT, `${JSON.stringify({ ...(fs.existsSync(KEPT) ? JSON.parse(fs.readFileSync(KEPT, "utf8")) : {}), [size]: Object.fromEntries(Object.entries(times).map(([k, t]) => [k, Math.round(mid(t))])) }, null, 1)}\n`);
if (!process.env.SKIP_LIMIT) {
  check(!Object.keys(trouble).length, "every press was found and answered");
  // Not slower than it was either: twice the kept time, or a little more where that is short, is a step back.
  const kept = fs.existsSync(KEPT) ? (JSON.parse(fs.readFileSync(KEPT, "utf8"))[size] ?? {}) : {}, most = (k) => Math.min(LIMIT, Math.max(k * 2, k + (phone ? 60 : 30)));
  for (const [name, t] of Object.entries(times)) {
    const at = Math.round(mid(t)), was = kept[name];
    check(at <= (was === undefined ? LIMIT : most(was)), `${name}: ${at} ms${was === undefined ? ", no kept time (KEEP=1)" : ` (kept: ${was})`}`);
  }
}
finish(async () => { await browser.close(); await srv.stop(); });
