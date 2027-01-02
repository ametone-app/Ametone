// PLY-65: Stop When Idle For. The page's clock is moved on, so hours pass in seconds.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/idle-stop-check.mjs [folder for screenshots]
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const out = process.argv[2];
const srv = await startBackend("idle");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 600, 220);
await srv.upload({ id: "id1", title: "Song", audio: mp3 });
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await newContext(browser, { viewport: { width: 1280, height: 860 }, serviceWorkers: "block" });
await ctx.addInitScript(() => {
  localStorage.setItem("ametone.shared", "off");
  window.ALL = []; const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (!ALL.includes(this)) ALL.push(this); return play.call(this); };
  const now = Date.now; window.AHEAD = 0; Date.now = () => now() + window.AHEAD; // hours pass at once
});
await ctx.route(/loficafe/, (r) => r.fulfill({ body: readFileSync(mp3), contentType: "audio/mpeg" }));
const p = await ctx.newPage();
p.setDefaultTimeout(9000);
const sound = () => p.evaluate(() => { const a = ALL.find((x) => !x.paused); return a ? a.volume : null; });
const at = () => p.evaluate(() => Math.max(...ALL.map((a) => a.currentTime)));
const ahead = (ms) => p.evaluate((ms) => { window.AHEAD += ms; }, ms);
const cover = () => p.evaluate(() => document.querySelector("[data-idle-cover]")?.dataset.idleCover ?? null);
const until = (want) => p.waitForFunction((w) => (document.querySelector("[data-idle-cover]")?.dataset.idleCover ?? null) === w, want).then(() => true, () => false);

await p.goto(`${srv.base}/#/settings`);
const row = p.getByRole("radiogroup", { name: "Stop when idle for" });
await row.waitFor();
check((await row.innerText()).replace(/\s+/g, " ") === "Off 1 h 2 h 3 h 4 h" && await row.getByRole("radio", { name: "Off" }).isChecked(), "Off at first, 1 to 4 hours to pick");
if (out) { await row.scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, "idle-setting.png") }); }
await row.locator("label", { hasText: "2 h" }).click();
await p.evaluate(() => { location.hash = "#/library/all"; });
await p.locator("[data-pick-index] [data-row-main]:visible").first().click();
await p.waitForFunction(() => ALL.some((a) => !a.paused && a.currentTime > 0));

await ahead(1.9 * 3600e3); await sleep(5600);
check(await cover() === null && await sound() === 1, "under two hours: nothing happens");
await p.mouse.move(300, 300); await p.mouse.move(320, 320);
await ahead(1.9 * 3600e3); await sleep(5600);
check(await cover() === null, "a mouse move started the count again");
await ahead(0.2 * 3600e3);
check(await until("fading"), "after two hours the page darkens");
await ahead(15e3); await sleep(500);
const mid = await sound(), dark = await p.evaluate(() => +getComputedStyle(document.querySelector("[data-idle-cover]")).opacity);
check(mid > 0.3 && mid < 0.6 && dark > 0.4 && dark < 0.7, `half way the sound is at ${mid?.toFixed(2)}, the page ${dark.toFixed(2)} dark`);
const where = await p.evaluate(() => location.hash);
await p.mouse.click(420, 27); // the Library tab's row: it must press nothing
await sleep(300);
check(await cover() === null && await sound() === 1 && await p.evaluate(() => location.hash) === where, "a touch brings both back and presses nothing");
await sleep(700);
await ahead(2.01 * 3600e3);
await until("fading");
await ahead(31e3);
check(await until("black"), "then the page is black");
const stopped = await at();
check(await sound() === null && stopped > 0 && await p.evaluate(() => ALL.every((a) => a.volume === 1)), "the music is paused at its place");
if (out) await p.screenshot({ path: path.join(out, "idle-black.png") });
await p.keyboard.press("Space"); await sleep(400);
check(await cover() === null && await sound() === null, "the first key only wakes the page");
await sleep(400);
await p.evaluate(() => document.activeElement?.blur());
await p.keyboard.press("Space"); await sleep(900);
check(await sound() !== null && await at() >= stopped - 0.5, "Play goes on from there");

// A station or a mix without a session stops too; a session keeps it off (STY-35).
for (const [kind, heard] of [["Radio", "a station"], ["Ambience", "a mix"]]) {
  const sounds = (want) => p.waitForFunction((w) => !!document.querySelector(".island[data-of=study] [aria-label=Pause]") === w, want).then(() => true, () => false);
  await p.evaluate(() => { location.hash = "#/study"; }); await sleep(500);
  const tile = p.getByRole("group", { name: "Sound", exact: true }).getByRole("button", { name: kind, exact: true });
  await tile.click(); await sounds(true); await sleep(1200);
  await ahead(1.9 * 3600e3); await sleep(5600);
  check(await cover() === null, `${heard}: under two hours nothing happens`);
  await ahead(0.2 * 3600e3);
  check(await until("fading"), `${heard}: after two hours the page darkens`);
  await ahead(15e3); await sleep(500);
  if (kind === "Radio") check(await sound() > 0.3 && await sound() < 0.6, `half way the station is at ${(await sound())?.toFixed(2)}`);
  await ahead(17e3);
  check(await until("black") && await sounds(false), `${heard}: then it is black and silent`);
  await p.keyboard.press("Space"); await sleep(900);
  check(await cover() === null && await sounds(false), `${heard}: the first key only wakes the page`);
  await tile.click();
  check(await sounds(true) && (kind !== "Radio" || await p.waitForFunction(() => ALL.find((a) => !a.paused)?.volume === 1).then(() => true, () => false)), `${heard}: pressed again it is back at full volume`);
}
await p.getByRole("button", { name: "Start Session", exact: true }).click(); await sleep(800);
await ahead(20 * 60e3); await sleep(5600);
check(await cover() === null, "a session is not darkened");
await browser.close();
finish(srv.stop);
