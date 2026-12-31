// BDP-13, BDP-14, SET-08: your own picture. Adaptive Text on every page, phone and computer, on hard pictures; scrolling reads
// no layout but the moving parts' and changes only letters; Soften Behind Text covers the columns and nothing else; both switches
// are kept; older settings, another picture, no picture.
// Usage: node frontend/tests/picture-ink-check.mjs [folder for screenshots] (own backend, Chromium)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";
import { PICTURES, givePicture, legible, pictureShown } from "./picture-lib.mjs";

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
    for (const [name, painter] of Object.entries(PICTURES)) for (const soften of [false, true]) {
      await to(p, "library");
      await wear(p, painter, { soften });
      const seen = [];
      for (const [hash, y] of PLACES) {
        await to(p, hash, y);
        await sleep(200);
        // A page still loading its covers is measured once more.
        let got = await legible(p, tool, 3);
        if (got.under.length) { await sleep(500); got = await legible(p, tool, 3); }
        seen.push(...got.list.map((f) => ({ ...f, at: `${hash} ${y}` })));
        if (shots) await p.screenshot({ path: path.join(shots, `ink-${tag}-${name}-${soften ? "soft" : "sharp"}-${hash.replaceAll("/", "_")}-${y}.png`) });
      }
      // A checkerboard and white dots all over have no even ground anywhere: there most of it has to read; a name cut by the hard edge of `across` reads at 2.4; elsewhere all.
      const words = seen.filter((f) => !f.what.startsWith("icon")), bad = words.filter((f) => f.low < (name === "across" ? 2.4 : 3)), hard = name === "checker" || name === "spots";
      check(seen.length > 120 && bad.length <= (hard ? words.length * 0.15 : 0), `${tag}, ${name}${soften ? ", softened" : ""}: ${seen.length} texts and icons, ${bad.length} of ${words.length} texts under 3:1 ${bad.slice(0, 4).map((f) => `${f.low.toFixed(2)} "${f.what}" ${f.at}`).join("; ")}`);
    }

    // Dark letters on the bright half, light ones on the dark half; a row that crosses over changes gradually, and only letters do.
    await to(p, "library");
    await wear(p, PICTURES.split, { soften: true });
    const moved = await p.evaluate(async (scroller) => {
      const s = eval(scroller), seen = {}, wrong = [], mid = innerHeight / 2, mo = new MutationObserver((l) => l.forEach((m) => { seen[m.attributeName ?? m.type] = (seen[m.attributeName ?? m.type] ?? 0) + 1; }));
      mo.observe(document.querySelector(".backdrop"), { childList: true, subtree: true, attributes: true }); mo.observe(document.querySelector(".soft-copy"), { childList: true, subtree: true, attributes: true });
      const still = () => { const r = document.querySelector(".soft-window canvas").getBoundingClientRect(); return r.top; }, tops = new Set([still()]);
      let turned = 0;
      for (let y = 0; y <= 360; y += 24) {
        s.scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        tops.add(still());
        for (let k = 0; k < 24; k++) { turned += document.getAnimations().filter((a) => a.id === "ink").length; await new Promise((r) => setTimeout(r, 16)); }
        for (const e of document.querySelectorAll("[data-page=library] [role=list] [data-row-main] .flex-col[data-ink]")) { const r = e.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) continue; if (r.bottom < mid - 14 && e.dataset.ink !== "dark") wrong.push(`${e.innerText.slice(0, 12)} ${Math.round(r.top)}`); if (r.top > mid + 14 && e.dataset.ink !== "light") wrong.push(`${e.innerText.slice(0, 12)} ${Math.round(r.top)}`); }
        turned += document.getAnimations().filter((a) => a.id === "ink").length;
      }
      mo.disconnect(); s.scrollTo({ top: 0, behavior: "instant" });
      return { seen, wrong, tops: [...tops], turned };
    }, scroller);
    check(!moved.wrong.length && moved.turned > 0, `${tag}: each row goes with the half it is over, and changes gradually (${moved.wrong.length} wrong ${moved.wrong.slice(0, 3)}, ${moved.turned} turned)`);
    check(Object.values(moved.seen).every((n) => n <= 8) && moved.tops.length === 1 && moved.tops[0] === 0, `${tag}: the picture and its soft copy stand still and are not drawn again, a window at most reaches on where the list stops (${JSON.stringify(moved.seen)}, ${moved.tops})`);

    // Nothing changes while the list moves; at rest the colours glide, row after row from the top; in Minimal at once.
    const glide = () => p.evaluate(async (scroller) => {
      const s = eval(scroller), rest = (ms) => new Promise((r) => setTimeout(r, ms));
      s.scrollTo({ top: 0, behavior: "instant" }); await rest(900);
      const inks = new Map([...document.querySelectorAll("[data-page=library] [role=list] [data-ink]")].map((e) => [e, e.dataset.ink]));
      let early = 0;
      for (let y = 8; y <= 320; y += 8) { s.scrollTo({ top: y, behavior: "instant" }); await rest(20); for (const [e, ink] of inks) if (e.isConnected && e.dataset.ink !== ink) early++; }
      // Each row starts on its own turn: every glide is noted with the moment it was first seen.
      const seen = new Map(), tones = new Set(), t0 = performance.now(); let name = null, first = 0, held = 0;
      while (performance.now() - t0 < 1500) {
        for (const a of document.getAnimations()) if (a.id === "ink" && !seen.has(a)) { first ||= performance.now(); seen.set(a, performance.now() - first); const [f, t] = a.effect.getKeyframes(); if (!name && a.effect.target.closest(".flex-col") && f.color !== t.color) name = a.effect.target; }
        // The old edge is held only until the colour is halfway.
        for (const e of document.querySelectorAll("#app-main [style*=text-shadow]")) { const a = e.getAnimations().find((x) => x.id === "ink"); if (a) held = Math.max(held, a.currentTime); }
        if (name) tones.add(getComputedStyle(name).color);
        await new Promise(requestAnimationFrame);
      }
      const runs = [...seen.keys()], late = [...inks].filter(([e, ink]) => e.isConnected && e.dataset.ink !== ink).length;
      const order = runs.map((a) => { const r = a.effect.target.closest("[data-ink]").getBoundingClientRect(); return [r.top + r.height / 2, seen.get(a)]; }).sort((a, b) => a[0] - b[0]), waves = order.map((o) => o[1]);
      const ends = runs.map((a) => [a.effect.target, a.effect.getKeyframes()[1].color]);
      return { held: Math.round(held), off: ends.filter(([e, c]) => e.isConnected && getComputedStyle(e).color !== c).length, early, late, runs: runs.length, falls: order.filter((o, i) => i && o[0] - order[i - 1][0] > 30 && o[1] < order[i - 1][1]).length, last: Math.round(Math.max(0, ...waves)), steps: new Set(waves).size, tones: tones.size, left: document.getAnimations().filter((a) => a.id === "ink").length + document.querySelectorAll("#app-main :is(svg[style*=filter], [style*=text-shadow])").length, layers: runs.filter((a) => a.effect.getKeyframes().some((k) => k.filter || k.textShadow)).length };
    }, scroller);
    const g = await glide();
    check(!g.off, `${tag}: hearts and menus glide with their row, straight to their new colour (${g.off} of ${g.runs} not)`);
    check(!g.early && g.late > 2 && g.runs > 2 && !g.falls && g.steps > 2 && g.last <= 330 && g.tones > 5 && !g.left && !g.layers && g.held > 0 && g.held < 130, `${tag}: the tones wait for the list to rest, then glide row after row (${JSON.stringify(g)})`);
    await p.evaluate(() => document.documentElement.toggleAttribute("data-performance", true));
    await p.emulateMedia({ reducedMotion: "reduce" });
    const g0 = await glide();
    check(!g0.early && g0.late > 2 && !g0.runs, `${tag}: with less motion they change at once (${JSON.stringify(g0)})`);
    await p.evaluate(() => document.documentElement.removeAttribute("data-performance"));
    await p.emulateMedia({ reducedMotion: "no-preference" });

    // The columns are covered, what is empty is the picture itself.
    await wear(p, PICTURES.checker, { soften: true });
    const cover = async () => p.evaluate(() => { const b = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }; return { wins: [...document.querySelectorAll(".soft-window")].filter((e) => e.style.display !== "none").map(b), cols: [...document.querySelectorAll("[data-soft], [data-np-panel] > *")].filter((e) => e.checkVisibility() && !e.closest("[data-away]")).map(b) }; });
    const fits = ({ wins, cols }) => wins.length === cols.length && cols.every((c, i) => Math.abs(wins[i][3] - Math.min(c[3], 1e9)) <= 24 || wins[i][3] > 1500) && cols.every((c, i) => wins[i][0] <= c[0] && wins[i][2] >= c[2]);
    let c0 = await cover();
    check(fits(c0) && c0.wins.length === (phone ? 1 : 3), `${tag}: a soft window for each column, as tall as it is (${JSON.stringify(c0)})`);
    if (!phone) {
      const png = async (soft) => { await p.evaluate((soft) => { document.querySelector(".soft-copy").style.display = soft ? "" : "none"; }, soft); await sleep(150); return (await p.screenshot({ clip: { x: 20, y: 690, width: 200, height: 100 } })).toString("base64"); };
      check((await png(true)) === (await png(false)), "computer: below the short sidebar the picture is untouched");
      await p.evaluate(() => { document.querySelector(".soft-copy").style.display = ""; });
    }
    await p.getByPlaceholder("Search your library").last().fill("Song 11");
    await sleep(900);
    c0 = await cover();
    check(fits(c0), `${tag}: a list that became short takes its window along (${JSON.stringify(c0)})`);
    await to(p, "import");
    await sleep(300);
    check((await cover()).wins.length === 0, `${tag}: a page whose text all stands on cards has none`);
    await to(p, "settings");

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
    check(await p.evaluate(() => !document.querySelector("[data-ink]") && !document.querySelector(".backdrop canvas, .soft-window")), `${tag}: without a picture nothing of it is left on the page`);
    check(!errors.length, `${tag}: no errors ${errors.slice(0, 2)}`);
    await ctx.close();
  }));

  // Older settings start with Adaptive Text on and Soften Behind Text off, their values kept; both switches are kept over a new start.
  const { ctx, p } = await open(false), sw = (n) => p.getByRole("switch", { name: n }), on = async (n) => (await sw(n).getAttribute("aria-checked")) === "true";
  for (const old of [{ reading: "highlights" }, { reading: "sections" }, { readability: "band", dim: 0.6 }, { adaptive: 7, soften: "yes" }, {}]) {
    await givePicture(p, PICTURES.white, old);
    await p.goto(`${app.base}/?n=${encodeURIComponent(JSON.stringify(old))}#/settings`);
    await pictureShown(p);
    const start = [await on("Adaptive Text"), await on("Soften Behind Text")].join();
    await sw("Soften Behind Text").click();
    await sleep(400);
    const kept = await p.evaluate(() => JSON.parse(localStorage["ametone.backdrop"]).image);
    check(start === "true,false" && kept.soften === true && (old.reading === undefined || kept.reading === old.reading) && kept.dim === old.dim, `older setting ${JSON.stringify(old)}: ${start}, its values kept`);
  }
  await sw("Adaptive Text").click();
  await p.reload();
  await pictureShown(p);
  const after = [await on("Adaptive Text"), await on("Soften Behind Text"), await p.evaluate(() => document.querySelectorAll("#app-main [data-ink]").length)].join();
  check(after === "false,true,0", `both switches are kept, and without Adaptive Text the letters have one tone (${after})`);
  // Another account on this browser has a picture of its own, or none.
  await p.evaluate(() => { localStorage["ametone.account"] = "somebody"; });
  await p.reload();
  await sleep(1500);
  check(await p.evaluate(() => !document.querySelector("[data-ink]")), "another account does not see this picture");
  await ctx.close();

  // On every surface, bent glass too, the text and buttons stand where they stand without Adaptive Text.
  for (const phone of [true, false]) for (const surface of ["solid", "frosted", "clear", "tint"]) {
    const s = await open(phone, { "ametone.surface": JSON.stringify({ surface, dark: 0 }) });
    const places = () => s.p.evaluate(() => { const m = [...document.querySelectorAll("#app-main [data-ink]")]; return { bent: document.documentElement.hasAttribute("data-bending"), edged: m.filter((e) => e.hasAttribute("data-edge")).length, at: [...document.querySelectorAll("#app-main :is(button, svg, .flex-col, .truncate, .text-muted)")].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10).join(); }) }; });
    await wear(s.p, PICTURES.checker, { adaptive: false });
    const plain = await places();
    await wear(s.p, PICTURES.checker, { adaptive: true });
    const now = await places(), off = now.at.filter((v, i) => v !== plain.at[i]).length;
    check(now.at.length === plain.at.length && !off && now.edged > 5 && now.bent === (surface === "clear" || (surface === "tint" && !phone)), `${phone ? "phone" : "computer"}, ${surface}${now.bent ? " (bent)" : ""}: Adaptive Text moves nothing (${off} of ${now.at.length} moved, ${now.edged} with an edge)`);
    await s.ctx.close();
  }

  // Interface Size: letters and windows follow.
  for (const scale of ["125", "150", "200"]) {
    const s = await open(false, { "ametone.uiScale": scale }, { width: 2000, height: 1300 }), tool = await s.ctx.newPage();
    await wear(s.p, PICTURES.split, { soften: true });
    const r = await legible(s.p, tool, 3), bad = r.under.filter((f) => !f.what.startsWith("icon"));
    const wide = await s.p.evaluate(() => { const c = document.querySelector("[data-soft]").getBoundingClientRect(), w = document.querySelector(".soft-window").getBoundingClientRect(); return Math.abs(w.bottom - c.bottom) < 40 && w.left <= c.left && w.right >= c.right; });
    check(!bad.length && wide, `Interface Size ${scale}: ${r.n} measured, the window fits ${wide} ${bad.slice(0, 3).map((f) => `${f.low.toFixed(2)} "${f.what}"`)}`);
    await s.ctx.close();
  }
} catch (e) {
  check(false, String(e.stack ?? e).slice(0, 500));
} finally {
  await browser.close();
}
finish(() => app.stop());
