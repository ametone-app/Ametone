// PHN-38: at a page's end only the content stretches and springs back; the background, the top bar and the player stay, and
// nothing happens after a fast flick, in the middle, on a slider, in a sheet or with reduced motion.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/stretch-check.mjs   (a fresh `npm run build`)
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone } from "./guard-lib.mjs";
import { PICTURES, givePicture, pictureShown } from "./picture-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("stretch");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 5);
await Promise.all(Array.from({ length: 16 }, (_, i) => srv.upload({ id: `st${i}`, title: `Song ${i}`, audio: mp3 })));
const browser = await chromium.launch({ args: ["--mute-audio"] });
async function open(reducedMotion) {
  const ctx = await newContext(browser, { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: "block", reducedMotion });
  await ctx.addInitScript(() => { localStorage.setItem("ametone.stretch", "on"); localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.backdrop", '{"look":"none"}'); });
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const drag = async (x, y, dy, steps = 10) => { await touch("touchStart", x, y); for (let i = 1; i <= steps; i++) { await touch("touchMove", x, y + (dy * i) / steps); await sleep(16); } await sleep(60); };
  const look = () => p.evaluate(() => { const m = document.getElementById("app-main"), page = m.querySelector("[data-page]:not([data-away])") ?? m, t = new DOMMatrix(getComputedStyle(page).transform); const box = (s) => document.querySelector(s)?.getBoundingClientRect(); const kid = m.querySelector("[data-page]:not([hidden])") ?? m.firstElementChild; return { by: t.d, bar: box("[data-pane=bar]").top, back: box(".backdrop")?.top ?? 0, first: kid.getBoundingClientRect().top, left: page.getAttribute("style") ?? "" }; });
  const to = (end) => p.evaluate((end) => { const m = document.getElementById("app-main"), s = getComputedStyle(m).overflowY === "auto" ? m : document.documentElement; s.scrollTo({ top: end === "bottom" ? s.scrollHeight : end === "middle" ? (s.scrollHeight - s.clientHeight) / 2 : 0, behavior: "instant" }); }, end);
  return { ctx, p, touch, drag, look, to };
}
const { ctx, p, touch, drag, look, to } = await open("no-preference");
for (const [name, at] of [["Settings", "settings"], ["the Library", "library/all"]]) {
  await p.goto(`${srv.base}/#/${at}`);
  await sleep(1500);
  for (const [end, dy] of [["bottom", -260], ["top", 260]]) {
    await to(end);
    await sleep(250);
    const rest = await look();
    await drag(8, 400, dy);
    const held = await look();
    check(held.by > 1.025 && held.by < 1.086 && held.bar === rest.bar && held.back === rest.back, `${name}, ${end}: the content gives (${((held.by - 1) * 100).toFixed(1)} %), top bar and background stay`);
    await touch("touchEnd");
    await sleep(130);
    const back = await look();
    await sleep(500);
    const done = await look();
    check(back.by < held.by && done.by === 1 && Math.abs(done.first - rest.first) < 1 && !/transform|transition/.test(done.left), `${name}, ${end}: let go, it springs back and leaves nothing behind`);
  }
  for (const [end, dir] of [["bottom", -1], ["top", 1]]) {
    await to(end);
    await p.evaluate((by) => { const m = document.getElementById("app-main"); (getComputedStyle(m).overflowY === "auto" ? m : document.documentElement).scrollBy({ top: by, behavior: "instant" }); }, dir * 450);
    await sleep(250);
    // Every frame of a fast flick to the end: the page never moves back and nothing gives.
    const seen = p.evaluate((dir) => new Promise((ok) => {
      const m = document.getElementById("app-main"), s = getComputedStyle(m).overflowY === "auto" ? m : document.scrollingElement, page = m.querySelector("[data-page]:not([data-away])"), out = [], t0 = performance.now();
      const f = (t) => { out.push([page.getBoundingClientRect().top, new DOMMatrix(getComputedStyle(page).transform).d, s.scrollTop, s.scrollHeight - s.clientHeight]); if (t - t0 < 1900) requestAnimationFrame(f); else ok({ frames: out.length, back: Math.max(0, ...out.slice(1).map((o, i) => (out[i][0] - o[0]) * dir)), gives: Math.max(...out.map((o) => Math.abs(o[1] - 1))), left: dir > 0 ? out.at(-1)[2] : out.at(-1)[3] - out.at(-1)[2] }); };
      requestAnimationFrame(f);
    }), dir);
    await touch("touchStart", 190, 400);
    for (let i = 1; i <= 5; i++) { await touch("touchMove", 190, 400 + dir * i * 55); await sleep(8); }
    await touch("touchEnd");
    const r = await seen;
    check(r.left < 2 && r.back < 0.6 && r.gives < 0.0005, `${name}, ${end}: a fast flick stops there without a push (${r.frames} frames, back ${r.back.toFixed(1)} px, gives ${(r.gives * 100).toFixed(2)} %, ${r.left.toFixed(0)} px left)`);
  }
  await to("middle");
  await sleep(250);
  await drag(8, 400, -60);
  check((await look()).by === 1, `${name}: in the middle it only scrolls`);
  await touch("touchEnd");
  await sleep(700);
}
await p.goto(`${srv.base}/#/settings`);
await sleep(900);
const slider = p.locator("main input[type=range]:visible").last();
await to("bottom");
await sleep(200);
if (await slider.count()) {
  await slider.evaluate((e) => e.scrollIntoView({ block: "center" }));
  const b = await slider.boundingBox();
  await drag(b.x + b.width / 2, b.y + b.height / 2, 0);
  check((await look()).by === 1, "a slider moves without it");
  await touch("touchEnd");
}
await p.goto(`${srv.base}/#/library/all`);
await sleep(900);
await to("top");
await p.getByRole("button", { name: "More actions for Song 3" }).first().tap();
await p.getByRole("dialog").waitFor();
await sleep(500);
await drag(190, 600, 40);
check((await look()).by === 1, "a sheet over the page does not stretch the page");
await touch("touchEnd");
await ctx.close();
// Over your own picture the boundary between its two parts goes with the toolbar, and the picture stands still.
{
  const s = await open("no-preference");
  await s.p.goto(`${srv.base}/#/library`);
  await sleep(700);
  await givePicture(s.p, PICTURES.split);
  await s.p.addInitScript(() => { localStorage.setItem("ametone.backdrop", '{"look":"image"}'); });
  await s.p.reload();
  await pictureShown(s.p);
  await sleep(900);
  const at = () => s.p.evaluate(() => { const o = document.querySelector(".ink-over"), c = o.querySelector("canvas")?.getBoundingClientRect(); return { gap: o.getBoundingClientRect().bottom - document.querySelector("[data-toolbar]").getBoundingClientRect().bottom, top: c?.top, left: c?.left, bar: document.querySelector("[data-toolbar]").getBoundingClientRect().bottom }; });
  const rest = await at();
  await s.drag(8, 400, 260);
  const held = await at();
  check(held.bar > rest.bar + 5 && Math.abs(held.gap - rest.gap) < 2 && held.top === 0 && held.left === 0, `over your own picture: the boundary goes with the toolbar, the picture stands still (${JSON.stringify([rest, held])})`);
  await s.touch("touchEnd");
  await sleep(700);
  check(Math.abs((await at()).gap - rest.gap) < 0.6, "and is back in its place after it");
  await s.ctx.close();
}
const r = await open("reduce");
await r.p.goto(`${srv.base}/#/settings`);
await sleep(1300);
await r.to("bottom");
await r.drag(8, 400, -260);
check((await r.look()).by === 1, "reduced motion: nothing stretches");
await browser.close();
finish(srv.stop);
