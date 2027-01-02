// Small parts, phone and computer: the island is closed on Solid (VIS-34); a toolbar button is on or off and nothing else, also
// after a tap (LIB-85); Radio opens without a keyboard (STU); New Album has no badge and its name on the others' line (LIB-74);
// without Adaptive Text icons on your own picture have a shadow, on grounds of their own none (BDP-14).
// Usage: node frontend/tests/controls-check.mjs [folder for screenshots] (own backend, Chromium)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";
import { PICTURES, givePicture, pictureShown } from "./picture-lib.mjs";

const { chromium } = await loadPlaywright(), { check, finish } = reporter(), out = process.argv[2];
const app = await startBackend("controls"), browser = await chromium.launch({ args: ["--mute-audio"] });
try {
  const form = new FormData();
  for (let i = 0; i < 6; i++) {
    const f = path.join(app.dir, `${i}.mp3`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `sine=frequency=${200 + i * 20}:duration=20`, "-metadata", `title=Song ${i}`, "-metadata", `artist=Artist ${i % 3}`, "-metadata", `album=Album ${i % 3}`, f]);
    form.append("files", new Blob([fs.readFileSync(f)]), `${i}.mp3`);
  }
  await fetch(`${app.base}/library/import`, { method: "POST", body: form });
  await Promise.all([true, false].map(async (phone) => {
    const tag = phone ? "phone" : "computer", ctx = await newContext(browser, phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => { localStorage["ametone.shared"] = "off"; localStorage["ametone.surface"] ??= JSON.stringify({ surface: "solid", dark: 0 }); });
    const p = await ctx.newPage(), press = (l) => (phone ? l.tap() : l.click());
    p.setDefaultTimeout(8000);
    await p.goto(`${app.base}/#/library`);
    await press(p.locator("[data-pick-index] [data-row-main]:visible").first());
    await p.evaluate(() => { location.hash = "#/settings"; });
    await p.locator(".island").waitFor();
    const solid = await p.evaluate(() => { const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); c.fillStyle = getComputedStyle(document.querySelector(".island")).backgroundColor; c.fillRect(0, 0, 1, 1); return c.getImageData(0, 0, 1, 1).data[3]; });
    check(solid === 255, `${tag}: the island is closed on Solid (${solid} of 255)`);

    await p.evaluate(() => { location.hash = "#/library"; });
    for (const surface of ["solid", "frosted", "clear"]) {
      await p.evaluate((s) => { localStorage["ametone.surface"] = JSON.stringify({ surface: s, dark: 0 }); }, surface);
      await p.reload();
      const heart = p.locator("[data-toolbar] button").last(), look = () => heart.evaluate((e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.backgroundImage, s.boxShadow].join(" "); });
      await heart.waitFor();
      await sleep(300);
      const rest = await look();
      await press(heart); await sleep(500);
      const on = await look();
      await press(heart); await sleep(500);
      const after = await look();
      if (!phone) await p.mouse.move(5, 790);
      await sleep(300);
      check(on !== rest && (await look()) === rest && !/gradient/.test(after) && (!phone || after === rest), `${tag}, ${surface}: the heart is off, on, and off as before (${after})`);
    }

    const names = await p.evaluate(() => { const row = document.querySelector('[data-flip="~new"]'), other = document.querySelector('[data-flip]:not([data-flip="~new"])'), name = (e) => { const w = document.createTreeWalker(e, 4); for (let n = w.nextNode(); n; n = w.nextNode()) if (/New|Album/.test(n.data)) { const r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().top; } }; return { gap: name(row) - name(other), badge: [...row.querySelectorAll("*")].filter((e) => /^\d+$/.test(e.textContent)).length }; });
    check(Math.abs(names.gap) < 0.6 && !names.badge, `${tag}: New Album has no badge, its name is on the others' line (${JSON.stringify(names)})`);
    if (out) await p.screenshot({ path: `${out}/controls-${tag}.png` });

    await givePicture(p, PICTURES.white, { adaptive: false });
    await p.reload();
    await pictureShown(p);
    await p.locator("[data-pick-index] [data-row-main]:visible").first().waitFor();
    await p.waitForFunction(() => document.getElementById("app-main").dataset.ink);
    const icons = await p.evaluate(() => { const bare = [], own = [], G = ".bg-surface, .bg-secondary:not(span.overflow-hidden), .bg-bg, [data-toolbar], [data-pane], [data-active], .bg-primary"; for (const s of document.querySelectorAll("#app-main svg")) if (s.checkVisibility()) (((g) => g && g.id !== "app-main" && document.getElementById("app-main").contains(g))(s.closest(G)) ? own : bare).push(getComputedStyle(s).filter !== "none"); return { bare: bare.length, shadowed: bare.filter(Boolean).length, own: own.length, wrong: own.filter(Boolean).length }; });
    check(icons.bare > 6 && icons.shadowed === icons.bare && icons.own > 2 && !icons.wrong, `${tag}: icons straight on the picture have a shadow, those with a ground none (${JSON.stringify(icons)})`);
    if (out) await p.screenshot({ path: `${out}/controls-picture-${tag}.png` });

    await p.evaluate(() => { location.hash = "#/study"; });
    await press(p.getByRole("group", { name: "Sound", exact: true }).getByRole("button", { name: /^Radio/ }));
    await press(p.getByRole("button", { name: /^Change (?!Lengths)/ }));
    await p.getByLabel("Search stations").waitFor();
    await sleep(300);
    const typing = await p.evaluate(() => document.activeElement?.tagName === "INPUT");
    check(typing === !phone, `${tag}: the Radio list opens ${phone ? "without" : "with"} its search field selected`);
    if (out) await p.screenshot({ path: `${out}/controls-radio-${tag}.png` });
    await ctx.close();
  }));
} catch (e) { check(false, String(e.stack ?? e).slice(0, 500)); } finally { await browser.close(); }
finish(() => app.stop());
