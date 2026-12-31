// STA-04: the calendar of Stats is right from its first frame, also when the tab is opened again.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/stats-open-check.mjs   (AMETONE_UI_DIR=<build> for another build)
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("statsopen");
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 3);
await srv.upload({ id: "one", title: "One", artist: "Alex", audio: mp3 });
const browser = await chromium.launch({ args: ["--mute-audio"] });
for (const [width, weeks] of [[1600, 53], [390, 26]]) {
  const ctx = await newContext(browser, { viewport: { width, height: 850 }, serviceWorkers: "block" });
  const p = await ctx.newPage();
  await p.goto(`${srv.base}/#/library/all`);
  await p.waitForTimeout(1000);
  for (const round of [1, 2, 3]) {
    const seen = await p.evaluate(() => new Promise((done) => {
      const seen = new Set(), t0 = performance.now();
      const look = () => {
        for (const g of document.querySelectorAll('[role=grid][aria-label^="Minutes"]')) if (g.clientHeight) seen.add(g.querySelector("[role=row]").children.length);
        if (performance.now() - t0 < 1300) requestAnimationFrame(look); else done([...seen]);
      };
      requestAnimationFrame(look);
      location.hash = "#/stats";
    }));
    check(seen.join() === String(weeks), `${width} px, opened ${round}: ${weeks} weeks in every frame (${seen})`);
    await p.evaluate(() => { location.hash = "#/library/all"; });
    await p.waitForTimeout(400);
  }
  for (const cells of ["[role=gridcell]", "i[title*=':00: ']"]) {
    const [across, down] = await p.evaluate((sel) => {
      const r = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect()).filter((q) => q.width), a = r[0];
      return [r.find((q) => q.left > a.right && Math.abs(q.top - a.top) < 2).left - a.right, Math.min(...r.filter((q) => q.top > a.bottom && Math.abs(q.left - a.left) < 2).map((q) => q.top)) - a.bottom];
    }, cells);
    check(Math.abs(across - down) < 0.5, `${width} px, ${cells}: the gap is the same both ways (${across.toFixed(1)}, ${down.toFixed(1)})`);
  }
  await ctx.close();
}
await browser.close();
await srv.stop();
finish();
