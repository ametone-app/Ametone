// SET-57: Find a Setting: names and other words, only what is on the page, a pick selects the control and changes
// nothing; keys, the ×, Back, Esc, a press outside, reduced motion, a listener's page. Phone and computer.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/find-setting-check.mjs [folder for pictures]
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2];
const srv = await startBackend("find-setting");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio"] });

async function run(phone, calm) {
  const tag = `${phone ? "phone" : "computer"}${calm ? ", reduced motion" : ""}`;
  const ctx = await newContext(browser, { ...(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1366, height: 850 } }), reducedMotion: calm ? "reduce" : "no-preference", serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("ametone.shared", "off"));
  const p = await ctx.newPage(), errors = [], writes = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => { if (/PATCH|PUT|DELETE/.test(r.method())) writes.push(r.url()); });
  await p.goto(`${srv.base}/#/library`);
  await p.goto(`${srv.base}/#/settings`);
  const field = p.getByRole("combobox", { name: "Find a setting" }), list = p.getByRole("listbox", { name: "Settings found" }), names = async () => (await list.getByRole("option").allInnerTexts()).map((x) => x.replace(/\s*\n\s*/g, " | "));
  await field.waitFor();
  await p.locator("#settings-storage [data-control-width]").first().waitFor();
  await sleep(500);
  const prefs = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/seen|resume|device|stats/.test(k)).sort()));
  const [h, f] = [await p.getByRole("heading", { name: "Settings", exact: true }).boundingBox(), await field.boundingBox()];
  check(Math.abs(h.y + h.height / 2 - f.y - f.height / 2) < 3 && Math.abs(f.width - (phone ? 192 : 288)) < 2 && Math.abs(f.height - 36) < 1, `${tag}: beside the heading, ${f.width} x ${f.height}`);
  // The field takes no room of its own: the row is as high as the heading, and it narrows with large text.
  const row = () => p.evaluate(() => { const h = [...document.querySelectorAll("h1")].find((e) => e.checkVisibility()), f = document.querySelector("[aria-label='Find a setting']").getBoundingClientRect(); return { extra: h.parentElement.getBoundingClientRect().height - h.getBoundingClientRect().height, out: f.right - innerWidth, over: h.getBoundingClientRect().right - f.left }; });
  const one = await row();
  await p.evaluate(() => { document.documentElement.style.fontSize = "150%"; });
  await sleep(300);
  let large = await row(); // with reduced motion a new size takes a second or two to reach every part
  for (let i = 0; calm && large.extra >= 0.5 && i < 20; i++) { await sleep(250); large = await row(); }
  await p.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await sleep(calm ? 1600 : 300); // with reduced motion a new size takes about a second to reach every part
  check(one.extra < 0.5 && large.extra < 0.5 && large.out <= 0 && large.over < 0, `${tag}: it pushes nothing down and stays on the screen with large text ${JSON.stringify({ one, large })}`);
  const before = await prefs();
  const press = (l) => (phone ? l.tap() : l.click());
  await field.fill("space");
  const space = await names();
  check(space.some((x) => x.startsWith("Storage & Offline")) && space.some((x) => x.startsWith("Download Budget")) && space.some((x) => /^Hot Copies/.test(x)), `${tag}: "space" finds Storage (${space.join(", ")})`);
  const box = await list.boundingBox();
  check(box.x >= 0 && box.x + box.width <= (phone ? 390 : 1366) && box.y + box.height <= (phone ? 844 : 850), `${tag}: the list is on the screen`);
  if (shots) await p.screenshot({ path: path.join(shots, `find-${phone ? "phone" : "computer"}.png`) });
  await field.fill("cross");
  check((await names())[0] === "Crossfade | Playback", `${tag}: by its name, with its section`);
  await press(list.getByRole("option").first());
  check(await until(() => p.evaluate(() => { const e = document.activeElement, r = e?.closest("[data-control-width]")?.getBoundingClientRect(); return !!r && /Crossfade/.test(e.closest("[data-control-width]").textContent) && r.top > 60 && r.bottom < innerHeight; }), 5000), `${tag}: the pick is on the screen, its control selected`);
  await sleep(900); // it glides there
  const y = await p.evaluate(() => scrollY);
  await sleep(900);
  check(Math.abs((await p.evaluate(() => scrollY)) - y) < 2, `${tag}: and stays there`);
  const was = JSON.parse(before), is = JSON.parse(await prefs()), changed = [...is.filter(([k, v]) => new Map(was).get(k) !== v), ...was.filter(([k]) => !new Map(is).has(k)).map(([k]) => [k, "gone"])];
  check(!changed.length && !writes.length, `${tag}: nothing was changed ${JSON.stringify(changed).slice(0, 200)} ${writes}`);
  await p.evaluate(() => scrollTo(0, 0));
  check(await field.inputValue() === "", `${tag}: the field is empty again`);
  await field.fill("qqqq");
  check((await names()).join() === "No setting found.", `${tag}: nothing found is said`);
  await press(p.getByRole("button", { name: "Clear Search" }));
  check(await field.inputValue() === "" && await list.count() === 0 && await field.evaluate((e) => e === document.activeElement), `${tag}: the × empties it, the field keeps the focus`);
  await field.fill("rebuild");
  await list.waitFor();
  await p.goBack();
  check(await until(async () => (await list.count()) === 0) && p.url().endsWith("#/settings"), `${tag}: Back closes the list, not the page`);
  await field.fill("sleep");
  await list.waitFor();
  await field.press("Escape");
  check(await list.count() === 0, `${tag}: Esc closes it`);
  await field.fill("sleep timer");
  await list.waitFor();
  await p.getByRole("heading", { name: "Settings", exact: true }).click();
  check(await until(async () => (await list.count()) === 0), `${tag}: a press beside it closes it`);
  if (!phone) {
    await field.fill("rain");
    const all = await names();
    await field.press("ArrowDown");
    const second = await list.locator("[aria-selected=true]").innerText();
    check(second.startsWith(all[1].split(" | ")[0]), `${tag}: the arrows move (${second.replace(/\n/g, " ")})`);
    await field.press("ArrowUp");
    await field.press("Enter");
    check(await until(() => p.evaluate(() => document.activeElement?.closest("[data-control-width]")?.textContent.startsWith("Rain"))), `${tag}: Enter goes there`);
    await field.fill("plugins");
    await field.press("Enter");
    check(await until(async () => (await p.getByRole("listitem").filter({ hasText: "Plugins" }).locator("[aria-current=true]").count()) + (await p.locator("nav [aria-current=true]", { hasText: "Plugins" }).count()) > 0), `${tag}: the index marks the section`);
  }
  await p.goto(`${srv.base}/#/library`);
  await sleep(300);
  await p.evaluate(() => (location.hash = "#/settings/storage")); // the capsule's Show, when space runs out
  check(await until(() => p.evaluate(() => { const y = document.querySelector("#settings-storage").getBoundingClientRect().top; return y > 0 && y < 200; }), 3000), `${tag}: an address with a section opens there`);
  check(!errors.length, `${tag}: no errors ${errors.slice(0, 2)}`);
  await ctx.close();
}
// Every surface: the list lies over the cards, a press on its last line arrives, and a section gets no outline.
async function surfaces(phone) {
  const ctx = await newContext(browser, { ...(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1366, height: 850 } }), serviceWorkers: "block" }), p = await ctx.newPage();
  await p.goto(`${srv.base}/#/settings`);
  const field = p.getByRole("combobox", { name: "Find a setting" }), at = (l) => (phone ? l.tap() : l.click());
  for (const look of ["Solid", "Frosted", "Tinted", "Clear"]) {
    await at(p.getByRole("radiogroup", { name: "Surfaces" }).locator("label", { hasText: look }));
    await p.evaluate(() => scrollTo(0, 0));
    await sleep(400);
    const tag = `${phone ? "phone" : "computer"}, ${look}`, options = p.getByRole("listbox", { name: "Settings found" }).getByRole("option");
    await field.fill("s");
    const under = await options.evaluateAll((all) => all.filter((e) => { const r = e.getBoundingClientRect(), l = e.parentElement.getBoundingClientRect(), y = r.top + r.height / 2; return y < l.bottom && !e.contains(document.elementFromPoint(r.left + 30, y)); }).length);
    check(await options.count() > 3 && under === 0, `${tag}: nothing covers the list (${under} lines covered)`);
    for (const [typed, id] of [["crossfade", null], ["ambience", "settings-ambience"]]) {
      await field.fill(typed);
      const b = await options.first().boundingBox();
      await (phone ? p.touchscreen.tap(b.x + 40, b.y + b.height / 2) : p.mouse.click(b.x + 40, b.y + b.height / 2));
      await sleep(600);
      await p.evaluate(async () => { // the page has come to rest
        const top = () => document.activeElement.getBoundingClientRect().top;
        for (let was = NaN, still = 0, i = 0; still < 4 && i < 80; i++) { await new Promise((d) => setTimeout(d, 100)); still = top() === was ? still + 1 : 0; was = top(); }
      });
      const s = await p.evaluate((id) => { const e = document.activeElement, row = e.closest("[data-control-width]"), r = (id ? e : row)?.getBoundingClientRect(); return { right: id ? e.id === id : /Crossfade/.test(row?.textContent ?? ""), top: Math.round(r?.top ?? -1), line: getComputedStyle(e).outlineStyle, middle: r ? Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) : 999 }; }, id);
      check(s.right && (id ? s.top > 50 && s.top < 120 && s.line === "none" : s.middle < 60), `${tag}: a press on ${typed} goes there ${id ? "without an outline" : "in the middle of the screen"} ${JSON.stringify(s)}`);
      await p.evaluate(() => scrollTo(0, 0));
      await sleep(300);
    }
  }
  await ctx.close();
}
await surfaces(false);
await surfaces(true);
await run(true, false);
await run(false, false);
await run(false, true);

