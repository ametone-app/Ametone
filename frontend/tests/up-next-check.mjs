// PLY-72: Up Next in the phone's player and in the Library's panel rises from below and goes back the same way; the cover,
// the title and the controls keep their size, and the player scrolls. A drag down closes the player only at its top.
// Usage: AMETONE_PYTHON=<python> [AMETONE_UI_DIR=<build>] node frontend/tests/up-next-check.mjs
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("up-next");
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 60);
await Promise.all(Array.from({ length: 12 }, (_, i) => srv.upload({ id: `n${i}`, title: `Song ${i + 10}`, audio: mp3 })));
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
try {
  for (const [name, calm] of [["phone", false], ["computer", false], ["phone", true]]) {
    const phone = name === "phone", what = `${name}${calm ? ", Minimal" : ""}`;
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 1500 }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" });
    await ctx.addInitScript((calm) => { localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")); if (calm) localStorage.setItem("ametone.minimal", '{"mode":"custom","hidden":["motion"]}'); }, calm);
    const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
    p.setDefaultTimeout(8000);
    await p.goto(`${srv.base}/#/library/all`);
    const rows = p.locator("[data-pick-index] [data-row-main]");
    await rows.first().click();
    for (let i = 1; i < 10; i++) {
      await rows.nth(i).click({ button: "right" });
      await p.getByText("Add to Queue", { exact: true }).first().click();
      await sleep(150);
    }
    if (phone) {
      await p.setViewportSize({ width: 390, height: 844 });
      await sleep(500);
      await p.getByRole("button", { name: "Open Player" }).first().click();
      await sleep(900);
    }
    else { await p.setViewportSize({ width: 1280, height: 800 }); await sleep(400); }
    const root = phone ? "[role=dialog][data-player]" : "[data-np-panel]", up = p.locator(`${root} [data-queue-toggle]`);
    /** Every frame while the button is pressed: the cover's and the row's height, the title's place, the list's place. */
    const film = async () => {
      const seen = p.evaluate(([root, phone]) => new Promise((ok) => {
        const r = document.querySelector(root), row = r.querySelector(".player-row"), title = r.querySelector("[aria-label^='Fav'], [aria-label^='Unfav']"), top = phone ? row.closest(".h-full").firstElementChild : r.querySelector(".aspect-square"), out = [], t0 = performance.now();
        const f = (t) => { const l = r.querySelector('[aria-label="Up next"]')?.getBoundingClientRect(), s = r.querySelector("section")?.parentElement.parentElement; out.push({ size: r.offsetHeight, cover: top.offsetHeight, row: row.offsetHeight, title: title.getBoundingClientRect().top, controls: row.getBoundingClientRect().top - title.getBoundingClientRect().top, list: l?.top ?? null, scroll: s?.scrollTop ?? 0 }); if (t - t0 < 900) requestAnimationFrame(f); else ok(out); };
        requestAnimationFrame(f);
      }), [root, phone]);
      await up.click();
      return await seen;
    };
    const steady = (o) => ["cover", "row", "controls"].every((k) => Math.max(...o.map((x) => x[k])) - Math.min(...o.map((x) => x[k])) <= 1);
    const steps = (o) => o.slice(1).map((x, i) => x.title - o[i].title);
    const opened = await film(), closed = await film(), a = steps(opened), b = steps(closed);
    check(steady(opened) && steady(closed), `${what}: cover, title and controls keep their size (cover ${opened[0].cover} px)`);
    check(a.every((v) => v <= 0.6) && b.every((v) => v >= -0.6) && opened.at(-1).title < 160, `${what}: up only while opening, down only while closing, the title ends at the top (${opened[0].title.toFixed(0)} to ${opened.at(-1).title.toFixed(0)} px)`);
    check(Math.abs(closed.at(-1).title - opened[0].title) <= 1 && closed.at(-1).list === null, `${what}: closed, all is as before and the list is gone`);
    const moving = opened.slice(1).filter((x, i) => Math.abs(x.title - opened[i].title) + Math.abs(x.size - opened[i].size) > 0.3).length;
    check(calm ? moving <= 1 : moving >= 8, `${what}: ${calm ? "at once" : "in many small steps"} (${moving})`);
    if (phone && !calm) {
      const touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: 200, y }] });
      const drag = async (y, dy) => { await touch("touchStart", y); for (let i = 1; i <= 12; i++) { await touch("touchMove", y + (dy * i) / 12); await sleep(16); } await sleep(120); await touch("touchEnd"); await sleep(600); };
      await up.click();
      await sleep(700);
      const top = () => p.evaluate((root) => document.querySelector(root).querySelector("section")?.parentElement.parentElement.scrollTop ?? 0, root);
      const was = await top();
      await drag(60, 200);
      check(await p.locator(root).isVisible() && (await top()) < was, "a drag down on what is left of the cover scrolls and keeps the player");
      for (let i = 0; i < 4 && (await top()) > 0; i++) await drag(300, 350);
      check(await until(async () => (await up.getAttribute("aria-pressed")) === "false", 2000) && !(await p.locator(`${root} section`).count()), "scrolled back to the top, Up Next is closed");
      await up.click();
      await sleep(700);
      await p.getByRole("button", { name: "Clear Up Next" }).click();
      await sleep(900);
      check((await top()) === 0 && !(await p.locator(`${root} section`).count()), "cleared: it goes back by itself");
      await drag(200, 400);
      check(await until(async () => !(await p.locator(root).count()), 2000), "at the top a drag down closes the player");
    }
    await ctx.close();
  }
} catch (e) {
  for (const c of browser.contexts()) await c.pages()[0]?.screenshot({ path: process.env.SHOT ?? "/dev/null", type: "png" }).catch(() => {});
  check(false, String(e).slice(0, 700));
}
await browser.close();
finish(srv.stop);
