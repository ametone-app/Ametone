// PLY-73: the same music on several devices. Boxes in Play On, both sound at the same place through Next, a jump, Pause and
// Play, one that leads can be taken out, one press goes back to one device, a listen counts once, and a slow clock.
// With an app build also a phone that leads: its song moves to the shared output, where a Bluetooth delay counts.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/play-together-check.mjs [app build]
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { loadPlaywright, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium, devices } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("together");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 120, 220);
for (const t of ["Charlie", "Bravo", "Alpha"]) {
  await srv.upload({ id: t, title: t, audio: mp3 });
  await sleep(1100); // the newest is first in the list
}
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
async function open(name, { old = false, late = false } = {}) {
  const p = await (await browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: "block" })).newPage();
  p.on("pageerror", (e) => check(false, `${name}: page error: ${e.message}`));
  await p.addInitScript(([name, old, late]) => {
    localStorage.setItem("ametone.device.name", name);
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    const A = window.Audio, E = window.EventSource;
    window.__els = [];
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
    if (old) window.EventSource = class extends E { constructor(url) { super(url.replace("&together=1", "")); } };
    // The first places it hears of are 4 s behind, as when the leading device loads its song again.
    if (late) window.EventSource = class extends E {
      addEventListener(type, fn, ...rest) {
        let until = 0;
        super.addEventListener(type, type !== "beat" ? fn : (e) => {
          const b = JSON.parse(e.data);
          if (b.playing && !until) until = performance.now() + 1500;
          fn(b.playing && performance.now() < until ? { data: JSON.stringify({ ...b, pos: b.pos - 4.2, sure: false }) } : e);
        }, ...rest);
      }
    };
  }, [name, old, late]);
  await p.goto(`${srv.base}/#/library/all`);
  await p.getByText("Alpha", { exact: true }).first().waitFor();
  await sleep(700);
  await p.mouse.click(700, 5);
  return p;
}
const panel = (p) => p.locator("[data-np-panel]");
const press = (p, name) => panel(p).getByRole("button", { name, exact: true }).click();
/** What is heard on a page: the place, or null. Its own silent start does not count. */
const heard = (p) => p.evaluate(() => { const e = window.__els.find((x) => !x.paused && x.volume > 0.5); return e ? { t: e.currentTime, at: performance.timeOrigin + performance.now() } : null; });
const playing = (p) => until(async () => !!(await heard(p)), 12_000);
const silent = (p) => until(async () => !(await heard(p)), 4000);
const apart = async (a, b) => { const [x, y] = await Promise.all([heard(a), heard(b)]); return x && y ? Math.abs((x.t - y.t) - (x.at - y.at) / 1000) : 9; };
/** They come together within this time (headless clocks waver, so 60 ms count as together). */
const together = (a, b) => until(async () => (await apart(a, b)) < 0.06, 12_000);
const title = (p, t) => until(async () => (await panel(p).innerText()).includes(t), 6000);
const menu = (p) => panel(p).getByRole("button", { name: /^(Play on another device|Playing on )/ }).click();
const box = (p, t) => p.getByRole("menuitemcheckbox").filter({ hasText: t });
const ticked = (p, t) => until(async () => (await box(p, t).getAttribute("aria-checked")) === "true", 5000);
const seek = (p, t) => p.evaluate((t) => { window.__els.find((x) => !x.paused && x.volume > 0.5).currentTime = t; }, t);

const a = await open("Desk"), b = await open("Kitchen"), old = await open("Hallway", { old: true });
await a.locator("[data-row-main]").filter({ hasText: "Alpha" }).first().click();
await playing(a);
await seek(a, 40); // an MP3 jumped in is only roughly at its place: it is loaded again in the exact form
await menu(a);
await a.getByRole("menuitem").filter({ hasText: "Several Devices" }).click();
check(await ticked(a, "Desk") && (await box(a, "Kitchen").getAttribute("aria-checked")) === "false", "Several Devices puts a box on every device, ticked where it plays");
check(await box(a, "Hallway").isDisabled() || (await box(a, "Hallway").getAttribute("aria-disabled")) === "true", "a device with an older app cannot be ticked");
await box(a, "Kitchen").click();
check(await ticked(a, "Kitchen"), "the list stays open, and the device is ticked");
await a.keyboard.press("Escape");
check(await playing(b) && await playing(a), "both sound");
check(await together(a, b), "at the same place of the song");
check(await title(a, "PLAYING ON 2 DEVICES") && await title(b, "PLAYING ON 2 DEVICES"), "the line over the title says so on both");
check((await a.evaluate(() => window.__els.find((x) => !x.paused).src)).includes("exact=1"), "the song jumped in before comes in the exact form");