// A role that may not change the server's settings does not find them, also when the role changes with the page open.
{
  const ctx = await newContext(browser, { viewport: { width: 1366, height: 850 }, serviceWorkers: "block" }), p = await ctx.newPage();
  let role = "admin";
  await p.route("**/config", async (r) => { const a = await r.fetch(), j = await a.json(); j.auth = { ...j.auth, enabled: true, on: true, user: { id: "u1", name: "kim", role } }; await r.fulfill({ response: a, json: j }); });
  await p.goto(`${srv.base}/#/settings`);
  const field = p.getByRole("combobox", { name: "Find a setting" }), hits = async (w) => { await field.fill(""); await field.fill(w); await sleep(150); return (await p.getByRole("listbox", { name: "Settings found" }).innerText()); };
  await p.locator("#settings-server [data-control-width]").first().waitFor();
  await hits("hot"); // the server's rows may still be loading: the open list takes them in
  check(await until(async () => /Hot Copies/.test(await p.getByRole("listbox", { name: "Settings found" }).innerText()), 5000), "an admin finds the server's settings");
  role = "listener";
  await p.reload();
  await p.locator("#settings-storage").waitFor();
  await sleep(500);
  const seen = await hits("hot");
  check(await p.locator("#settings-server").count() === 0 && /No setting found/.test(seen), `a listener does not (${seen})`);
  check(/Crossfade/.test(await hits("cross")), "and finds what is there");
  await ctx.close();
}
finish(async () => { await browser.close(); await srv.stop(); });
