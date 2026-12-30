// PLY-45, PLY-59: Play on the headphones or the lock screen counts as a press on the device that has the player, and a device that leaves Standalone
// is no longer controlled: one device sounds, both show it, also after a hand-over.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/media-play-check.mjs
import path from "node:path";
import { loadPlaywright, reporter, sleep, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const servers = [];
const stop = () => Promise.all(servers.map((s) => s.stop()));
process.on("uncaughtException", async (e) => { console.error(e); await stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });

async function home(label) {
  const srv = await startBackend(label);
  servers.push(srv);
  const mp3 = path.join(srv.dir, "a.mp3");
  tone(mp3, 240, 220);
  for (const t of ["Bravo", "Alpha"]) {
    await srv.upload({ id: t, title: t, audio: mp3 });
    await sleep(1100);
  }
  return srv;
}
/** A device with an id of its own, which it keeps when it is closed and opened again, as the apps do. */
async function device(id, alone = false) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript(([id, alone]) => {
    sessionStorage.setItem("ametone.device.tab", id);
    localStorage.setItem("ametone.device.name", id);
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    if (alone && !localStorage.getItem("set")) localStorage.setItem("ametone.separate", "1");
    localStorage.setItem("set", "1");
    const A = window.Audio, ms = navigator.mediaSession, on = ms.setActionHandler.bind(ms);
    window.__els = [];
    window.__keys = {};
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
    ms.setActionHandler = (a, fn) => { window.__keys[a] = fn; on(a, fn); };
  }, [id, alone]);
  return ctx;
}
async function open(srv, ctx) {
  const p = await ctx.newPage();
  await p.goto(`${srv.base}/#/library/all`);
  await p.getByText("Alpha", { exact: true }).first().waitFor();
  await sleep(1200);
  return p;
}
const panel = (p) => p.locator("[data-np-panel]");
const sounds = (p) => p.evaluate(() => window.__els.some((x) => !x.paused && x.currentTime > 0));
const tap = (p, t) => p.getByText(t, { exact: true }).first().click();
const headset = (p) => p.evaluate(() => window.__keys.play({ action: "play" }));
const showsPlaying = async (p) => (await panel(p).getByRole("button", { name: "Pause", exact: true }).count()) === 1;
const until = async (fn, ms) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(100)) if (await fn()) return true; return false; };
async function playOn(p, name) {
  await panel(p).getByRole("button", { name: /^(Play on another device|Playing on )/ }).click();
  await p.getByRole("menuitem").filter({ hasText: name }).first().click();
}
async function leaveStandalone(p) {
  await p.evaluate(() => { location.hash = "#/settings/playback"; });
  await p.getByRole("switch", { name: "Standalone" }).click();
  await p.evaluate(() => { location.hash = "#/library/all"; });
  await panel(p).waitFor();
}
/** `on` sounds alone, and both devices show it playing within a second and from then on. */
async function only(on, off, what) {
  check(await until(async () => (await sounds(on)) && !(await sounds(off)), 6000), `${what}: one device sounds`);
  let right = await until(async () => (await showsPlaying(on)) && (await showsPlaying(off)), 1000);
  for (let i = 0; i < 8; i++, await sleep(400)) right &&= (await showsPlaying(on)) && (await showsPlaying(off)) && !(await sounds(off));
  check(right, `${what}: both show it playing, and keep showing it`);
}

async function pickedUpAgain() {
  const srv = await home("media1"), pcs = await device("Computer", true);
  const phone = await open(srv, await device("Phone"));
  let pc = await open(srv, pcs);
  await tap(phone, "Alpha");
  await sleep(1500);
  await playOn(phone, "Computer");
  check(await until(async () => (await sounds(pc)) && !(await sounds(phone)) && /Controlling/i.test(await panel(phone).innerText()), 9000), "the phone controls the Standalone computer");
  await pc.close();
  check(await until(async () => !/Controlling/i.test(await panel(phone).innerText()), 70000), "the computer closed: control ends");
  await headset(phone);
  check(await until(() => sounds(phone), 4000), "Play on the headphones plays on the phone");
  pc = await open(srv, pcs);
  await sleep(1500);
  check((await sounds(phone)) && !/Controlling/i.test(await panel(phone).innerText()), "the computer is back: the phone keeps its own music");
  await leaveStandalone(pc);
  await until(() => showsPlaying(pc), 5000);
  check(await showsPlaying(pc), "Standalone off: the computer shows the phone's music playing");
  await playOn(pc, "Computer");
  await only(pc, phone, "This Device on the computer");
}
async function otherPlays() {
  const srv = await home("media2"), phone = await open(srv, await device("Phone")), pc = await open(srv, await device("Computer"));
  await tap(phone, "Alpha");
  await sleep(2000);
  await tap(pc, "Bravo");
  await only(phone, pc, "a track pressed on the computer plays on the phone");
  await playOn(pc, "Computer");
  await only(pc, phone, "This Device on the computer");
  await headset(phone);
  await only(pc, phone, "Play on the phone's headphones, while the computer plays");
  await playOn(phone, "Phone");
  await only(phone, pc, "This Device on the phone");
  check(/Bravo/.test(await panel(phone).innerText()) && await phone.evaluate(() => window.__els[0].currentTime > 3), "it goes on with the computer's song, from its place");
}
async function leaves() {
  const srv = await home("media3"), phone = await open(srv, await device("Phone")), pc = await open(srv, await device("Computer", true));
  await tap(phone, "Alpha");
  await sleep(1500);
  await playOn(phone, "Computer");
  await until(async () => (await sounds(pc)) && /Controlling/i.test(await panel(phone).innerText()), 9000);
  await leaveStandalone(pc);
  check(await until(async () => !/Controlling/i.test(await panel(phone).innerText()), 3000), "the controlled computer leaves Standalone: control ends at once");
  await only(pc, phone, "after it");
  await playOn(phone, "Phone");
  await only(phone, pc, "This Device on the phone");
}
await Promise.all([pickedUpAgain(), otherPlays(), leaves()]);
await browser.close();
finish(stop);
