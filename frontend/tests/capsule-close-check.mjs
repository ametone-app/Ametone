// NTC-05: the capsule closes without a flash of its colour on the large box, and never shrinks past its mark.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/capsule-close-check.mjs   (a fresh `npm run build`)
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";

const { check, finish } = reporter();
const srv = await startBackend("capsule-close");
const browser = await (await loadPlaywright()).chromium.launch();
try {
  for (const [name, width, height] of [["phone", 390, 844], ["computer", 1280, 800]]) {
    const ctx = await newContext(browser, { viewport: { width, height }, serviceWorkers: "block" });
    const p = await ctx.newPage();
    await p.goto(`${srv.base}/#/library/all`);
    await p.locator(".going").waitFor({ state: "attached" });
    // The mark as it stands with something that needs you; React does not know, so the attributes stay as set here.
    const v = await p.evaluate(async () => {
      const g = document.querySelector(".going"), fill = g.querySelector(".going-fill"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
      g.style.setProperty("--going-h", "220px");
      g.style.setProperty("--going-fill", "100%");
      const run = async (attr) => {
        if (attr === "data-message") { g.style.setProperty("--msg-w", "260px"); g.style.setProperty("--msg-h", "44px"); }
        g.setAttribute("data-going", "library"); g.setAttribute("data-needs", "true"); g.setAttribute(attr, "true");
        await wait(900);
        g.removeAttribute(attr);
        const seen = [];
        for (const t0 = performance.now(); performance.now() - t0 < 800; ) { await new Promise(requestAnimationFrame); seen.push([g.offsetHeight, g.offsetWidth, +getComputedStyle(fill).opacity]); }
        return { flash: Math.max(0, ...seen.filter(([h]) => h > 16).map(([, , o]) => o)), low: Math.min(...seen.map(([h]) => h)), thin: Math.min(...seen.map(([, w]) => w)), end: seen.at(-1), steps: new Set(seen.map(([h]) => h)).size };
      };
      return { open: await run("data-open"), message: await run("data-message") };
    });
    for (const [what, r] of Object.entries(v)) {
      check(r.flash < 0.1, `${name}, ${what}: no colour on the large box (${r.flash.toFixed(2)})`);
      check(r.low >= 6 && r.thin >= 48, `${name}, ${what}: never smaller than its mark (${r.thin} x ${r.low})`);
      check(r.end.join() === "6,48,1", `${name}, ${what}: ends as the full mark (${r.end})`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await srv.stop();
}
finish();
