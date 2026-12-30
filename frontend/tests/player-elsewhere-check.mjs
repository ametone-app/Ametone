// PLY-21: while a device has the player, every press on another one acts there: play, pause, a track, Next, Previous, the
// slider, Shuffle, Repeat, Up Next, the sleep timer, the headset. Only when that device is gone does Play sound here.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/player-elsewhere-check.mjs
import path from "node:path";
import { loadPlaywright, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("elsewhere");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 240, 220);
for (const t of ["Only Here", "Echo", "Delta", "Charlie", "Bravo", "Alpha"]) {
  await srv.upload({ id: t.replace(" ", ""), title: t, audio: mp3 });
  await sleep(1100); // the newest is first in the list: Alpha to Echo
}
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
async function open(name, { old = false, deaf = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: "block" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => check(false, `${name}: page error: ${e.message}`));
  await p.addInitScript(([name, old, deaf]) => {
    localStorage.setItem("ametone.device.name", name);
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    const A = window.Audio, ms = navigator.mediaSession, on = ms.setActionHandler.bind(ms), E = window.EventSource;
    window.__els = [];
    window.__keys = {};
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
    ms.setActionHandler = (a, fn) => { window.__keys[a] = fn; on(a, fn); };
    // `old`: an app that does not take presses. `deaf`: asleep, while its connection still looks open.
    window.EventSource = class extends E {
      constructor(url) { super(old ? url.replace("controls=1", "") : url); }
      addEventListener(type, fn) { super.addEventListener(type, (e) => { if (!deaf || type !== "control") fn(e); }); }
    };
  }, [name, old, deaf]);
  // One track as if it were only on this phone (a negative id, as the app gives its own).
  if (name === "Phone") await p.route(/\/library(\?.*)?$/, async (r) => {
    const a = await r.fetch(), j = await a.json();
    for (const t of j.items ?? []) if (t.title === "Only Here") Object.assign(t, { id: -Math.abs(t.id), track_id: "ph1" });
    await r.fulfill({ json: j });
  });
  await p.goto(`${srv.base}/#/library/all`);
  await p.getByText("Alpha", { exact: true }).first().waitFor();
  await sleep(1000);
  return p;
}
const panel = (p) => p.locator("[data-np-panel]");
const tap = (p, t) => p.locator("[data-row-main]").filter({ hasText: t }).first().click();
const press = (p, name) => panel(p).getByRole("button", { name, exact: true }).click();
const sounds = (p) => p.evaluate(() => window.__els.some((x) => !x.paused && x.currentTime > 0));
const at = (p) => p.evaluate(() => (window.__els.find((x) => !x.paused) ?? window.__els.find((x) => x.currentTime))?.currentTime ?? 0);
const shows = async (p, t) => (await panel(p).innerText()).includes(t);
const pressed = async (p, name) => (await panel(p).getByRole("button", { name }).first().getAttribute("aria-pressed")) === "true";
const button = async (p, name) => (await panel(p).getByRole("button", { name, exact: true }).count()) === 1;
const key = (p, k, d = {}) => p.evaluate(([k, d]) => window.__keys[k]({ action: k, ...d }), [k, d]);
async function pick(p, name) {
  await panel(p).getByRole("button", { name: /^(Play on another device|Playing on )/ }).click();
  await p.getByRole("menuitem").filter({ hasText: name }).first().click();
}
/** Every change of what the player shows, to find something that flips back and forth. */
const watch = (p) => p.evaluate(() => {
  window.__log = [];
  let was = "";
  const look = () => {
    const el = document.querySelector("[data-np-panel]"), now = `${el?.querySelector("button[aria-label=Pause]") ? "playing" : "paused"} ${["Alpha", "Bravo", "Charlie", "Delta", "Echo"].find((t) => [...(el?.querySelectorAll("*") ?? [])].some((x) => x.childElementCount === 0 && x.textContent === t)) ?? ""}`;
    if (now !== was) window.__log.push(was = now);
    requestAnimationFrame(look);
  };
  look();
});
const log = (p) => p.evaluate(() => { const l = window.__log; window.__log = l.slice(-1); return l; });

let pc = await open("Computer"), phone = await open("Phone");
/** The computer sounds alone. */
const there = async (what, fn = () => true, ms = 4000) => check(await until(async () => (await sounds(pc)) && (await fn()), ms) && !(await sounds(phone)), what);
await tap(pc, "Alpha");
await sleep(2000);
await watch(phone);

await press(phone, "Pause");
check(await until(async () => !(await sounds(pc)), 3000), "Pause on the phone pauses the computer");
await sleep(800);
check((await log(phone)).length === 2, "and the phone's button changes once");
await press(phone, "Play");
await there("Play on the phone plays on the computer, not on the phone");
await sleep(800);
check((await log(phone)).length === 2, "and the phone's button changes once");

