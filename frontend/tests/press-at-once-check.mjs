// PLY-52: a press on a track or a player button shows at once with the server 150 ms away, whoever plays; the sound follows
// from the track's beginning, two devices never sound together, and pressed on both at once one of them wins.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/press-at-once-check.mjs
import path from "node:path";
import { faultyProxy, loadPlaywright, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const pw = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("at-once");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 240, 220);
for (const [i, t] of ["Echo", "Delta", "Charlie", "Bravo", "Alpha"].entries()) {
  await srv.upload({ id: `once${i}`, title: t, audio: mp3 });
  await sleep(1100); // the newest is first in the list
}
const browser = await pw.chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const LIMIT = 100, AWAY = 150;

async function device({ width = 1280, alone = false } = {}) {
  const net = await faultyProxy(srv.base);
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block", hasTouch: width < 600, isMobile: width < 600 });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  await p.addInitScript((alone) => {
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    if (alone) localStorage.setItem("ametone.separate", "1");
    const A = window.Audio;
    window.__els = [];
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
    // When this device can be heard, and where in the track it first was.
    window.__heard = [];
    setInterval(() => { const x = window.__els.find((e) => !e.paused && e.volume > 0.02 && e.readyState >= 3 && e.currentTime > 0); window.__heard.push([Date.now(), x ? x.currentTime : null]); }, 10);
  }, alone);
  await p.goto(`${net.base}/#/library/all`);
  await p.getByText("Alpha", { exact: true }).first().waitFor();
  await until(() => p.evaluate(() => ["stats", "settings"].every((v) => document.querySelector(`[data-page=${v}]`)?.childElementCount)), 12000); // built ahead
  await sleep(800);
  net.delay = AWAY;
  return p;
}
const heard = (p) => p.evaluate(() => (window.__heard.at(-1)?.[1] ?? null) !== null);
const bar = "[data-np-panel] [data-pane=player], .island";
const shows = (p, t) => p.evaluate(([bar, t]) => [...document.querySelectorAll(bar)].some((e) => e.offsetWidth && e.innerText.includes(t)), [bar, t]);
/** Press, and wait (by frames) until the player shows `title` and the button says that it plays (or not). */
const press = (p, what, title, playing = true) => p.evaluate(async ([bar, what, title, playing]) => {
  const players = () => [...document.querySelectorAll(bar)].filter((e) => e.offsetWidth);
  const el = what.row ? [...document.querySelectorAll("[data-row-main]")].find((e) => e.innerText.includes(what.row)) : players().map((b) => b.querySelector(`button[aria-label="${what.button}"]`)).find(Boolean);
  window.__heard.length = 0;
  const t0 = performance.now();
  window.__pressed = Date.now();
  el.click();
  for (;;) {
    await new Promise(requestAnimationFrame);
    if (players().some((b) => b.innerText.includes(title) && b.querySelector(`button[aria-label="${playing ? "Pause" : "Play"}"]`))) return Math.round(performance.now() - t0);
    if (performance.now() - t0 > 4000) return 4000;
  }
}, [bar, what, title, playing]);
const from = (p) => p.evaluate(() => window.__heard.find((x) => x[1] !== null)?.[1] ?? null);
const good = (ms, what) => check(ms <= LIMIT, `${what}: on screen after ${ms} ms`);
/** For how long both could be heard since the press on `p`. */
const both = async (p, q) => {
  const [a, b, t] = [await p.evaluate(() => window.__heard), await q.evaluate(() => window.__heard), await p.evaluate(() => window.__pressed)];
  return 10 * a.filter(([at, x]) => x !== null && at >= t && b.some(([bt, y]) => y !== null && Math.abs(bt - at) < 6)).length;
};

