// PHN-44: the page works in a browser without the newest functions, and says so where it cannot. Without arguments a browser
// of today with those functions taken away; with binaries also real old ones: Playwright's Chromium 1005 (102, too old)
// and 1048 (111, the oldest that works), https://cdn.playwright.dev/builds/chromium/<n>/chromium-linux.zip.
// Usage: node frontend/tests/older-browser-check.mjs [<chrome binary>...]
import { loadPlaywright, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";
import path from "node:path";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const be = await startBackend("older");
const TRACKS = 120;
async function visit(name, browser, without) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript((gone) => {
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    localStorage.setItem("ametone.shared", "off");
    if (!gone) return;
    delete Element.prototype.checkVisibility; delete AbortSignal.any; delete AbortSignal.timeout; delete Array.prototype.toSorted;
  }, without);
  const p = await ctx.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => { if (m.type() === "error" && /TypeError|UI error/.test(m.text())) errors.push(m.text()); });
  await p.goto(`${be.base}/#/library`);
  const shown = () => p.locator("[data-row-main]").count();
  await until(shown);
  await sleep(700);
  const n = await shown();
  check(n > 5 && n < TRACKS - 20, `${name}: the list draws only what is near (${n} of ${TRACKS})`);
  await p.mouse.move(200, 600);
  for (let i = 0; i < 14; i++) { await p.mouse.wheel(0, 900); await sleep(80); }
  await sleep(400);
  const near = await p.evaluate(() => [...document.querySelectorAll("[data-row-main]")].filter((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 60; }).length);
  check(near > 4, `${name}: scrolled down there are rows (${near})`);
  await p.evaluate(() => { location.hash = "#/settings"; });
  const find = p.getByPlaceholder("Find a setting");
  await find.waitFor();
  await find.fill("crossfade");
  check(await until(() => p.getByRole("option", { name: /Crossfade/ }).or(p.getByRole("button", { name: /^Crossfade/ })).count(), 6000), `${name}: Find a Setting finds one`);
  for (const t of ["import", "study", "stats"]) { await p.evaluate((h) => { location.hash = `#/${h}`; }, t); await sleep(900); }
  const charts = await p.evaluate(() => { const e = document.createElement("i"); document.body.append(e); return [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => { e.style.background = `var(--color-chart-${i})`; return getComputedStyle(e).backgroundColor === "rgba(0, 0, 0, 0)"; }).length; });
  check(charts === 0, `${name}: every colour of the charts is there`);
  check(errors.length === 0, `${name}: no error on any tab ${errors.slice(0, 2).join(" | ").slice(0, 300)}`);
  await ctx.close();
}
try {
  const f = path.join(be.dir, "t.mp3");
  tone(f, 1);
  for (let i = 0; i < TRACKS; i++) await be.upload({ id: `older${i}`, title: `Song ${i}`, audio: f });
  const now = await chromium.launch({ args: ["--mute-audio"] });
  await visit("without the newest functions", now, true);
  await now.close();
  for (const exe of process.argv.slice(2)) {
    const b = await chromium.launch({ executablePath: exe, args: ["--mute-audio"] }), v = Number(b.version().split(".")[0]);
    if (v >= 111) await visit(`Chromium ${v}`, b, false);
    else {
      const p = await b.newPage();
      await p.goto(be.base);
      check(await until(() => p.evaluate(() => document.querySelector("h1")?.textContent === "This Browser Is Too Old"), 6000), `Chromium ${v}: the page says that the browser is too old`);
    }
    await b.close();
  }
} catch (e) {
  check(false, `stopped: ${String(e).slice(0, 400)}`);
}
await be.stop();
finish();