await press(phone, "Next");
await there("Next", async () => (await shows(pc, "Bravo")) && (await shows(phone, "Bravo")));
await sleep(1200);
let l = await log(phone);
check(l.length === 2 && l[1] === "playing Bravo", `Next: the phone goes from one song to the next (${l.join(", ")})`);
for (let i = 0; i < 2; i++) await press(phone, "Next");
await there("two quick presses of Next", async () => (await shows(pc, "Delta")) && (await shows(phone, "Delta")));
await press(phone, "Previous");
await there("Previous", async () => (await shows(pc, "Charlie")) && (await shows(phone, "Charlie")));

const slider = panel(phone).getByRole("slider", { name: "Seek" });
await slider.focus();
for (let i = 0; i < 4; i++) await phone.keyboard.press("PageUp");
await there("the slider", async () => (await at(pc)) > 100);
await press(phone, "Shuffle");
check(await until(async () => (await pressed(pc, "Shuffle")) && (await pressed(phone, "Shuffle")), 3000), "Shuffle");
await press(phone, "Shuffle");
check(await until(async () => !(await pressed(pc, "Shuffle")), 3000), "and off again");
await panel(phone).getByRole("button", { name: /^Repeat/ }).click();
check(await until(() => pressed(pc, /^Repeat/), 3000), "Repeat");
await tap(phone, "Echo");
await there("a track pressed on the phone", async () => (await shows(pc, "Echo")) && (await shows(phone, "Echo")));
await key(phone, "pause").catch(() => {});

await tap(pc, "Alpha");
await there("the computer's own controls keep working, and the phone shows it", () => shows(phone, "Alpha"));

await pick(phone, "This device");
check(await until(async () => (await sounds(phone)) && !(await sounds(pc)), 6000), "This Device in the list brings the music to the phone");
await press(pc, "Pause");
check(await until(async () => !(await sounds(phone)), 3000) && await button(phone, "Play"), "now the computer's Pause pauses the phone");
await pick(pc, "This device");
check(await until(async () => /This device/.test(await panel(pc).innerText()) || !(await sounds(phone)), 1000), "paused, it moves without a sound");
await sleep(1200);
await key(phone, "play");
await there("Play on the phone's headset plays on the computer");
await key(phone, "pause");
check(await until(async () => !(await sounds(pc)), 3000), "and its Pause pauses there");
await key(phone, "pause");
await sleep(700);
check(!(await sounds(pc)) && !(await sounds(phone)), "a second Pause changes nothing");

await panel(phone).getByRole("button", { name: /sleep/i }).first().click();
await phone.getByRole("menuitemradio").filter({ hasText: /15/ }).first().click();
await sleep(1200);
const ends = (p) => panel(p).getByRole("button", { name: /sleep/i }).first().evaluate((e) => `${e.getAttribute("aria-label")} ${e.textContent}`);
check(await ends(pc) === await ends(phone) && await ends(pc) !== "Sleep timer ", `the sleep timer is the computer's, and both show it (${await ends(pc)})`);

const taken = phone.waitForRequest((r) => r.url().endsWith("/playback/take"), { timeout: 3000 }).then(() => true, () => false);
await tap(phone, "Only Here"); // its file is not in this browser: that the phone asks for the player is the point
check(await taken, "a track that is only on the phone is played on the phone");
await sleep(2500);
await pick(pc, "This device");
await sleep(1500);
await tap(pc, "Bravo");
await there("the computer plays again", () => shows(phone, "Bravo"));
await press(phone, "Pause");
await until(async () => !(await sounds(pc)), 3000);
await pc.context().close();
check(await until(async () => { await sleep(2000); return (await srv.api("GET", "/playback/list")) && (await phone.evaluate(async () => !(document.querySelector("[data-np-panel]").textContent.includes("Playing on Computer")))); }, 45_000), "the computer is gone");
await press(phone, "Play");
check(await until(async () => (await sounds(phone)) && await shows(phone, "Bravo"), 4000), "then Play sounds on the phone, with the same song");
await phone.context().close();

for (const [name, how, ms, what] of [["Computer", { deaf: true }, 5000, "a computer that fell asleep unnoticed: Play sounds on the phone after a moment"], ["Computer", { old: true }, 4000, "an older app that takes no presses: as before, the press moves the music here"]]) {
  await srv.api("POST", "/playback/close", { device: "check" });
  pc = await open(name, how);
  phone = await open("Phone");
  await tap(pc, "Alpha");
  await sleep(1500);
  await press(pc, "Pause");
  await sleep(1000);
  const t0 = Date.now();
  await press(phone, "Play");
  check(await until(() => sounds(phone), ms) && !(await sounds(pc)) && await shows(phone, "Alpha"), `${what} (${Date.now() - t0} ms)`);
  await pc.context().close();
  await phone.context().close();
}
await browser.close();
finish(() => srv.stop());