const desk = await device(), other = await device();
good(await press(desk, { row: "Alpha" }, "Alpha"), "nothing has played yet, a track");
check(await until(() => heard(desk), 4000) && (await from(desk)) < 0.25, `and it is heard from its beginning (${await from(desk)})`);
await until(() => shows(other, "Alpha"), 4000);
good(await press(desk, { row: "Bravo" }, "Bravo"), "this device plays, a track");
good(await press(desk, { button: "Pause" }, "Bravo", false), "this device plays, Pause");
good(await press(desk, { button: "Play" }, "Bravo"), "this device paused, Play");
await until(() => shows(other, "Bravo"), 4000);
await sleep(600);
// Pressed again before the server has answered: both presses count, at once.
good(await press(other, { row: "Alpha" }, "Alpha"), "the other device plays, a track");
good(await press(other, { button: "Pause" }, "Alpha", false), "and Pause right after it");
await sleep(1500);
check(!(await heard(other)) && !(await heard(desk)) && (await shows(desk, "Alpha")), "it stays paused, and nothing sounds");
good(await press(other, { button: "Play" }, "Alpha"), "Play");
check(await until(async () => (await heard(desk)) && !(await heard(other)), 3000), "and it sounds where the player is (PLY-21)");
await press(desk, { row: "Bravo" }, "Bravo");
await until(() => heard(desk), 4000);
await sleep(800);
// Whoever presses, the sound stays on the device that has the player.
for (const [what, title, name] of [[{ row: "Delta" }, "Delta", "a track"], [{ button: "Next" }, "Echo", "Next"]]) {
  const [a, b] = title === "Delta" ? [other, desk] : [desk, other];
  good(await press(a, what, title), `the other device plays, ${name}`);
  check(await until(async () => (await heard(desk)) && !(await heard(other)), 4000), "the sound stays where it is and the other one is silent");
  if (a === desk) check((await from(a)) < 0.25, `from the track's beginning (${await from(a)})`);
  await sleep(500);
  const ms = await both(a, b);
  check(ms <= 600, `never both for long (${ms} ms)`);
  check(await until(() => shows(b, title), 3000), "and shows it");
  await sleep(500);
}
// Pause where the other plays: it is paused here, and there.
good(await press(other, { button: "Pause" }, "Echo", false), "the other device plays, Pause");
check(await until(async () => !(await heard(desk)) && !(await heard(other)), 4000), "and nothing sounds any more");
good(await press(desk, { button: "Play" }, "Echo"), "paused on the other device, Play");
await until(() => heard(desk), 4000);
await sleep(600);
// Both at the same moment.
await Promise.all([press(desk, { row: "Alpha" }, "Alpha"), press(other, { row: "Charlie" }, "Charlie")]);
await sleep(3000);
const [a, b] = [await heard(desk), await heard(other)], won = (await shows(desk, "Alpha")) ? "Alpha" : "Charlie";
check(a !== b, `both pressed at once: one of them plays (${a ? "the first" : b ? "the second" : "none"})`);
check((await shows(desk, won)) && (await shows(other, won)), "and both show the same track");
// A device that has just opened.
const last = a ? other : desk;
await last.context().close();
const far = await device();
await sleep(500);
const st = await press(far, { row: "Bravo" }, "Bravo");
good(st, "once more from a new device");
await until(() => heard(far), 4000);
await far.context().close();
await (a ? desk : other).context().close();
// A Standalone device, controlled from here.
const tv = await device({ alone: true }), ph = await device();
await press(ph, { row: "Alpha" }, "Alpha");
await until(() => heard(ph), 4000);
await ph.locator(bar).getByRole("button", { name: /^(Play on another device|Playing on )/ }).first().click();
await ph.getByRole("menuitem").filter({ hasText: "Standalone" }).click();
await until(() => heard(tv), 6000);
await sleep(1500);
good(await press(ph, { row: "Charlie" }, "Charlie"), "another device controlled, a track");
await until(() => shows(tv, "Charlie"), 4000);
await sleep(1200);
good(await press(ph, { button: "Next" }, "Delta"), "another device controlled, Next");
check(await until(() => shows(tv, "Delta"), 4000), "and it plays there");
check(!(await heard(ph)), "nothing sounds here");
await browser.close();
await srv.stop();
finish();
