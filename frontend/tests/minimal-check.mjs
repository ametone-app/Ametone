// SET-51: Minimal: Off, Full and Custom, each part alone, what stops working behind it, and that every choice comes back.
//   node frontend/tests/minimal-check.mjs <url of a running --demo server> [folder for screenshots]
import { loadPlaywright, newContext, reporter, sleep } from "./guard-lib.mjs";
const base = process.argv[2], out = process.argv[3];
const { check, finish } = reporter();
const { chromium } = await loadPlaywright();
const browser = await chromium.launch({ channel: "chromium", args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const LABELS = { genres: "Genres", heart: "Heart", signs: "Download Signs", numbers: "Numbers", pictures: "Pictures", actions: "List Buttons", buttons: "Player Buttons", motion: "Animations", background: "Background", glass: "Surfaces", light: "Island Light", colour: "Colour" };
await Promise.all([[1280, 800], [390, 844]].map(async ([width, height]) => {
  const phone = width < 600, name = phone ? "phone" : "computer";
  const ctx = await newContext(browser, { serviceWorkers: "block", viewport: { width, height } });
  await ctx.addInitScript(() => {
    localStorage.setItem("ametone.shared", "off");
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    localStorage.setItem("ametone.backdrop", JSON.stringify({ look: "aurora", accent: "custom", accentHue: 20 }));
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => check(false, `${name}: page error: ${e.message}`));
  let asked = [];
  p.on("request", (r) => { if (r.resourceType() !== "other") asked.push(new URL(r.url()).pathname); }); // "other": the browser, for the system's media controls
  const goTo = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await sleep(700); };
  const shot = async (n) => { if (out) await p.screenshot({ path: `${out}/minimal-${name}-${n}.png` }); };
  /** What the Library and the page show now. */
  const seen = async () => ({ ...(await inLibrary()), ...island });
  /** The island, on Settings: beside the Library a computer shows the panel. */
  let island = {};
  const lookAtIsland = async () => { island = await p.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility()); return { light: q(".island-light"), buttons: q('[data-pane="island"] button:not([aria-label="Open Player"])') }; }); };
  const inLibrary = () => p.evaluate(() => {
    const q = (s, r = document) => [...r.querySelectorAll(s)].filter((e) => e.checkVisibility()), at = document.querySelector('[data-page="library"]') ?? document;
    const row = q("[data-pick-index]", at)[0], root = document.documentElement;
    return {
      genres: /·/.test(row?.querySelector("[data-row-main]")?.textContent ?? ""), heart: q('[aria-label^="Favorite "], [aria-label^="Unfavorite "]', at).length > 0,
      numbers: q("[data-row-main] .tabular-nums", at).filter((e) => e.textContent !== "Ended").length + q("[data-flip] [aria-label$=' tracks']", at).length > 0,
      pictures: q("img", at).some((i) => i.currentSrc && i.naturalWidth > 1), motion: !(root.dataset.minimal ?? "").includes("motion"),
      background: document.querySelectorAll(".backdrop canvas").length > 0, glass: !!root.dataset.glass,
      colour: getComputedStyle(root).getPropertyValue("--accent-h").trim() === "20.0",
    };
  });
  await p.goto(`${base}/#/library/all`);
  await p.locator("[data-pick-index] [data-row-main]").nth(1).click();
  await sleep(1200);
  const moving = () => p.evaluate(async () => {
    const shape = () => [...document.querySelectorAll("header svg rect")].map((r) => r.getAttribute("height")).join();
    const all = new Set();
    for (let i = 0; i < 8; i++) { all.add(shape()); await new Promise((r) => setTimeout(r, 70)); }
    return { logo: all.size > 1, endless: document.getAnimations().filter((a) => a.effect.target?.checkVisibility() && a.playState === "running" && a.effect.getComputedTiming().iterations === Infinity).length };
  });
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#settings-display [role="radiogroup"], #settings-display [role="slider"], #settings-display [role="switch"]')].map((e) => e.getAttribute("aria-label")).filter((l) => l && l !== "Minimal").join());
  const picks = () => p.evaluate(() => [...document.querySelectorAll("#settings-display [data-state=checked], #settings-display [aria-checked=true]")].filter((e) => !e.closest('[aria-label="Minimal"]')).map((e) => e.textContent).join());
  const mode = async (m) => { await p.locator('#settings-display [aria-label="Minimal"]').getByText(m, { exact: true }).click(); await sleep(500); };
  const part = async (k) => { await p.locator("#settings-display").getByRole("button", { name: LABELS[k], exact: true }).click(); await sleep(350); };
  const m0 = await moving(), first = await inLibrary();
  check(m0.logo && m0.endless > 0, `${name}: off, the bars move`);
  await goTo("#/settings/display");
  await lookAtIsland();
  const all = { ...first, ...island };
  check(all.light && all.buttons, `${name}: off, the island is there (${JSON.stringify(all)})`);
  const rows0 = await rows(), picks0 = await picks();

  // Custom starts with everything lit and nothing changed.
  await mode("Custom");
  const lit = await p.evaluate(() => [...document.querySelectorAll("#settings-display :is([aria-label='Tracks'], [aria-label='Everywhere'], [aria-label='Look'])[role=group] button[aria-pressed]")].map((b) => b.getAttribute("aria-pressed")));
  check(lit.length === 12 && lit.every((x) => x === "true") && (await rows()) === rows0, `${name}: Custom starts with its 12 parts lit (${lit.length})`);
  await shot("custom");
  for (const k of Object.keys(LABELS)) {
    if (k === "signs" || k === "actions") continue;
    await part(k);
    if (["background", "glass", "light", "colour"].includes(k)) check((await rows()) !== rows0, `${name}, ${k}: its settings leave the page`);
    await lookAtIsland();
    await goTo("#/library/all");
    const now = await seen();
    const wrong = Object.keys(all).filter((x) => now[x] !== (x === k ? false : all[x]));
    check(!wrong.length, `${name}, ${k}: only it is gone (${JSON.stringify(wrong.map((x) => [x, all[x], now[x]]))})`);
    await goTo("#/settings/display");
    await part(k);
  }
  check((await rows()) === rows0 && (await picks()) === picks0, `${name}: every part lit again, every choice is back`);

  await mode("Full");
  check((await rows()).split(",").filter(Boolean).join() === "Interface size", `${name}: Full leaves only Interface Size (${await rows()})`);
  await lookAtIsland();
  await shot("full-settings");
  await goTo("#/library/all");
  await sleep(1500);
  const full = await seen(), m1 = await moving();
  check(!Object.values(full).some(Boolean), `${name}: Full leaves everything out (${JSON.stringify(full)})`);
  check(!m1.logo && m1.endless === 0, `${name}: nothing moves by itself (${JSON.stringify(m1)})`);
  const blur = await p.evaluate(() => [...document.querySelectorAll("*")].filter((e) => e.checkVisibility() && ["", "::before"].some((x) => /blur\((?!0px)/.test(getComputedStyle(e, x || null).backdropFilter))).length);
  check(!blur, `${name}: nothing blurs`);
  // Nothing works for what is not there: a new song asks for no analysis and no picture, no thread, no frames.
  asked = [];
  const frames = await p.evaluate(async () => { let n = 0; const was = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { n++; return was.call(window, f); }; document.querySelectorAll("[data-pick-index] [data-row-main]")[3].click(); await new Promise((r) => setTimeout(r, 2500)); n = 0; await new Promise((r) => setTimeout(r, 2000)); window.requestAnimationFrame = was; return n; });
  await sleep(2500);
  const useless = asked.filter((a) => /envelope|cover|\/image/.test(a));
  check(!useless.length, `${name}: a new song asks for no analysis and no picture ${useless.slice(0, 3)}`);
  check(!p.workers().some((w) => /backdrop/i.test(w.url())), `${name}: the background's thread has ended`);
  check(frames < 10, `${name}: the page draws no frames by itself (${frames} in 2 s)`);
  if (phone) check(await p.evaluate(() => document.querySelector("[data-topbar]").dataset.fit !== "icons"), "phone: the tabs keep their names");
  await shot("full-library");
  await p.reload();
  await sleep(1500);
  check(!Object.values(await seen()).some(Boolean), `${name}: kept after a restart`);
  // Nothing costly is left on any tab: shadows behind text and icons, large ones, see-through grey. Sideways rows keep the fade at their ends.
  const costly = () => p.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll("body *")) {
      if (!e.checkVisibility() || e.closest("svg svg, svg *")) continue;
      const s = getComputedStyle(e), says = (what) => out.push(`${what} ${e.tagName}.${String(e.getAttribute("class") ?? "").slice(0, 40)}`);
      if (s.textShadow !== "none") says("text shadow");
      if (/shadow|blur/.test(s.filter)) says("filter");
      if (e.matches(".edge-fade-x") && e.scrollWidth > e.clientWidth + 1 && !/gradient/.test(s.maskImage)) says("no fade");
      if ([...s.boxShadow.matchAll(/px (-?[\d.]+)px ([\d.]+)px/g)].some((m) => +m[2] > 6)) says("large shadow");
      if (+s.opacity > 0.05 && +s.opacity < 0.65 && !["IMG", "CANVAS"].includes(e.tagName) && !/0\.\d+\]/.test(e.getAttribute("class") ?? "")) says("see-through");
    }
    for (const e of document.querySelectorAll("[data-flip] [aria-label$=' tracks'], [data-flip] [aria-label$=' track']")) if (/(\/ 0?\.\d+\))|rgba/.test(getComputedStyle(e).backgroundColor)) out.push(`see-through count ${getComputedStyle(e).backgroundColor}`);
    return [...new Set(out)];
  });
  let fades = 0;
  for (const tab of ["library/all", "library/artist", "import", "study", "stats", "settings/display"]) {
    await p.evaluate((t) => { location.hash = `#/${t}`; }, tab);
    await sleep(700);
    const left = await costly();
    fades += await p.locator(".edge-fade-x:is([data-fade-start], [data-fade-end]):visible").count();
    check(!left.length, `${name}, ${tab}: nothing costly is left ${left.slice(0, 4).join(" | ")}`);
  }
  check(fades > 0, `${name}: sideways rows were looked at (${fades})`);
  await goTo("#/settings/display");
  await mode("Off");
  check((await rows()) === rows0 && (await picks()) === picks0, `${name}: off again, every choice is back`);
  await lookAtIsland();
  await goTo("#/library/all");
  await sleep(800);
  const back = await seen();
  check(JSON.stringify(back) === JSON.stringify(all), `${name}: off again, the page is as before (${JSON.stringify(back)})`);
  // The older switch: its four parts, and the pictures stay.
  await p.evaluate(() => { localStorage.removeItem("ametone.minimal"); localStorage.setItem("ametone.performance", "1"); });
  await p.reload();
  await sleep(1500);
  const old = await seen();
  check(old.pictures && old.heart && !old.background && !old.glass && !old.motion, `${name}: the older switch is carried over`);
  await ctx.close();
}));
finish(() => browser.close());
