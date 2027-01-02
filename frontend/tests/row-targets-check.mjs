// VIS-16: on a touch screen every button of a row (Favorite, Review, Restore, ⋮) answers a 44 px tap around its centre, and no
// two share a place (the one between two belongs to the nearer); in every list, on a narrow phone, with long titles, at every interface size. LIB-73: the four big buttons.
// Usage: python3 backend/main.py --demo --port 8743; node frontend/tests/row-targets-check.mjs [baseUrl]
import { loadPlaywright, newContext, reporter, sleep } from "./guard-lib.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:8743").replace(/\/$/, "");
const pw = await loadPlaywright();
const { check, finish } = reporter();
const browser = await pw.chromium.launch({ args: ["--mute-audio"] });
/** Every shown row with buttons: what answers 21 px left, right, above and below each one's centre. */
const measure = (p) => p.evaluate(() => {
  const out = { rows: 0, buttons: 0, wrong: [], cut: [] };
  const top = document.querySelector("header[data-pane=bar]").getBoundingClientRect().bottom, bottom = Math.min(innerHeight, ...[...document.querySelectorAll(".island")].map((e) => e.getBoundingClientRect().top));
  for (const main of document.querySelectorAll("#app-main [data-row-main]")) {
    const box = main.nextElementSibling, r = main.parentElement.getBoundingClientRect();
    if (!box || !main.checkVisibility() || r.top < top + 8 || r.bottom > bottom - 8) continue;
    const m = main.getBoundingClientRect();
    if (document.elementFromPoint(m.left + 30, m.top + m.height / 2)?.closest("[data-row-main]") !== main) continue; // folded away
    const all = [...box.querySelectorAll("button")].filter((b) => b.offsetWidth && !b.disabled);
    if (!all.length) continue;
    out.rows++;
    const need = Math.min(21, r.height / 2 - 1); // rows lower than 44 px end where the next one starts
    for (const b of all) {
      out.buttons++;
      const c = b.getBoundingClientRect(), x = c.left + c.width / 2, y = c.top + c.height / 2;
      const gap = (o) => (o ? Math.min(21, Math.abs(o.getBoundingClientRect().left + o.offsetWidth / 2 - x) / 2 - 1) : 21), i = all.indexOf(b);
      const l = gap(all[i - 1]), rt = gap(all[i + 1]);
      if (Math.min(l, rt) < 17) out.wrong.push(`${b.getAttribute("aria-label")} stands too near`);
      for (const [dx, dy] of [[-l, 0], [rt, 0], [0, -need], [0, need], [0, 0]]) {
        const px = Math.min(innerWidth - 1, x + dx), hit = document.elementFromPoint(px, y + dy)?.closest("button");
        if (hit !== b) out.wrong.push(`${b.getAttribute("aria-label")} ${dx.toFixed(0)},${dy.toFixed(0)}: ${hit?.getAttribute("aria-label") ?? (hit ? "the row" : "nothing")}`);
      }
    }
    if (r.right > innerWidth || main.getBoundingClientRect().width < 120) out.cut.push(Math.round(main.getBoundingClientRect().width));
  }
  return out;
});
for (const [width, scale] of [[390, "auto"], [320, "auto"], [820, 90], [820, 110], [820, 125], [820, 150]]) {
  const ctx = await newContext(browser, { viewport: { width, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await ctx.addInitScript((scale) => { localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")); if (scale !== "auto") localStorage.setItem("ametone.uiScale", String(scale)); }, scale);
  const p = await ctx.newPage();
  await p.route(/\/library(\?.*)?$/, async (r) => { // some long titles, some to review
    const j = await (await r.fetch()).json();
    j.items?.forEach((t, i) => { if (i % 3 === 0) t.title = "A Very Long Title That Goes On and On Until the End of the Line"; if (i % 5 === 0) t.unresolved = 1; });
    await r.fulfill({ json: j });
  });
  for (const list of ["library/all", "library/unresolved", "library/favorites"]) {
    await p.goto(`${BASE}/#/${list}`);
    await p.locator("[data-pick-index] [data-row-main]").first().waitFor();
    await p.locator("[data-pick-index]").nth(2).evaluate((e) => e.scrollIntoView({ block: "center" }));
    await sleep(500);
    const m = await measure(p);
    check(m.rows > 1 && !m.wrong.length && !m.cut.length, `${width} px, size ${scale}, ${list}: ${m.buttons} buttons in ${m.rows} rows answer 44 px${m.wrong.length || m.cut.length ? ` (${m.wrong.slice(0, 4).join("; ")}; ${m.cut})` : ""}`);
  }
  if (width === 390 && scale === "auto") {
    await p.goto(`${BASE}/#/library/favorites`);
    await sleep(600);
    const big = () => p.evaluate(() => [...document.querySelectorAll("[role=dialog][data-state=open] button")].map((b) => b.innerText.trim()).filter(Boolean).slice(-4).join(", "));
    await p.locator("[data-pick-index] button[aria-label^=More]").first().click();
    await sleep(600);
    check(/^Add, (Unf|F)avorite, Next, Queue$/.test(await big()), `a track's menu ends with ${await big()}`);
    await p.getByRole("button", { name: "Select", exact: true }).click();
    await sleep(600);
    await p.getByRole("button", { name: "Actions", exact: true }).click();
    await sleep(600);
    check(/^Add, (Unf|F)avorite, Next, Queue$/.test(await big()), `the selection's Actions end with ${await big()}`);
  }
  await ctx.close();
}
await browser.close();
finish();
