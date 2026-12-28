// VIS-53: a phone browser's address bar hides and comes back; no background moves, changes size or starts over.
// The bar is played: the visible height changes and the tallest one (lvh) does not, as in a phone's browser.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/address-bar-check.mjs
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("address-bar");
const browser = await chromium.launch({ args: ["--mute-audio"] });
const BAR = 56;

for (const look of ["fog", "aurora", "motes", "waves", "bars", "image"]) {
  const ctx = await newContext(browser, { viewport: { width: 390, height: 788 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await ctx.addInitScript(({ look, bar }) => {
    localStorage.setItem("ametone.shared", "off");
    localStorage.setItem("ametone.backdrop", JSON.stringify({ look }));
    localStorage.setItem("ametone.backdrop.thread", "page"); // its canvases can be read here
    const real = Object.getOwnPropertyDescriptor(window, "innerHeight").get;
    window.__bar = bar;
    Object.defineProperty(window, "innerHeight", { get: () => real.call(window) - window.__bar });
  }, { look, bar: BAR });
  const p = await ctx.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${srv.base}/#/library`);
  await p.locator(".backdrop").waitFor({ state: "attached" });
  if (look === "image") {
    await p.evaluate(async () => {
      const c = document.createElement("canvas"); c.width = 900; c.height = 600;
      const g = c.getContext("2d"); g.fillStyle = "#24507a"; g.fillRect(0, 0, 900, 600);
      window.__file = await new Promise((ok) => c.toBlob(ok, "image/jpeg"));
    });
    await p.goto(`${srv.base}/#/settings`);
    const input = p.locator('input[type=file][accept*="image"]').first();
    await input.waitFor({ state: "attached" });
    const bytes = await p.evaluate(async () => [...new Uint8Array(await window.__file.arrayBuffer())]);
    await input.setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from(bytes) });
    await p.locator(".image-bg").waitFor({ state: "attached" });
  }
  await sleep(1200);
  const state = () => p.evaluate(() => {
    const root = document.querySelector(".backdrop").getBoundingClientRect(), im = document.querySelector(".image-bg");
    return JSON.stringify({ tall: root.height, canvases: [...document.querySelectorAll(".backdrop canvas")].map((c) => { const r = c.getBoundingClientRect(); return [c.width, c.height, r.height]; }), image: im && [im.style.backgroundSize, im.style.backgroundPosition] });
  });
  const before = await state();
  // A canvas that starts over is set to its size again, even to the same one.
  await p.evaluate(() => {
    window.__set = 0;
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "height");
    Object.defineProperty(HTMLCanvasElement.prototype, "height", { ...d, set(v) { if (this.closest(".backdrop") && !this.classList.contains("image-read")) window.__set++; d.set.call(this, v); } });
  });
  const seen = new Set();
  for (const bar of [BAR / 2, 0, BAR / 2, BAR]) { await p.evaluate((b) => { window.__bar = b; dispatchEvent(new Event("resize")); }, bar); await sleep(300); seen.add(await state()); }
  check(seen.size === 1 && seen.has(before) && JSON.parse(before).tall === 788 && await p.evaluate(() => window.__set) === 0, `${look}: the background stands still (${before}, started over ${await p.evaluate(() => window.__set)} times)`);
  if (look === "fog") {
    await p.setViewportSize({ width: 788, height: 390 });
    await sleep(600);
    check(JSON.parse(await state()).tall === 390, "turned sideways it takes the new size");
  }
  check(!errors.length, `${look}: no errors ${errors.slice(0, 2)}`);
  await ctx.close();
}
finish(async () => { await browser.close(); await srv.stop(); });
