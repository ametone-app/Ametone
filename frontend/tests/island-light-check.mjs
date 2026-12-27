// VIS-49: Island Light: each choice, the beat, a paused song, reduced motion, Performance Mode, the cut corners, both sizes.
// Usage: AMETONE_PYTHON=<python> [AMETONE_UI_DIR=<build>] node frontend/tests/island-light-check.mjs [folder for screenshots]
import { execFileSync } from "node:child_process";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";

const out = process.argv[2];
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("island-light");
const mp3 = path.join(srv.dir, "a.mp3");
// Two kicks a second, so there is a beat to follow.
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "aevalsrc='0.8*sin(2*PI*55*t)*exp(-14*mod(t,0.5))':d=60", mp3]);
await srv.upload({ id: "one", title: "One", audio: mp3 });
const browser = await chromium.launch({ channel: "chromium", args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const span = (v) => Math.max(...v) - Math.min(...v);
try {
  await Promise.all([[1280, 800], [390, 844]].map(async ([width, height]) => {
    const name = width > 600 ? "computer" : "phone";
    const open = async (light, more = {}) => {
      const ctx = await newContext(browser, { viewport: { width, height }, serviceWorkers: "block", hasTouch: width < 600, isMobile: width < 600, ...more });
      await ctx.addInitScript((light) => {
        localStorage.setItem("ametone.shared", "off");
        localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
        if (light === "full") localStorage.setItem("ametone.backdrop", JSON.stringify({ look: "fog", reaction: { fog: 1 } }));
        else if (light) localStorage.setItem("ametone.islandLight", light);
      }, light);
      const p = await ctx.newPage();
      p.setDefaultTimeout(9000);
      p.on("pageerror", (e) => check(false, `${name}: page error: ${e.message}`));
      await p.goto(`${srv.base}/#/library/all`);
      await p.locator("[data-pick-index] [data-row-main]").first().click();
      await p.evaluate(() => { location.hash = "#/stats"; });
      await p.locator(".island").waitFor();
      await sleep(1500);
      return p;
    };
    const watch = (p) => p.evaluate(async () => {
      const v = [];
      for (const t0 = performance.now(); performance.now() - t0 < 1600; ) { const l = document.querySelector(".island-light"); v.push(l ? +getComputedStyle(l).opacity : 0); await new Promise(requestAnimationFrame); }
      return v;
    });
    const gentle = await open(null);
    const g = await watch(gentle), box = await gentle.evaluate(() => { const a = document.querySelector(".island").getBoundingClientRect(), b = document.querySelector(".island-light").getBoundingClientRect(); return [b.x - a.x, b.y - a.y, b.right - a.right, b.bottom - a.bottom]; });
    check(span(g) > 0.1 && span(g) <= 0.3 && Math.min(...g) >= 0.49, `${name}: Beat is the default and goes with the song (${Math.min(...g)} to ${Math.max(...g)})`);
    check(box.every((d) => Math.abs(d) < 0.6), `${name}: the light lies on the island's edge (${box})`);
    check(await gentle.evaluate(() => getComputedStyle(document.querySelector('[data-testid="mini-progress"]').parentElement).overflow) === "hidden", `${name}: the position behind the content is cut to the corners`);
    if (out) await gentle.screenshot({ path: `${out}/light-${name}.png` });
    await gentle.locator(".island").getByRole("button", { name: "Pause", exact: true }).click();
    await sleep(700);
    const paused = await watch(gentle);
    check(span(paused) === 0 && paused[0] === 0.6, `${name}: paused, it stands still (${paused[0]})`);
    await gentle.evaluate(() => { location.hash = "#/settings/display"; });
    const pick = gentle.getByRole("button", { name: /^Island Light:/ }).or(gentle.getByRole("combobox", { name: /^Island Light:/ })).first();
    // An open list closes when the page scrolls (VIS-40): it is brought into view before.
    await pick.waitFor();
    await sleep(600);
    await pick.scrollIntoViewIfNeeded();
    await sleep(500);
    await pick.click();
    await gentle.getByRole("option").first().waitFor();
    check((await gentle.getByRole("option").allTextContents()).join() === "Off,Still,Breathing,Beat", `${name}: four choices`);
    await gentle.getByRole("option", { name: "Off", exact: true }).click();
    check(await gentle.locator(".island-light").count() === 0, `${name}: Off, no light`);
    await pick.click();
    await gentle.getByRole("option", { name: "Beat", exact: true }).click();
    if (out) { await pick.scrollIntoViewIfNeeded(); await gentle.screenshot({ path: `${out}/light-settings-${name}.png` }); }
    const slide = gentle.getByRole("slider", { name: "Reaction" });
    check(await slide.count() === 1 && await slide.isEnabled(), `${name}: one Reaction for the background and the light`);
    await slide.focus();
    await gentle.keyboard.press("Home");
    await sleep(300);
    const kept = await gentle.evaluate(() => JSON.parse(localStorage.getItem("ametone.backdrop")).reaction);
    check(Object.values(kept).every((v) => v === 0), `${name}: it sets every look (${JSON.stringify(kept)})`);
    await gentle.locator(".island").getByRole("button", { name: "Play", exact: true }).click();
    await sleep(700);
    check(span(await watch(gentle)) === 0, `${name}: at 0 the light stands still while the song plays`);
    await gentle.getByRole("switch", { name: "Performance Mode" }).click();
    check(await gentle.locator(".island-light").count() === 0 && /Off/.test(await pick.textContent()) && await pick.evaluate((e) => !!e.closest("[inert]")), `${name}: Performance Mode locks it to Off`);
    await gentle.getByRole("switch", { name: "Performance Mode" }).click();
    check(/Beat/.test(await pick.textContent()) && await gentle.locator(".island-light").count() === 1, `${name}: and the choice comes back`);
    await gentle.context().close();
    const under = await open("beat"), rests = await under.evaluate(async () => {
      const own = (await ametoneBackdropReport()).drawn.at(-1); let from = 0, to = 0;
      new MutationObserver(() => { const now = performance.timeOrigin + performance.now(); if (document.documentElement.hasAttribute("data-sheet-moving")) from ||= now; else to ||= now; }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-sheet-moving"] });
      document.querySelector('.island [aria-label="Open Player"]').click();
      await new Promise((r) => setTimeout(r, 1500));
      const d = (await ametoneBackdropReport()).drawn;
      return { own, ms: to - from, during: d.filter((t) => t > from + 30 && t < to).length, after: d.filter((t) => t > to).length };
    });
    check(rests.ms > 100 && rests.ms < 1100 && rests.during === 0 && rests.after > 5, `${name}: the background rests while the player rises, then goes on (${JSON.stringify(rests)})`);
    await under.context().close();
    const rest = [];
    for (const l of ["still", "breathe", "full"]) { const p = await open(l); rest.push(await watch(p)); await p.context().close(); }
    check(span(rest[0]) === 0 && rest[0][0] === 0.6, `${name}: Still`);
    check(span(rest[1]) > 0.05, `${name}: Breathing moves (${span(rest[1]).toFixed(2)})`);
    check(span(rest[2]) > span(g) + 0.03, `${name}: with Reaction at 100 % it moves more (${span(rest[2]).toFixed(2)})`);
    const less = await open("beat", { reducedMotion: "reduce" }), v = await watch(less);
    check(span(v) === 0 && v[0] > 0, `${name}: with reduced motion it stands still (${v[0]})`);
    await less.context().close();
  }));
} finally {
  await browser.close();
  await srv.stop();
}
finish();
