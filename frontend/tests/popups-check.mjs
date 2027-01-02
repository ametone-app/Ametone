// VIS-55, VIS-56: every (i) and every menu starts at its button, opens towards the middle and stays in its card and off the
// screen's edge; every line of a menu has an icon, and the red one is alone, last and set apart. Phone and computer.
// Usage: node frontend/tests/popups-check.mjs [folder for screenshots] (own backend with two accounts, Chromium)
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2];
const app = await startBackend("popups", { AMETONE_AUTH: undefined, AMETONE_SETUP_CODE: "TESTCODE" });
const browser = await chromium.launch();
try {
  const signIn = await fetch(`${app.base}/auth/setup`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Owner", password: "long enough 1", code: "TESTCODE" }) });
  if (!signIn.ok) throw new Error(`setup: ${signIn.status} ${await signIn.text()}`);
  const cookie = signIn.headers.get("set-cookie").split(";")[0];
  const [name, value] = [cookie.slice(0, cookie.indexOf("=")), cookie.slice(cookie.indexOf("=") + 1)];
  const say = (method, url, body) => fetch(app.base + url, { method, headers: { cookie, "content-type": "application/json" }, body: JSON.stringify(body) });
  await say("POST", "/auth/users", { name: "Second", password: "long enough 2", role: "listener" });
  const file = path.join(app.dir, "a.mp3");
  tone(file, 8);
  const form = new FormData();
  for (const n of ["One", "Two"]) form.append("files", new Blob([(await import("node:fs")).readFileSync(file), n]), `${n}.mp3`);
  await fetch(`${app.base}/library/import`, { method: "POST", headers: { cookie }, body: form });
  const pl = await (await say("POST", "/playlists", { name: "A Playlist", kind: "manual" })).json();

  for (const [tag, opts] of [["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ["small phone", { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }], ["computer", { viewport: { width: 1280, height: 900 } }]]) {
    const touch = !!opts.hasTouch, ctx = await newContext(browser, opts);
    await ctx.addCookies([{ name, value, url: app.base }]);
    const p = await ctx.newPage();
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
    const wrong = [], seen = new Set();
    /** Presses one button and measures what opened: null when it is a sheet or a window. */
    const measure = async (b, what) => {
      const box = await b.boundingBox();
      if (!box) return;
      const info = (await b.getAttribute("data-info")) !== null;
      if (touch) await b.tap(); else if (info) await b.hover(); else await b.click();
      const pop = p.locator("[data-radix-popper-content-wrapper] > *").last();
      if (!(await pop.waitFor({ timeout: 1200 }).then(() => true, () => false))) { await p.keyboard.press("Escape"); await sleep(250); return; }
      await sleep(260);
      const m = await b.evaluate((el) => {
        const r = (x) => { const q = x.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
        const all = document.querySelectorAll("[data-radix-popper-content-wrapper] > *"), o = all[all.length - 1];
        let card = null;
        for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (e.matches(".bg-surface, [role=dialog], [data-pane], aside")) card = e;
        const lines = [...o.querySelectorAll("[role=menuitem]")], red = lines.filter((x) => /danger/.test(x.className));
        return {
          at: r(el), field: el.getAttribute("role") === "combobox" || /^(Sort by|Change .*(Night|sound))/.test(el.getAttribute("aria-label") ?? ""), pop: r(o), card: card && r(card), w: document.documentElement.clientWidth, h: innerHeight, list: lines.length,
          bare: lines.filter((x) => !x.querySelector("svg, img")).map((x) => x.textContent),
          red: red.length <= 1 && (!red.length || (lines.at(-1) === red[0] && (lines.length === 1 || red[0].previousElementSibling?.getAttribute("role") === "separator"))),
        };
      });
      seen.add(what);
      const loose = info && await pop.evaluate((o) => { // the box ends where its longest line does
        const range = document.createRange(), q = o.getBoundingClientRect(); let right = 0;
        for (const e of o.querySelectorAll("p, dt, dd, [data-hint-art]")) { range.selectNodeContents(e); for (const c of range.getClientRects()) right = Math.max(right, c.right); }
        return right ? Math.round(q.right - right) : 0;
      });
      const L = Math.max(12, m.card?.l ?? 0), R = Math.min(m.w - 12, m.card?.r ?? m.w), mid = m.card ? (m.card.l + m.card.r) / 2 : m.w / 2, left = (m.at.l + m.at.r) / 2 < mid;
      const why = [];
      if (m.pop.l < 7 || m.pop.r > m.w - 7 || m.pop.t < 0 || m.pop.b > m.h) why.push("at the screen's edge");
      if (m.card && m.pop.r - m.pop.l <= R - L && (m.pop.l < L - 1.5 || m.pop.r > R + 1.5)) why.push("out of its card");
      const starts = left ? Math.abs(m.pop.l - m.at.l) < 6 || Math.abs(m.pop.r - R) < 1.5 : Math.abs(m.pop.r - m.at.r) < 6 || Math.abs(m.pop.l - L) < 1.5;
      // A field's list may start at either end of the field.
      const field = m.field && (Math.abs(m.pop.l - m.at.l) < 6 || Math.abs(m.pop.r - m.at.r) < 6);
      const centred = what.endsWith("Change Lengths"); // Study's window hangs from the middle of the time (STY-01)
      if (!starts && !field && !centred) why.push("does not start at its button");
      if (m.list && m.bare.length) why.push(`no icon: ${m.bare.join(", ")}`);
      if (!m.red) why.push("the red line is not alone, last and set apart");
      if (loose > 24) why.push(`${loose} px empty at its right`);
      if (why.length) wrong.push(`${what}: ${why.join("; ")} (${JSON.stringify({ at: m.at, pop: m.pop, card: m.card })})`);
      if (shots && why.length) await p.screenshot({ path: path.join(shots, `${tag}-${seen.size}.png`) });
      await p.keyboard.press("Escape");
      if (!touch) await p.mouse.move(1, 450);
      await sleep(260);
    };
    const buttons = '[data-info], [aria-haspopup="menu"], [aria-haspopup="dialog"]';
    for (const hash of ["settings", "import", "study", "library/all", "library/favorites", `library/playlist/${pl.id}`, "stats"]) {
      await p.goto(`${app.base}/#/${hash}`);
      await sleep(1300);
      // Results that arrive late push what is under them down: measured once the page stands still.
      const tall = () => p.evaluate(() => document.querySelector("#app-main").scrollHeight);
      for (let i = 0, h = await tall(), same = 0; i < 20 && same < 3; i++) { await sleep(300); const now = await tall(); same = now === h ? same + 1 : 0; h = now; }
      const n = await p.locator(buttons).count();
      if (hash === "settings" && tag !== "small phone") {
        const long = await p.evaluate(() => [...document.querySelectorAll("#app-main [data-control-width] span.block.text-xs")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().height > 22).map((e) => e.textContent));
        check(!long.length, `${tag}: every setting's line fits one line${long.map((l) => `\n      ${l}`).join("")}`);
      }
      for (let i = 0; i < n; i++) {
        const b = p.locator(buttons).nth(i);
        const label = (await b.getAttribute("aria-label").catch(() => null)) ?? "a menu", key = `${hash}: ${label.slice(0, 50)}`;
        // Folded away, or only the place a right-click's menu opens at.
        const there = await b.evaluate((el) => { const q = el.getBoundingClientRect(); el.scrollIntoView({ block: "center" }); const c = el.getBoundingClientRect(); return q.width > 0 && el.contains(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)); }).catch(() => false);
        if (!there || seen.has(key) || !(await b.isVisible()) || !(await b.isEnabled())) continue;
        await sleep(60);
        await measure(b, key).catch((e) => wrong.push(`${key}: ${String(e).split("\n")[0].slice(0, 120)}`));
        if (!(await p.evaluate((h) => location.hash === `#/${h}`, hash))) { await p.goto(`${app.base}/#/${hash}`); await sleep(900); }
      }
    }
    check(seen.size > 38 && !errors.length, `${tag}: ${seen.size} popups opened, no page errors ${errors.join(" ")}`);
    check(!wrong.length, `${tag}: all start at their button and stay inside, their lines are in order${wrong.map((w) => `\n      ${w}`).join("")}`);
    await ctx.close();
  }
} catch (e) {
  check(false, String(e).slice(0, 600));
} finally {
  await browser.close();
  await app.stop();
}
finish();
