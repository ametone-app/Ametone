// VIS-52: what opens or closes in place is not closed again by a press made before it was on screen; a press after it is
// open counts, and quick presses on Next or on rows all count. The page is held up for 400 ms after each first press.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/steady-press-check.mjs
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const pw = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("steady");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 60, 220);
for (let i = 0; i < 8; i++) await srv.upload({ id: `st${i}`, title: `Track ${i}`, artist: `Artist ${i}`, audio: mp3 });
const browser = await pw.chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
for (const [name, opts] of [["computer", { viewport: { width: 1280, height: 800 } }], ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
  const ctx = await newContext(browser, { ...opts, serviceWorkers: "block" });
  await ctx.addInitScript(() => { localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")); });
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  await p.goto(`${srv.base}/#/library/all`);
  await p.locator("[data-row-main]").first().waitFor();
  await sleep(1200);
  /** Real presses at one place, `gap` ms apart; the first one keeps the page busy for `busy` ms. */
  const presses = async (loc, n, { gap = 60, busy = 400 } = {}) => {
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (busy) await p.evaluate((ms) => window.addEventListener("click", () => { const t = performance.now(); while (performance.now() - t < ms); }, { once: true }), busy);
    const sent = [];
    for (let i = 0; i < n; i++) {
      for (const type of ["mousePressed", "mouseReleased"]) sent.push(cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }));
      await sleep(gap);
    }
    await Promise.all(sent);
    await sleep(700);
  };
  const shown = (loc) => loc.first().isVisible();
  const grid = p.getByRole("button", { name: "Show as a grid" }), row = p.getByRole("button", { name: "Show as a row" });
  await presses(grid.first(), 2);
  check(await shown(row), `${name}: the groups stay open`);
  await presses(row.first(), 2);
  check(await shown(grid), `${name}: and stay closed`);
  await presses(grid.first(), 2, { busy: 0, gap: 120 });
  check(await shown(row), `${name}: a double press opens them once`);
  await presses(row.first(), 1, { busy: 0 });
  check(await shown(grid), `${name}: a press when they are open closes them`);
  const filter = p.getByRole("button", { name: /^Filter/ }).first();
  const openNow = () => filter.getAttribute("aria-expanded");
  await presses(filter, 2);
  check((await openNow()) === "true", `${name}: the Filter panel stays open`);
  await presses(filter, 2);
  check((await openNow()) === "false", `${name}: and stays closed`);
  if (name === "computer") {
    // Selecting: Ctrl-click starts it; × and a second press at its place, where the bar's own buttons come back.
    await p.keyboard.down("Control"); await p.locator("[data-pick-index] [data-row-main]").nth(1).click(); await p.keyboard.up("Control"); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    const stop = p.getByRole("button", { name: /Clear selection|Stop selecting|Done selecting|Cancel selection/i }).first();
    await stop.waitFor({ timeout: 4000 });
    await sleep(500);
    const hash = await p.evaluate(() => location.hash);
    await presses(stop, 2);
    check((await stop.count()) === 0 || !(await stop.isVisible()), "selecting ends");
    check((await p.evaluate(() => location.hash)) === hash && !(await p.locator("[role=dialog][data-state=open], [role=menu]").count()), "and the second press opens nothing under it");
    await p.locator("[data-pick-index] [data-row-main]").first().click();
    await until(() => p.locator("[data-np-panel] button[aria-label=Next]").first().isVisible(), 4000);
    await sleep(500);
    await presses(p.locator("[data-np-panel] button[aria-label=Next]").first(), 3, { busy: 100, gap: 40 });
    const rows = await p.locator("[data-pick-index] [data-row-main]").evaluateAll((all) => all.map((e) => e.innerText.match(/Track \d/)?.[0]));
    check((await p.locator("[data-np-panel]").innerText()).includes(rows[3]), `three quick presses on Next all count (${rows[3]})`);
    await p.locator("[data-pick-index] [data-row-main]").nth(5).click({ button: "right" });
    await p.getByRole("menuitem", { name: /Queue/ }).first().click();
    await sleep(500);
    const up = p.locator("[data-np-panel] [data-queue-toggle]"), was = await up.getAttribute("aria-pressed");
    await presses(up, 2);
    check((await up.getAttribute("aria-pressed")) !== was, "Up Next: a second press does not undo the first");
    await presses(up, 1, { busy: 0 });
    check((await up.getAttribute("aria-pressed")) === was, "and one press puts it back");
  }
  if (name === "phone") { // PLY-12: Up Next is closed whenever the player is opened
    await p.locator("[data-pick-index] [data-row-main]").first().tap();
    await p.getByRole("button", { name: /^More actions for Track/ }).nth(3).tap();
    await p.getByRole("dialog").getByRole("button", { name: /Queue/ }).first().tap();
    await sleep(800);
    await p.getByRole("button", { name: "Open Player" }).first().click();
    const sheet = p.locator("[role=dialog][data-player]"), up = sheet.locator("[data-queue-toggle]");
    await up.waitFor();
    await sleep(600);
    await up.click();
    await until(async () => (await up.getAttribute("aria-pressed")) === "true", 2000);
    check((await up.getAttribute("aria-pressed")) === "true", "phone: Up Next opens in the player");
    await p.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    await p.getByRole("button", { name: "Open Player" }).first().click();
    await up.waitFor();
    check((await up.getAttribute("aria-pressed")) === "false", "and is closed when the player is opened again");
  }
  await ctx.close();
}
await browser.close();
await srv.stop();
finish();