await press(b, "Next");
check(await title(a, "Bravo") && await playing(b) && await together(a, b), "Next pressed on the second one: both play the next song together");
await seek(a, 60);
check(await until(async () => ((await heard(b))?.t ?? 0) > 59, 8000) && await together(a, b), "a jump on the first one takes the second along");
await press(b, "Pause");
check(await silent(a) && await silent(b), "Pause stops both");
await press(b, "Play");
check(await playing(a) && await playing(b) && await together(a, b), "Play starts both");
/** From now on a page notes when its own sound stops and starts, and at which place. */
const watch = (p) => p.evaluate(() => { const log = window.__log = []; let was = null; clearInterval(window.__w); window.__w = setInterval(() => { const e = window.__els.find((x) => !x.paused && !x.ended && x.volume > 0.5); const now = e?.src ?? null; if (now !== was) { log.push({ on: !!e, src: now, pos: e?.currentTime ?? 0, at: performance.timeOrigin + performance.now() }); was = now; } }, 4); });
const log = (p) => p.evaluate(() => window.__log);
await seek(a, 110);
await sleep(1500);
await together(a, b);
await Promise.all([watch(a), watch(b)]);
await until(async () => (await panel(a).innerText()).includes("Charlie"), 15_000);
await sleep(1200);
check(await title(b, "Charlie") && await playing(a) && await playing(b), "the next song by itself starts on both");
{
  const [x, y] = [await log(a), await log(b)], first = (l) => l.filter((e) => e.on).at(-1), gap = (l) => { const i = l.lastIndexOf(first(l)); return i && !l[i - 1].on ? l[i].at - l[i - 1].at : 0; };
  console.log(`   silent between the songs: ${Math.round(gap(x))} and ${Math.round(gap(y))} ms; first heard at ${first(x).pos.toFixed(2)} and ${first(y).pos.toFixed(2)} s`);
  check(gap(x) < 400 && gap(y) < 400 && first(y).pos < 0.3, "without a wait, and the second one hears it from its first moment");
  check(await apart(a, b) < 0.06 && await together(a, b), "at the same place from the start");
}

// A song picked by hand waits for nobody where it was pressed.
{
  const was = (await log(a)).at(-1).src;
  await watch(a);
  const t = await a.evaluate(() => performance.timeOrigin + performance.now());
  await a.locator("[data-row-main]").filter({ hasText: "Alpha" }).first().click();
  check(await until(async () => (await log(a)).some((e) => e.on && e.src !== was && !e.src.includes("exact=1")), 4000), "a song picked by hand plays as it is, without an exact copy");
  const took = (await log(a)).find((e) => e.on && e.src !== was)?.at - t;
  console.log(`   picked by hand: heard after ${Math.round(took)} ms`);
  check(took < 400, "and at once where it was pressed");
  const from = performance.now();
  check(await title(b, "Alpha") && await playing(b) && await together(a, b), "the other one comes in at the same place");
  console.log(`   the other one: with it after ${((performance.now() - from) / 1000).toFixed(1)} s`);
}
await seek(a, 30);
check(await until(async () => ((await heard(b))?.t ?? 0) > 29, 8000) && await together(a, b), "a jump in it takes the other one along");
for (let i = 0; i < 2; i++) { await press(a, "Next"); await sleep(1200); }
console.log("  ", (await panel(a).innerText()).split("\n").slice(0, 3).join(" | "));
check(await title(a, "Charlie") && await playing(b) && await together(a, b), "Next pressed twice: both are on the same song");

