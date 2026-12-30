// LIB-10, LIB-17, LIB-84, LIB-85: a list's header and toolbar: every word of its actions fits, what has no room is behind
// More, the numbers open from their line with the last 30 days, the toolbar is one box, and on a phone the lists come from the left.
// Usage: node frontend/tests/list-header-check.mjs [folder for screenshots] (own backend, Chromium)
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2];
const app = await startBackend("list-header");
const browser = await chromium.launch();
try {
  const say = (method, url, body) => fetch(app.base + url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());
  const file = path.join(app.dir, "a.mp3"), form = new FormData();
  tone(file, 8);
  for (const n of ["One", "Two", "Three"]) form.append("files", new Blob([fs.readFileSync(file), n]), `${n}.mp3`);
  await fetch(`${app.base}/library/import`, { method: "POST", body: form });
  const items = (await (await fetch(`${app.base}/library`)).json()).items;
  const pl = await say("POST", "/playlists", { name: "Night Drive", kind: "manual" });
  for (const t of items) await say("POST", `/playlists/${pl.id}/tracks`, { track_id: t.track_id });
  await say("POST", `/library/${items[0].id}/played`);
  await say("POST", "/stats/listen", { track_id: items[0].track_id, seconds: 120, source: "device", counted: true });
  const share = await say("POST", "/shares", { kind: "playlist", ref: String(pl.id), title: "Night Drive", duration: "7d", allow_save: true, show_hearts: true });

  for (const [tag, opts] of [["small phone", { width: 320, height: 640 }], ["phone", { width: 390, height: 844 }], ["computer", { width: 1280, height: 900 }]].map(([t, viewport]) => [t, t === "computer" ? { viewport } : { viewport, hasTouch: true, isMobile: true }])) {
    const phone = !!opts.hasTouch, ctx = await newContext(browser, opts), p = await ctx.newPage(), errors = [];
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
    const go = async (hash) => { await p.goto(`${app.base}/#/library${hash}`); await p.locator("header[data-pane=header]:visible").first().waitFor(); await sleep(500); };
    const press = (l) => (phone ? l.tap() : l.click());
    /** Every box of the open sheet has its name on one line (LIB-73). */
    const oneLine = async (what) => {
      const two = await p.locator("[role=dialog]:not([data-lists-panel])").last().evaluate((d) => [...d.querySelectorAll(".grid button")].filter((x) => {
        const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT), tops = [];
        while (w.nextNode()) { const g = document.createRange(); g.selectNodeContents(w.currentNode); tops.push(new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size); }
        return tops.some((n) => n > 1);
      }).map((x) => x.innerText));
      check(!two.length, `${tag}: ${what}: every box of the sheet has one line ${JSON.stringify(two)}`);
    };
    const heights = [];
    for (const [name, hash] of [["a playlist", `/playlist/${pl.id}`], ["Favorites", "/favorites"], ["a Shared list", `/shared/${share.token}`], ["the Trash", "/trash"]]) {
      await go(hash);
      const m = await p.evaluate(() => {
        const head = [...document.querySelectorAll("header[data-pane=header]")].find((h) => h.checkVisibility()), group = head.querySelector('[aria-label="List actions"]');
        const q = (e) => e.getBoundingClientRect(), all = [...group.children].map((b) => ({ b, r: q(b), w: b.lastElementChild }));
        return {
          h: Math.round(q(head).height), n: all.length, wide: new Set(all.map((x) => Math.round(x.r.width))).size,
          cut: all.filter((x) => q(x.w).width > x.r.width + 0.5 || q(x.w).height > 22).map((x) => x.w.textContent),
          out: all.some((x) => x.r.right > q(head).right || x.r.right > q(group).right + 1), over: all.some((x, i) => i && x.r.left < all[i - 1].r.right - 0.5),
          low: all.some((x) => x.r.height < 44),
        };
      });
      heights.push(m.h);
      check(m.n > 0 && m.wide === 1 && !m.cut.length && !m.out && !m.over && !m.low, `${tag}: ${name}: ${m.n} actions of one width, every word whole ${JSON.stringify(m.cut)}`);
    }
    check(new Set(heights).size === 1, `${tag}: every list's header is as high as the others (${heights})`);

    await go(`/playlist/${pl.id}`);
    const more = p.getByRole("button", { name: "More for Night Drive" });
    await press(more);
    await sleep(400);
    const shown = await p.evaluate(() => [...document.querySelectorAll('[aria-label="List actions"]')].find((g) => g.checkVisibility()).innerText.split("\n"));
    const rest = await p.locator("[role=menu], [role=dialog]").last().innerText();
    const has = (w) => shown.includes(w) || rest.includes(w) || w === "Delete";
    check(["Shuffle", "Edit", "Share", "Add Tracks", "Reorder", "Delete"].every(has), `${tag}: every action is in the header or behind More (${shown})`);
    if (phone) await oneLine("a playlist");
    if (shots) await p.screenshot({ path: path.join(shots, `header-more-${tag.replace(" ", "-")}.png`) });
    await p.keyboard.press("Escape");
    await sleep(400);

    const line = p.locator("[data-list-stats]:visible").first();
    check(/^3 tracks/.test((await line.innerText()).replace(/\n/g, " ")), `${tag}: the line says how many tracks`);
    await press(line);
    const box = p.locator("[data-radix-popper-content-wrapper] > *").last();
    await box.waitFor();
    const drawn = await until(() => box.locator("[data-last-days] > .bg-primary").count(), 4000);
    const text = await box.innerText(), at = await box.boundingBox();
    check(["Tracks", "Length", "Size", "Plays", "Listened", "Last 30 Days"].every((w) => text.includes(w)) && drawn, `${tag}: its window has all numbers and the last 30 days`);
    check(at.x >= 7 && at.x + at.width <= opts.viewport.width - 7, `${tag}: the window stays on the screen`);
    if (shots) await p.screenshot({ path: path.join(shots, `header-stats-${tag.replace(" ", "-")}.png`) });
    await press(box.getByRole("button", { name: "Close" }));
    check(await until(async () => !(await p.locator("[data-last-days]").count()), 2000), `${tag}: × closes it`);

    const bar = await p.evaluate(() => {
      const t = [...document.querySelectorAll("[data-toolbar]")].find((x) => x.checkVisibility()), q = t.getBoundingClientRect();
      const inner = [...t.querySelectorAll("input[type=search], button")].filter((b) => b.checkVisibility() && b.getAttribute("aria-pressed") !== "true");
      const clear = (c) => c === "transparent" || /[,/] ?0\)$/.test(c);
      return { boxed: parseFloat(getComputedStyle(t).borderTopWidth) > 0, own: inner.filter((b) => !clear(getComputedStyle(b).borderTopColor) && parseFloat(getComputedStyle(b).borderTopWidth) > 0).map((b) => b.getAttribute("aria-label") ?? b.type), out: inner.some((b) => { const r = b.getBoundingClientRect(); return r.left < q.left || r.right > q.right || r.top < q.top || r.bottom > q.bottom; }) };
    });
    check(bar.boxed && !bar.own.length && !bar.out, `${tag}: the toolbar is one box, nothing in it has its own ${JSON.stringify(bar.own)}`);
    const level = await p.evaluate(() => {
      const see = (q, r = document) => [...r.querySelectorAll(q)].filter((e) => e.checkVisibility()), mid = (e) => { const r = e.getBoundingClientRect(); return r.y + r.height / 2; };
      const row = see('[aria-label="List actions"]')[0], play = mid(see('button[aria-label^="Play "]', row.parentElement)[0]), t = see("[data-toolbar]")[0].getBoundingClientRect();
      const heart = see("[data-toolbar-tools] > :last-child button")[0].getBoundingClientRect();
      return { icons: Math.max(...see("button svg", row).map((s) => Math.abs(mid(s) - play))), gap: Math.max(t.right - heart.right, t.bottom - heart.bottom) };
    });
    check(level.icons < 0.6 && level.gap <= 1.1, `${tag}: the icons are level with Play (${level.icons.toFixed(2)} px off), a part of the toolbar fills its place (${level.gap.toFixed(2)} px left)`);

    if (phone) {
      for (const [what, name] of [["a track", /^More actions for/]]) {
        await go(`/playlist/${pl.id}`);
        await p.getByRole("button", { name }).first().tap();
        await sleep(500);
        await oneLine(what);
        // The longest names, whatever the track's state.
        const wide = await p.locator("[role=dialog]").last().evaluate((d) => { const s = d.querySelector(".grid button span:last-child, .grid button span"), was = s.textContent, out = []; for (const t of ["Remove Download", "Search Details", "In Music Folder"]) { s.textContent = t; const g = document.createRange(); g.selectNodeContents(s); if (new Set([...g.getClientRects()].map((r) => Math.round(r.top))).size > 1) out.push(t); } s.textContent = was; return out; });
        check(!wide.length, `${tag}: the longest names fit too ${JSON.stringify(wide)}`);
        await p.keyboard.press("Escape");
        await sleep(400);
      }
      const lists = p.locator("[data-lists-panel]");
      for (const where of [`/playlist/${pl.id}`, ""]) {
        await p.goto(`${app.base}/#/library${where}`);
        await sleep(600);
        const b = p.locator("[data-lists]:visible");
        check((await b.count()) === 1, `${tag}: ${where ? "a list" : "Browse"} has one button for the lists`);
        await b.first().tap();
        await lists.waitFor();
        await sleep(500);
        const r = await lists.boundingBox();
        check(r.x === 0 && r.y === 0 && r.width < opts.viewport.width * 0.9, `${tag}: they come from the left and leave a part of the page`);
        await p.goBack();
        check(await until(async () => !(await lists.count()), 2000) && p.url().endsWith(`#/library${where}`), `${tag}: Back closes them and stays on the page`);
      }
      await p.locator("[data-lists]:visible").first().tap();
      await lists.getByText("Favorites").tap();
      check(await until(async () => !(await lists.count()) && /favorites/.test(p.url()), 3000), `${tag}: picking one goes there and closes them`);
    } else check(!(await p.locator("[data-lists]").count()) && (await p.locator("aside nav[aria-label='Library sources']").isVisible()), `${tag}: the lists stand beside the page, no button`);
    check(!errors.length, `${tag}: no page errors ${errors[0] ?? ""}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await app.stop();
}
finish();
