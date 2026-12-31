// SET-51: Minimal: what it turns off, what is greyed, and that every choice comes back.
//   node frontend/tests/performance-check.mjs <url of a running --demo server> [folder for screenshots]
import { loadPlaywright, newContext, reporter, sleep } from "./guard-lib.mjs";
const base = process.argv[2], out = process.argv[3];
const { check, finish } = reporter();
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ channel: "chromium", args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
await Promise.all([[1280, 800], [390, 844]].map(async ([width, height]) => {
  const name = width > 600 ? "computer" : "phone";
  const ctx = await newContext(browser, { serviceWorkers: "block", viewport: { width, height } });
  await ctx.addInitScript(() => {
    localStorage.setItem("ametone.shared", "off");
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  await p.goto(`${base}/#/library/all`);
  await p.locator("[data-pick-index] [data-row-main]").nth(1).click();
  await sleep(900);
  const moving = () => p.evaluate(async () => {
    const shape = () => [...document.querySelectorAll("header svg rect")].map((r) => r.getAttribute("height")).join();
    const seen = new Set();
    for (let i = 0; i < 8; i++) { seen.add(shape()); await new Promise((r) => setTimeout(r, 70)); }
    return { logo: seen.size > 1, endless: document.getAnimations().filter((a) => a.effect.target?.checkVisibility() && a.playState === "running" && a.effect.getComputedTiming().iterations === Infinity).length };
  });
  const state = () => p.evaluate(() => ({
    canvases: document.querySelectorAll(".backdrop canvas").length, glass: document.documentElement.dataset.glass ?? "",
    blur: [...document.querySelectorAll("*")].filter((e) => e.checkVisibility() && ["", "::before"].some((x) => /blur/.test(getComputedStyle(e, x || null).backdropFilter) && !/blur\(0px\)/.test(getComputedStyle(e, x || null).backdropFilter))).length,
    grey: document.querySelectorAll("[data-overridden][inert]").length,
    picked: [...document.querySelectorAll("#settings-display [data-state=checked], #settings-display [aria-checked=true], #settings-display input:checked")].filter((e) => !e.closest('[aria-label="Minimal"]')).map((e) => e.textContent || e.value).join(),
  }));
  const m0 = await moving();
  check(m0.logo && m0.endless > 0, `${name}: off, the bars move`);
  await p.evaluate(() => { location.hash = "#/settings/display"; });
  const sw = p.getByRole("switch", { name: "Minimal", exact: true });
  await sw.waitFor();
  await sleep(600);
  const before = await state();
  check(before.canvases > 0 && before.glass === "frosted" && before.grey === 0, `${name}: off, everything is there`);
  await sw.click();
  await sleep(500);
  const on = await state(), m1 = await moving();
  check(on.canvases === 0 && on.glass === "" && on.blur === 0, `${name}: on, no background, rain, glass or blur (${JSON.stringify(on)})`);
  check(!m1.logo && m1.endless === 0, `${name}: nothing moves by itself (${JSON.stringify(m1)})`);
  check(on.grey === 2 && on.picked === before.picked, `${name}: the overridden rows are greyed with their choices`);
  if (out) await p.screenshot({ path: `${out}/performance-${name}.png` });
  await p.reload();
  await sw.waitFor();
  await sleep(600);
  check((await sw.isChecked()) && (await state()).canvases === 0, `${name}: kept after a restart`);
  await p.evaluate(() => { location.hash = "#/library/all"; });
  await sleep(700);
  if (out) await p.screenshot({ path: `${out}/performance-library-${name}.png` });
  // Nothing costly is left on any tab: shadows behind text and icons, large ones, fades of sideways rows, see-through grey.
  const costly = () => p.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll("body *")) {
      if (!e.checkVisibility() || e.closest("svg svg, svg *")) continue;
      const s = getComputedStyle(e), says = (what) => out.push(`${what} ${e.tagName}.${String(e.getAttribute("class") ?? "").slice(0, 40)}`);
      if (s.textShadow !== "none") says("text shadow");
      if (/shadow|blur/.test(s.filter)) says("filter");
      if (/to (right|left)/.test(s.maskImage)) says("fade");
      if ([...s.boxShadow.matchAll(/px (-?[\d.]+)px ([\d.]+)px/g)].some((m) => +m[2] > 6)) says("large shadow");
      if (+s.opacity > 0.05 && +s.opacity < 0.65 && !["IMG", "CANVAS"].includes(e.tagName) && !/0\.\d+\]/.test(e.getAttribute("class") ?? "")) says("see-through");
    }
    for (const e of document.querySelectorAll("[data-flip] [aria-label$=' tracks'], [data-flip] [aria-label$=' track']")) if (/(\/ 0?\.\d+\))|rgba/.test(getComputedStyle(e).backgroundColor)) out.push(`see-through count ${getComputedStyle(e).backgroundColor}`);
    return [...new Set(out)];
  });
  for (const tab of ["library/all", "library/artist", "import", "study", "stats", "settings/display"]) {
    await p.evaluate((t) => { location.hash = `#/${t}`; }, tab);
    await sleep(700);
    const left = await costly();
    check(!left.length, `${name}, ${tab}: nothing costly is left ${left.slice(0, 4).join(" | ")}`);
  }
  const grey = await p.evaluate(() => { const l = (e) => { const c = document.createElement("canvas").getContext("2d"); c.fillStyle = getComputedStyle(e).color; c.fillRect(0, 0, 1, 1); return c.getImageData(0, 0, 1, 1).data[1]; }; const off = [...document.querySelectorAll("[data-overridden] [role=radiogroup] label, [data-overridden] [role=radio]")].filter((e) => e.checkVisibility()); return { most: Math.max(...off.map(l)), text: l(document.querySelector("#settings-display h2, #settings-display")) }; });
  check(grey.most > 60 && grey.most < grey.text * 0.62, `${name}: what is greyed still reads as greyed (${JSON.stringify(grey)})`);
  await p.evaluate(() => { location.hash = "#/settings/display"; });
  await sw.click();
  await sleep(700);
  const after = await state();
  check(after.canvases === before.canvases && after.glass === before.glass && after.picked === before.picked, `${name}: off again, every choice is back`);
  await ctx.close();
}));
finish(() => browser.close());
