// PLY-73: the same music on several devices. Boxes in Play On, both sound at the same place through Next, a jump, Pause and
// Play, one that leads can be taken out, one press goes back to one device, and a listen counts once.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/play-together-check.mjs
import path from "node:path";
import { loadPlaywright, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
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
async function open(name, { old = false } = {}) {
  const p = await (await browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: "block" })).newPage();
  p.on("pageerror", (e) => check(false, `${name}: page error: ${e.message}`));
  await p.addInitScript(([name, old]) => {
    localStorage.setItem("ametone.device.name", name);
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    const A = window.Audio, E = window.EventSource;
    window.__els = [];
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
    if (old) window.EventSource = class extends E { constructor(url) { super(url.replace("&together=1", "")); } };
  }, [name, old]);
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
await seek(a, 116);
check(await title(b, "Charlie") && await playing(a) && await playing(b) && await together(a, b), "the next song by itself starts on both");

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
await browser.close();
finish(() => srv.stop());
