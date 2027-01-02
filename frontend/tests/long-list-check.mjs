// VIS-51: of a long list only the rows near the screen are in the page, and nothing about the list shows it: its length,
// places after a jump, coming back, ranges, Select All, arrow order and what a screen reader counts.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/long-list-check.mjs
import { loadPlaywright, reporter, sleep } from "./guard-lib.mjs";
import { longLibrary } from "./long-library.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const browser = await chromium.launch({ args: ["--mute-audio"] });
const N = 1500;
/** Lists in windows and panels: few rows drawn, the length of all, and no empty room at the end. */
async function windows(p, tag) {
  await p.evaluate(() => { location.hash = "#/library/all"; });
  const list = async (name, sel, n) => {
    const box = p.locator(sel);
    await box.waitFor();
    await sleep(400);
    const at = () => box.evaluate((el) => {
      let s = el; while (s && !/auto|scroll/.test(getComputedStyle(s).overflowY)) s = s.parentElement;
      const r = s.getBoundingClientRect(), last = el.lastElementChild.getBoundingClientRect(), first = el.firstElementChild.getBoundingClientRect();
      return { drawn: el.children.length, all: Number(el.dataset.rowWindow), high: el.offsetHeight / first.height, empty: Math.max(first.top - r.top, r.bottom - last.bottom, 0), scroll: s.scrollTop, room: s.scrollHeight - s.clientHeight };
    });
    const top = await at();
    await box.evaluate((el) => { let s = el; while (!/auto|scroll/.test(getComputedStyle(s).overflowY)) s = s.parentElement; s.scrollTop = 1e6; });
    await sleep(250);
    const end = await at();
    check(top.drawn < 90 && top.all === n && top.high >= n && end.scroll > 1000 && end.empty < 40, `${tag}: ${name}: ${top.drawn} of ${top.all} rows drawn, as long as all of them, ${Math.round(end.empty)} px empty at its end`);
  };
  await p.evaluate(() => { location.hash = "#/settings/storage"; });
  await p.getByRole("button", { name: "Add Downloads" }).click();
  await p.getByRole("dialog").locator("label").filter({ hasText: /^Tracks$/ }).click();
  await list("Add Downloads", "[role=dialog] [data-row-window]", N);
  if (tag === "phone") return; // Up Next is the same part there
  await p.keyboard.press("Escape");
  await p.evaluate(() => { location.hash = "#/library/all"; });
  await p.locator('[data-pick-index="1"] [data-row-main]').first().click({ button: "right" });
  await p.getByRole("menuitem", { name: "Select" }).click();
  await p.getByRole("button", { name: "Actions" }).click();
  await p.getByRole("menuitem", { name: "Select All" }).click();
  await p.getByRole("button", { name: "Actions" }).click();
  await p.getByRole("menuitem", { name: "Play Next" }).click();
  await p.locator('[data-pick-index="0"] [data-row-main]').first().click();
  await p.getByRole("button", { name: "Up Next" }).first().click();
  await list("Up Next", '[aria-label="Up next queue"]', N);
}
for (const phone of [false, true]) {
  const { srv, p } = await longLibrary(browser, "long-list", { phone, n: N });
  const tag = phone ? "phone" : "computer";
  p.setDefaultTimeout(8000);
  await p.goto(`${srv.base}/#/library/all`);
  await p.locator("[data-pick-index]").first().waitFor();
  await sleep(700);
  const look = () => p.evaluate(() => {
    const rows = [...document.querySelectorAll("[data-page=library] [data-pick-index]")], list = rows[0].parentElement, box = list.getBoundingClientRect();
    const at = rows.map((r) => ({ i: Number(r.dataset.pickIndex), top: r.getBoundingClientRect().top })), pitch = at[1].top - at[0].top;
    const end = innerHeight - 4, start = document.querySelector("header").getBoundingClientRect().bottom, first = box.top + list.computedStyleMap?.().get("padding-top").value;
    const item = rows[0].matches("[role=listitem]") ? rows[0] : null;
    return { n: rows.length, pitch, height: box.height, even: at.every((r, k) => Math.abs(r.top - at[0].top - k * pitch) < 1), first: box.top + at[0].i * pitch - at[0].top, i0: at[0].i,
      gapTop: Math.max(0, at[0].top - Math.max(start, box.top + 1)), gapEnd: Math.max(0, Math.min(end, box.bottom - 60) - (at.at(-1).top + pitch)), pos: item?.getAttribute("aria-posinset"), size: item?.getAttribute("aria-setsize"), scroll: (innerWidth < 600 ? document.getElementById("app-main") : document.scrollingElement).scrollTop, x: first };
  });
  const top = await look();
  check(top.n < 80 && Math.abs(top.height - N * top.pitch) < top.pitch, `${tag}: ${top.n} of ${N} rows are drawn, the list is as long as all of them (${Math.round(top.height)} px)`);
  const jump = (y) => p.evaluate((to) => new Promise((go) => { (innerWidth < 600 ? document.getElementById("app-main") : document.scrollingElement).scrollTop = to; requestAnimationFrame(() => requestAnimationFrame(go)); }), y);
  let worst = 0, uneven = 0;
  for (const y of [40000, 41000, 20000, 90000, 9e6, 300, 60000]) { await jump(y); const l = await look(); worst = Math.max(worst, l.gapTop, l.gapEnd); if (!l.even || Math.abs(l.first) > 1.5) uneven++; }
  check(worst < 1 && uneven === 0, `${tag}: after a jump the rows are there at once, each in its place (${Math.round(worst)} px empty, ${uneven} times uneven)`);
  let gap = 0;
  for (let i = 0; i < 40; i++) { await jump(60000 + i * 260); const l = await look(); gap = Math.max(gap, l.gapTop, l.gapEnd); }
  check(gap < 1, `${tag}: a fast scroll shows no empty room`);
  const mid = await look();
  check(mid.pos === String(mid.i0 + 1) && mid.size === String(N), `${tag}: a screen reader hears ${mid.pos} of ${mid.size}`);
  await p.evaluate(() => { location.hash = "#/settings"; });
  await sleep(500);
  check(await p.evaluate(() => !document.querySelector("[data-page=library]").checkVisibility({ contentVisibilityAuto: true }) || !document.querySelector("[data-page=library] [data-pick-index]").checkVisibility()), `${tag}: the library is out of sight behind Settings`);
  await p.evaluate(() => { location.hash = "#/library/all"; });
  await sleep(400);
  const back = await look();
  check(mid.scroll > 60000 && Math.abs(back.scroll - mid.scroll) < 2 && back.gapTop < 1 && back.gapEnd < 1, `${tag}: back from another tab: the same place (${Math.round(back.scroll)} of ${Math.round(mid.scroll)})`);

  if (!phone) {
    await jump(0);
    await sleep(300);
    await p.locator('[data-pick-index="3"] [data-row-main]').click({ modifiers: ["Control"] });
    await jump(50000);
    const far = (await look()).i0 + 20;
    await p.locator(`[data-pick-index="${far}"] [data-row-main]`).click({ modifiers: ["Shift"] });
    check(await p.getByText(`${far - 2} Selected`).isVisible(), `a range over rows that are not drawn: ${far - 2} Selected`);
    await p.getByRole("button", { name: "Actions" }).click();
    await p.getByRole("menuitem", { name: "Select All" }).click();
    check(await p.getByText(`${N} Selected`).isVisible(), "Select All takes all of them");
    await p.keyboard.press("Escape");
    await jump(0);
    await sleep(300);
    await p.getByRole("searchbox").first().fill("Song 149");
    await sleep(400);
    check(await p.locator("[data-pick-index]").count() === 11, "a search shows all its 11 tracks");
    await p.getByRole("searchbox").first().fill("");
    await sleep(400);
    check((await look()).n > 11, "cleared: the long list again");
  }
  await windows(p, tag);
  await srv.stop();
}
finish(() => browser.close());
