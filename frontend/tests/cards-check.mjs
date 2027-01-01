// VIS-59: the cards of Import, its editor, Settings and Stats have one inset, one gap and one heading.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/cards-check.mjs [folder for screenshots]
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep } from "./guard-lib.mjs";
import { startDemo } from "./screens.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const out = process.argv[2], srv = await startDemo(), browser = await chromium.launch();
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const track = (await (await fetch(`${srv.base}/library`)).json()).items[0].id;
/** Not a card of the page's own row: pictures (stories), and Settings' index, which is a list. */
const OTHER = "aside, [aria-label='Your stories']";

for (const [name, size] of [["computer", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }], ["small phone", { width: 320, height: 640 }]]) {
  const phone = size.width < 768, ctx = await newContext(browser, { viewport: size, serviceWorkers: "block", hasTouch: phone, isMobile: phone }), p = await ctx.newPage();
  for (const at of ["import", `library/edit/${track}`, "settings", "stats"]) {
    await p.goto(`${srv.base}/#/${at}`);
    await p.locator("[data-cards] .bg-surface:visible").first().waitFor({ timeout: 15000 });
    await sleep(1200);
    const r = await p.evaluate((OTHER) => {
      const root = [...document.querySelectorAll("[data-cards]")].find((e) => e.checkVisibility());
      const cards = [...root.querySelectorAll(".bg-surface")].filter((e) => e.checkVisibility() && !e.parentElement.closest(".bg-surface") && !e.closest(OTHER)).map((e) => {
        const q = e.getBoundingClientRect(), b = e.querySelector("[class*=p-panel]") ?? e, s = getComputedStyle(b), h = e.querySelector("h2, h3");
        return { name: (e.getAttribute("aria-label") ?? h?.textContent ?? e.innerText).slice(0, 24), l: q.left, r: q.right, t: q.top, b: q.bottom, pad: [s.paddingLeft, s.paddingRight, s.paddingBottom].map(parseFloat), top: h && h.getBoundingClientRect().top - q.top, size: h && parseFloat(getComputedStyle(h).fontSize) };
      });
      const gaps = [];
      for (const a of cards) for (const c of cards) {
        if (a !== c && c.t >= a.b - 1 && c.t - a.b < 24 && a.l < c.r && c.l < a.r) gaps.push([a.name, c.name, +(c.t - a.b).toFixed(1)]);
        if (a !== c && c.l >= a.r - 1 && c.l - a.r < 24 && a.t < c.b && c.t < a.b) gaps.push([a.name, c.name, +(c.l - a.r).toFixed(1)]);
      }
      return { cards, gaps, wide: document.documentElement.scrollWidth - innerWidth };
    }, OTHER);
    const want = phone ? 16 : 20, where = `${name}: ${at.replace(/\d+/, "")}`, off = r.cards.filter((c) => c.pad.some((x) => x !== want));
    check(r.cards.length > 1 && !off.length, `${where}: ${r.cards.length} cards, ${want} px inside`, JSON.stringify(off.map((c) => [c.name, c.pad])));
    const gaps = r.gaps.filter((g) => Math.abs(g[2] - 16) > 0.6);
    check(r.gaps.length > 0 && !gaps.length, `${where}: 16 px apart`, JSON.stringify(gaps));
    const heads = r.cards.filter((c) => c.size && c.size !== 18);
    check(!heads.length && r.wide <= 0, `${where}: headings of 18 px, nothing wider than the page`, JSON.stringify(heads.map((c) => [c.name, c.size])));
    if (out) await p.screenshot({ path: path.join(out, `cards-${name.replace(" ", "")}-${at.split("/")[0]}${at.includes("edit") ? "-edit" : ""}.png`), fullPage: true });
  }
  await ctx.close();
}
await browser.close();
await srv.stop();
finish();
