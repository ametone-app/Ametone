// LIB-23, LIB-78 to LIB-80: a dynamic playlist's rules as sentences, each opened, changed and removed in the same window;
// picked values, any rule, minutes and the daily shuffle, which the server orders the same. Computer and phone.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/playlist-rules-check.mjs [folder for pictures]
import os from "node:os";
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2];
const srv = await startBackend("rules");
let browser;
process.on("uncaughtException", async (e) => { console.error(e); await browser?.close(); await srv.stop(); process.exit(1); });
const files = [40, 50, 70].map((s, i) => { const f = path.join(os.tmpdir(), `ametone-rules-${process.pid}-${i}.mp3`); tone(f, s, 300 + 60 * i); return f; });
const SONGS = [["One", ["Pop"], 0], ["Two", ["K-Pop"], 1], ["Three", ["Folk", "Pop"], 2], ["Four", ["Folk"], 0], ["Five", [], 1], ["Six", ["Rock"], 2]];
await Promise.all(SONGS.map(([title, , f], i) => srv.upload({ id: `rule${i}`, title, audio: files[f] })));
const items = await srv.items();
for (const [title, genres] of SONGS) if (genres.length) await srv.api("PATCH", `/library/${items.find((t) => t.title === title).id}`, { genres });
browser = await chromium.launch({ args: ["--mute-audio"] });

