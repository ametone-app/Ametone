// BDP-13, BDP-14, SET-08: text and icons over your own picture read at 4.5:1 with Sections and Highlights, on hard pictures,
// every page, phone and computer; nothing changes its lettering while the page scrolls; older settings, another picture, no picture.
// Usage: node frontend/tests/picture-ink-check.mjs [folder for screenshots] (own backend, Chromium)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";
import { PICTURES, contrast, givePicture, pictureShown } from "./picture-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2];
const app = await startBackend("picture-ink");
const browser = await chromium.launch();
try {
  const form = new FormData();
  for (let i = 0; i < 28; i++) {
    const f = path.join(app.dir, `${i}.mp3`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `sine=frequency=${200 + i * 20}:duration=2`, "-metadata", `title=Song ${i}`, "-metadata", `artist=Artist ${i % 9}`, "-metadata", `album=Album ${i % 9}`, f]);
    form.append("files", new Blob([fs.readFileSync(f)]), `${i}.mp3`);
  }
  await fetch(`${app.base}/library/import`, { method: "POST", body: form });
  const pl = await app.api("POST", "/playlists", { name: "Night Drive", kind: "manual" });
  for (const t of (await app.items()).slice(0, 14)) await app.api("POST", `/playlists/${pl.id}/tracks`, { track_id: t.track_id });

  const scroller = "(getComputedStyle(document.getElementById('app-main')).overflowY==='auto'?document.getElementById('app-main'):document.documentElement)";
  const PLACES = [["library", 0], ["library", 260], [`library/playlist/${pl.id}`, 0], ["stats", 0], ["settings", 0], ["import", 0], ["library/edit/x", 0]];
  const size = (phone) => (phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
  const open = async (phone, extra = {}, viewport = undefined) => {
    const ctx = await newContext(browser, { ...size(phone), ...(viewport ? { viewport } : {}) });
    await ctx.addInitScript((extra) => { localStorage["ametone.shared"] = "off"; localStorage["ametone.rain"] ??= "off"; for (const k in extra) localStorage[k] ??= extra[k]; }, extra);
    const p = await ctx.newPage(), errors = [];
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
    await p.goto(`${app.base}/#/library`);
    await p.locator("main [data-row-main]").nth(3).waitFor();
    return { ctx, p, errors };
  };
  const wear = async (p, painter, prefs) => { await givePicture(p, painter, prefs); await p.reload(); await pictureShown(p); await p.locator("main [data-row-main]:visible").nth(3).waitFor(); await sleep(300); };
  const to = async (p, hash, y = 0) => { await p.evaluate((h) => { location.hash = `#/${h}`; }, hash); await sleep(450); await p.evaluate(`${scroller}.scrollTo({top:${y},behavior:"instant"})`); await sleep(120); };

  await Promise.all([true, false].map(async (phone) => {
    const tag = phone ? "phone" : "computer", { ctx, p, errors } = await open(phone), tool = await ctx.newPage();
    for (const [name, painter] of Object.entries(PICTURES)) for (const reading of ["white", "checker", "spots"].includes(name) ? ["sections", "highlights"] : ["sections"]) {
      await to(p, "library");
      await wear(p, painter, { reading });
      const bad = [];
      let low = 99, n = 0;
      for (const [hash, y] of PLACES) {
        await to(p, hash, y);
        const r = await contrast(p, tool);
        n += r.n; low = Math.min(low, r.low);
        bad.push(...r.bad.map((b) => `${hash} ${y}: ${b}`));
        if (shots) await p.screenshot({ path: path.join(shots, `ink-${tag}-${name}-${reading}-${hash.replaceAll("/", "_")}-${y}.png`) });
      }
      check(!bad.length && n > 150, `${tag}, ${name}, ${reading}: ${n} texts and icons, the lowest ${low.toFixed(2)}${bad.length ? `; ${bad.slice(0, 4).join("; ")}` : ""}`);
    }

    // Two areas: dark above, light below, and a scroll that touches nothing.
    await to(p, "library");
    await wear(p, PICTURES.split, { reading: "sections" });
    const inks = () => p.evaluate(() => { const at = (s) => document.querySelector(s)?.closest("[data-ink]")?.dataset.ink; return [at("section[aria-label=Browse]"), at("main [role=list] [data-row-main]")].join(" "); });
    check((await inks()) === "dark light", `${tag}: dark letters on the bright half, light ones on the dark half (${await inks()})`);
    const moved = await p.evaluate(async (scroller) => {
      const s = eval(scroller), over = document.querySelector(".ink-over"), bar = document.querySelector("[data-toolbar]"), gap = () => over.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom, seen = [], gaps = [gap()];
      const mo = new MutationObserver((l) => l.forEach((m) => seen.push(m.attributeName ?? m.type)));
      mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-ink"] }); mo.observe(over, { attributes: true, childList: true, subtree: true }); mo.observe(document.querySelector(".backdrop"), { childList: true, subtree: true });
      for (const y of [80, 200, 420, 700, 300, 0]) { s.scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); gaps.push(gap()); }
      await new Promise((r) => setTimeout(r, 300)); mo.disconnect();
      return { seen, off: Math.max(...gaps.map((g) => Math.abs(g - gaps[0]))) };
    }, scroller);
    check(!moved.seen.length && moved.off < 0.6, `${tag}: scrolling changes no lettering and draws nothing, and the boundary goes with the toolbar (${moved.seen.length} changes, ${moved.off} px)`);
    const still = await p.evaluate(async (scroller) => { const s = eval(scroller), at = () => { const r = document.querySelector(".ink-over canvas").getBoundingClientRect(); return `${r.left},${r.top}`; }, a = at(); s.scrollTo({ top: 150, behavior: "instant" }); await new Promise((r) => requestAnimationFrame(r)); const b = at(); s.scrollTo({ top: 0, behavior: "instant" }); return [a, b]; }, scroller);
    check(still[0] === "0,0" && still[1] === "0,0", `${tag}: the picture stands still (${still})`);

    // Another picture while one is still being made: the last one counts. Then none.
    const colour = () => p.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.drawImage(document.querySelector(".backdrop canvas"), 0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); });
    await to(p, "settings");
    const file = (rgb) => p.evaluate(async (rgb) => { const c = document.createElement("canvas"); c.width = 3000; c.height = 2000; const g = c.getContext("2d"); g.fillStyle = rgb; g.fillRect(0, 0, 3000, 2000); const d = c.toDataURL("image/png"); return d.slice(d.indexOf(",") + 1); }, rgb);
    const red = Buffer.from(await file("#c01010"), "base64"), blue = Buffer.from(await file("#1010c0"), "base64"), input = p.locator("[data-page=settings] input[type=file][accept='image/*']").first();
    await input.setInputFiles({ name: "r.png", mimeType: "image/png", buffer: red });
    await input.setInputFiles({ name: "b.png", mimeType: "image/png", buffer: blue });
    await sleep(2500);
    const c = await colour();
    check(c[2] > c[0] + 40, `${tag}: of two pictures chosen quickly the last one shows (${c})`);
    await p.getByRole("button", { name: "Remove", exact: true }).first().click();
    await sleep(500);
    check(await p.evaluate(() => !document.querySelector("[data-ink]") && !document.querySelector(".backdrop canvas, .ink-over canvas")), `${tag}: without a picture nothing of it is left on the page`);
    check(!errors.length, `${tag}: no errors ${errors.slice(0, 2)}`);
    await ctx.close();
  }));

  // Older settings: every kind of them is Sections, kept as they were, and no longer darken the picture.
  const { ctx, p } = await open(false);
  for (const readability of ["band", "auto", "both", "off", undefined, 7]) {
    await givePicture(p, PICTURES.white, { ...(readability === undefined ? {} : { readability }), dim: 0.6, bandDark: 0.9 });
    await p.goto(`${app.base}/?n=${readability}#/settings`); // a new page
    await pictureShown(p);
    const picked = await p.getByRole("radiogroup", { name: "Readability" }).getByRole("radio", { checked: true }).evaluate((e) => e.closest("label").textContent);
    await p.getByRole("radiogroup", { name: "Readability" }).getByText("Highlights").click();
    await sleep(500);
    const kept = await p.evaluate(() => JSON.parse(localStorage["ametone.backdrop"]).image);
    const ink = await p.evaluate(() => document.getElementById("app-main").dataset.ink);
    check(picked === "Sections" && kept.dim === 0.6 && kept.readability === readability && kept.reading === "highlights" && ink === "light", `older setting ${readability}: ${picked}, its values kept, Highlights takes over (${ink})`);
  }
  // Another account on this browser has a picture of its own, or none.
  await p.evaluate(() => { localStorage["ametone.account"] = "somebody"; });
  await p.reload();
  await sleep(1500);
  check(await p.evaluate(() => !document.querySelector("[data-ink]")), "another account does not see this picture");
  await ctx.close();

  // Interface Size: the areas follow.
  for (const scale of ["125", "150", "200"]) {
    const s = await open(false, { "ametone.uiScale": scale }, { width: 2000, height: 1300 }), tool = await s.ctx.newPage();
    await wear(s.p, PICTURES.split, {});
    const wide = await s.p.evaluate(() => { const r = document.querySelector(".ink-over").getBoundingClientRect(); return [r.left, r.right]; });
    const edge = await s.p.evaluate(() => { const e = document.elementFromPoint(3, 200); return e?.closest("[data-shell]") !== null; });
    const r = await contrast(s.p, tool);
    check(!r.bad.length && wide[0] === 0 && wide[1] === 2000 && edge, `Interface Size ${scale}: ${r.n} measured, the lowest ${r.low.toFixed(2)} ${r.bad.slice(0, 3).join("; ")}`);
    await s.ctx.close();
  }
} catch (e) {
  check(false, String(e.stack ?? e).slice(0, 500));
} finally {
  await browser.close();
}
finish(() => app.stop());