await menu(a);
await box(a, "Desk").click();
check(await until(async () => (await box(a, "Desk").getAttribute("aria-checked").catch(() => null)) !== "true", 8000) && await silent(a) && await playing(b), "the leading one taken out: the other plays on alone");
await a.keyboard.press("Escape");
await sleep(500);
await menu(b);
await b.getByRole("menuitem").filter({ hasText: "Several Devices" }).click();
await box(b, "Desk").click();
check(await playing(a) && await together(a, b), "ticked again, it plays along");
await b.getByRole("menuitem").filter({ hasText: "Several Devices" }).click();
check(await silent(a) && await playing(b), "Several Devices pressed again: one device plays");
check(await b.getByRole("menuitemcheckbox").count() === 0, "and the boxes are gone");
await b.keyboard.press("Escape");
const bravo = (await srv.api("GET", "/library")).items.find((t) => t.title === "Bravo");
check(bravo.listened > 5 && bravo.listened < 25, `a song heard on two devices counts once (${bravo.listened} s)`);

const join = async (lead, along) => srv.api("POST", "/playback/together", { device: await idOf(lead), with: [await idOf(along)] });
const idOf = (p) => p.evaluate(() => (sessionStorage.getItem("ametone.device.tab") ?? localStorage.getItem("ametone.device.tab")));
for (const p of [a, b, old]) await p.context().close();
// The clock's answers come slowly: nobody plans a start before the time is known.
for (const slow of ["the second", "the leading"]) {
  await srv.api("POST", "/playback/close", { device: "check" });
  const c = await open("Study Room"), d = await open("Bath");
  await (slow === "the second" ? d : c).route("**/playback/clock", async (r) => { try { await sleep(150); const answer = await r.fetch(); await sleep(150); await r.fulfill({ response: answer }); } catch { /* the page is closed */ } });
  await c.locator("[data-row-main]").filter({ hasText: "Alpha" }).first().click();
  await playing(c);
  await sleep(500);
  const most = d.evaluate(async () => { let m = 0; for (const end = performance.now() + 7000; performance.now() < end; await new Promise((r) => setTimeout(r, 20))) m = Math.max(m, ...window.__els.map((e) => e.currentTime)); return m; });
  await join(c, d);
  check(await playing(d) && await together(c, d), `the clock slow on ${slow} device: both play together`);
  const far = await most;
  check(far < 100, `the clock slow on ${slow} device: no jump to a wrong place (${Math.round(far)} s)`);
  await c.context().close();
  await d.context().close();
}

{
  await srv.api("POST", "/playback/close", { device: "check" });
  const c = await open("Study Room"), d = await open("Bath", { late: true });
  await c.locator("[data-row-main]").filter({ hasText: "Alpha" }).first().click();
  await playing(c);
  await seek(c, 20);
  await sleep(500);
  await join(c, d);
  check(await playing(d) && await together(c, d), "a wrong place at first: the second device sounds all the same");
  await c.context().close();
  await d.context().close();
}

const dir = process.argv[2];
let site;
if (dir) {
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
  site = http.createServer((q, r) => {
    const f = path.join(dir, q.url.split("?")[0] === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]));
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise((r) => site.listen(0, "127.0.0.1", r));
  await srv.api("POST", "/playback/close", { device: "check" });
  const d = await open("Bath"), ctx = await browser.newContext({ ...devices["Pixel 7"], serviceWorkers: "block" });
  await ctx.addInitScript((base) => {
    localStorage.setItem("ametone.server", JSON.stringify({ base, token: "", mediaKey: "", addresses: [base] }));
    localStorage.setItem("ametone.device.name", "Phone");
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    const A = window.Audio;
    window.__els = [];
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
  }, srv.base);
  const c = await ctx.newPage();
  await c.goto(`http://127.0.0.1:${site.address().port}/#/library/all`);
  await c.locator("[data-row-main]").filter({ hasText: "Alpha" }).first().click();
  check(await playing(c), "a phone plays");
  const src = () => c.evaluate(() => { const e = window.__els.find((x) => !x.paused); return e ? `${e.src} ${e.crossOrigin}` : ""; });
  await sleep(500);
  await join(c, d);
  check(await playing(d) && await until(async () => (await apart(c, d)) < 0.1, 12_000), "another device joins it"); // their outputs differ
  check(await until(async () => /exact=1.* anonymous/.test(await src()), 5000), "the song that played before is on the shared output now");
}
await browser.close();
site?.close();
finish(() => srv.stop());
