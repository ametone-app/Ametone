// LIB-10: the panel with the lists on a phone follows a swipe to the left and closes; a tap, a scroll, a short or turned
// swipe, one to the right, a held row and a second finger do not close it, and no swipe presses what lies under it.
// Usage: AMETONE_PYTHON=<python> [SHOTS=<folder>] node frontend/tests/lists-swipe-check.mjs
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("lists-swipe");
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 30);
await srv.upload({ id: "one", title: "One", audio: mp3 });
for (let i = 1; i < 25; i++) await srv.api("POST", "/playlists", { name: `List ${i}`, kind: "manual" });
const browser = await chromium.launch({ channel: "chromium", args: ["--mute-audio"] });
const ctx = await newContext(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block" });
await ctx.addInitScript((surface) => {
  localStorage.setItem("ametone.shared", "off");
  localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
  if (surface) localStorage.setItem("ametone.surface", surface);
}, process.env.SURFACE ?? "");
const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), lists = p.locator("[data-lists-panel]");
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
const touch = (type, ...at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
/** Through the points, `ms` between two; `hold` before it lets go. */
async function swipe(points, { ms = 16, hold = 0, let: go = true } = {}) {
  await touch("touchStart", points[0]);
  for (const pt of points.slice(1)) { await sleep(ms); await touch("touchMove", pt); }
  await sleep(hold);
  if (go) await touch("touchEnd");
}
const line = (x0, x1, y0, y1 = y0, n = 12) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
const left = () => lists.evaluate((e) => Math.round(e.getBoundingClientRect().x));
const gone = () => until(async () => !(await lists.count()), 1500);
const stays = async () => { await sleep(700); return (await lists.count()) === 1 && (await left()) === 0; };
const show = async () => { if (!(await lists.count())) await p.locator("[data-lists]:visible").first().tap(); await lists.waitFor(); await sleep(500); };
const shot = (name) => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, `lists-${name}.png`) });

await p.goto(`${srv.base}/#/library/favorites`);
await p.getByText("No favorites yet").waitFor();
check(!(await p.getByText("Clear Search and Filters").count()), "Favorites without a heart says so, and offers no filter to clear");
await shot("favorites");
const here = p.url();

await show();
await shot("open");
await swipe(line(250, 120, 150), { ms: 30, let: false });
const at = await left();
check(at < -100 && at > -135, `the panel follows the finger (${at} px)`);
await shot("halfway");
await sleep(200);
await touch("touchEnd");
check(await gone() && p.url() === here, "past a third of its width it goes, and the row under the finger is not pressed");
await show();
await Promise.all([touch("touchStart", [250, 150]), ...line(236, 170, 150, 154, 5).map((pt) => touch("touchMove", pt)), touch("touchEnd")]); // as fast as it can
check(await gone() && p.url() === here, "a quick, short swipe closes it");
await show();
await swipe(line(370, 200, 400), { ms: 14 });
check(await gone(), "a swipe that begins on the dark page beside it closes it too");
await p.locator("[data-lists]:visible").first().tap();
await sleep(90);
await swipe(line(200, 60, 300, 300, 8), { ms: 10 });
check(await gone(), "a swipe while it still slides in closes it");

await show();
await swipe(line(250, 190, 150), { ms: 40, hold: 200 });
check(await stays() && p.url() === here, "a short, slow swipe springs back and presses nothing");
await swipe([...line(250, 90, 150), ...line(90, 210, 150)], { ms: 14 });
check(await stays() && p.url() === here, "a finger that turns back leaves it open");
await swipe(line(100, 290, 150), { ms: 14 });
check(await stays() && p.url() === here, "a swipe to the right does nothing");
await swipe(line(200, 170, 700, 300), { ms: 14 });
check(await stays() && (await lists.locator("> div").first().evaluate((e) => e.scrollTop)) > 100, "a slanted scroll scrolls the lists and leaves it open");
await lists.locator("> div").first().evaluate((e) => { e.scrollTop = 0; });
await touch("touchStart", [250, 150]);
await touch("touchStart", [250, 150], [200, 500]);
for (const [x] of line(200, 60, 500)) { await sleep(14); await touch("touchMove", [250, 150], [x, 500]); }
await touch("touchEnd");
check(await stays() && p.url() === here, "a second finger does not move it");
await touch("touchStart", [150, 260]);
await sleep(700);
for (const [x] of line(150, 40, 260)) { await sleep(14); await touch("touchMove", [x, 260]); }
await touch("touchEnd");
await sleep(400);
check((await lists.count()) === 1 && (await left()) === 0 && (await p.getByRole("dialog").count()) === 2, "a row held for its menu opens the menu, and moving on closes nothing");
await p.goBack();
await sleep(600);
await show();
const seen = p.evaluate(() => new Promise((done) => {
  document.addEventListener("animationstart", (e) => { if (e.animationName === "drawer-out") done(true); }, true);
  setTimeout(() => done(false), 2500);
}));
await swipe(line(200, 196, 40, 43, 2), { ms: 20 }); // Browse, the first row
check(await seen && await gone() && !p.url().endsWith("/favorites"), "a tap that trembles still opens its list, and the panel slides out as before");
await p.goBack();
check(await until(async () => p.url() === here, 2000), "Back then leads to the page before, not into the closed panel");
await ctx.close();
await browser.close();
finish(() => srv.stop());