for (const width of [1280, 390]) {
  console.log(`${width} px`);
  const ctx = await newContext(browser, { viewport: { width, height: 844 }, serviceWorkers: "block", hasTouch: width < 500, deviceScaleFactor: 2 });
  const p = await ctx.newPage(), errors = [];
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${srv.base}/#/library/all`);
  await p.getByText("Three").first().waitFor();
  if (width < 500) await p.locator("[data-lists]").first().click();
  await p.getByRole("button", { name: "New Playlist" }).first().click();
  const box = p.getByRole("dialog"), btn = (name) => box.getByRole("button", { name, exact: true }), pick = (label) => box.locator("label").filter({ hasText: new RegExp(`^${label}$`) }).or(box.getByText(label, { exact: true }).and(box.locator("button *, button"))).first().click();
  const shot = (n) => shots && p.screenshot({ path: path.join(shots, `rules-${n}-${width}.png`) });
  const count = async () => { await p.waitForTimeout(120); return parseInt(await box.locator("form:visible [aria-live]:not([role])").innerText()); };
  const height = async () => { await p.waitForTimeout(350); return (await box.boundingBox()).height; };
  await box.getByRole("textbox", { name: "Name" }).fill(`Mix ${width}`);
  // LIB-24: the window opens downward, so the switch stays under the finger.
  const glide = async (to) => {
    const seen = p.evaluate(() => new Promise((ok) => { const d = document.querySelector('[role="dialog"]'), r = d.querySelector('[role="radiogroup"], [aria-label="Playlist kind"]'), l = []; const t0 = performance.now(); const f = () => { l.push([d.offsetHeight, r.getBoundingClientRect().top, d.getBoundingClientRect().top]); performance.now() - t0 < 600 ? requestAnimationFrame(f) : ok(l); }; f(); }));
    await pick(to);
    const l = await seen, span = (i) => Math.max(...l.map((x) => x[i])) - Math.min(...l.map((x) => x[i]));
    return { switch: span(1), top: span(2), from: l[0][0], to: l.at(-1)[0], steps: new Set(l.map((x) => x[0])).size };
  };
  await p.waitForTimeout(400);
  await shot("manual");
  const down = await glide("Dynamic");
  await shot("dynamic");
  const up = await glide("Manual");
  console.log("  ", JSON.stringify(down), JSON.stringify(up));
  check(down.switch < 0.6 && up.switch < 0.6 && down.top < 0.6, "the switch does not move while the window opens and closes");
  check(down.to > down.from + 200 && Math.abs(up.to - down.from) < 1 && down.steps > 4, "it opens downward in steps and closes to the same height");
  check(await box.evaluate((d) => { const r = d.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "all of it is on the screen");
  check(await box.locator("[data-opens-down]").evaluate((e) => e.inert), "closed, its rules cannot be reached");
  await pick("Dynamic");
  check(await btn("Match All rules").isDisabled(), "Match is greyed out with fewer than two rules");

  await btn("Add Rule").click();
  await btn("Done").click();
  check(await box.getByRole("alert").innerText() === "Pick one at least", "Done without a value says what is missing");
  const pageH = await height();
  await box.getByRole("checkbox", { name: "Pop", exact: true }).click();
  check(await count() === 2, "Is any of finds whole values: Pop, not K-Pop");
  await box.locator("form:visible input:not([type=checkbox])").first().focus(); // folded away while unused
  await box.locator("form:visible input:not([type=checkbox])").first().fill("fo");
  await p.waitForTimeout(300);
  check(await box.getByRole("checkbox").count() === 1, "typing narrows the library's list");
  await box.getByRole("checkbox", { name: "Folk" }).click();
  await p.waitForTimeout(200);
  check(await box.getByRole("checkbox").count() === 4 && await count() === 3, "a second value: either will do, and the list is whole again");
  check(Math.abs(await height() - pageH) < 1.5, "the window keeps its size while picking");
  await shot("rule");
  await btn("Done").click();
  check(await box.getByText("Genre is Pop or Folk", { exact: true }).isVisible(), "the rule stands as a sentence");
  check(await box.getByRole("textbox", { name: "Name" }).inputValue() === `Mix ${width}`, "the name is still there");
  check(await p.evaluate(() => document.activeElement?.tagName) !== "INPUT", "the name field does not take the focus (no keyboard on a phone)");

  await btn("Add Rule").click();
  await btn("Field: Genre").click();
  await p.getByRole("option", { name: "Duration" }).click();
  await box.getByRole("combobox", { name: "Comparison" }).click();
  await p.getByRole("option", { name: "At most" }).click();
  await box.getByRole("textbox", { name: "Value for Duration" }).fill("1:05");
  await box.getByRole("textbox", { name: "Value for Duration" }).press("Enter");
  check(await box.getByText("Duration at most 1 min 5 s", { exact: true }).isVisible(), "Duration is a rule, and Enter is Done");
  check(await count() === 2, "all rules must fit", await count());
  await btn("Match All rules").click();
  await pick("Any Rule");
  await btn("Done").click();
  check(await count() === 5, "with any rule, one is enough");

  await btn("Change the rule Genre is Pop or Folk").click();
  check(await box.getByRole("checkbox").first().getAttribute("aria-label") === "Folk" || await box.getByRole("checkbox").first().isChecked(), "a rule opens with its values first");
  await box.getByRole("combobox", { name: "Comparison" }).click();
  await p.getByRole("option", { name: "Is empty" }).click();
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  check(await box.getByText("Genre is Pop or Folk", { exact: true }).isVisible(), "Esc goes back to the playlist and changes nothing");
  await btn("Change the rule Genre is Pop or Folk").click();
  await p.goBack();
  await p.waitForTimeout(300);
  check(await btn("Add Rule").isVisible(), "Back does the same, the window stays");
  await btn("Remove the rule Duration at most 1 min 5 s").click();
  await btn("Remove the rule Genre is Pop or Folk").click();

  await box.getByRole("button", { name: /^Sort by/ }).click();
  await btn("Sort by Date Added").click();
  await p.getByRole("option", { name: "Random" }).click();
  await btn("Done").click();
  await btn("Limit No limit").click();
  await pick("Minutes");
  await box.getByRole("textbox", { name: "How many minutes" }).fill("3");
  await btn("Done").click();
  check(await btn("Limit 3 minutes").isVisible() && await btn("Sort by Random, new every day").isVisible(), "order and limit read in words");
  const n = await count();
  await shot("form");
  const wide = await box.evaluate((e) => [...e.querySelectorAll("*")].some((x) => x.getBoundingClientRect().right > e.getBoundingClientRect().right + 0.5));
  check(!wide, "nothing sticks out of the window");
  await btn("Create").click();
  await box.waitFor({ state: "detached" });
  const made = (await srv.api("GET", "/playlists")).items.find((x) => x.name === `Mix ${width}`);
  check(made?.sort.minutes === 3 && made.sort.field === "random" && made.sort.match === "any", "it is saved", JSON.stringify(made));
  const list = await srv.api("POST", "/shares", { kind: "playlist", ref: made.id, title: "x", duration: "24h" });
  const by = new Map((await srv.items()).map((t) => [t.track_id, t.title]));
  const server = list.track_ids.map((t) => by.get(t));
  await p.waitForTimeout(500);
  const page = await p.locator("main").evaluate((m, names) => {
    const w = document.createTreeWalker(m, NodeFilter.SHOW_TEXT), out = [];
    while (w.nextNode()) if (names.includes(w.currentNode.data.trim())) out.push(w.currentNode.data.trim());
    return out;
  }, SONGS.map((s) => s[0]));
  check(server.length === n && page.join() === server.join(), `the server puts the shuffle in the same order (${server})`);
  if (page.join() !== server.join()) console.log(page);
  check(!errors.length, `no errors on the page ${errors}`);
  await ctx.close();
}
finish(async () => { await browser.close(); await srv.stop(); });
