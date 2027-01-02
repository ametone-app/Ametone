// VIS-47: a window keeps its place and size while its tabs, pages, steps and searches change what is in it.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/window-size-check.mjs   (AMETONE_UI_DIR=<build> for another build)
import os from "node:os";
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("windows");
let browser;
process.on("uncaughtException", async (e) => { console.error(e); await browser?.close(); await srv.stop(); process.exit(1); });
const mp3 = path.join(os.tmpdir(), `ametone-windows-${process.pid}.mp3`);
tone(mp3, 3);
await Promise.all(Array.from({ length: 16 }, (_, i) => srv.upload({ id: `win${i}`, title: `Song ${i}`, artist: `Artist ${i % 12}`, audio: mp3 })));
const items = await srv.items();
for (const [i, t] of items.entries()) await srv.api("PATCH", `/library/${t.id}`, { genres: [`Genre ${i % 9}`] });
browser = await chromium.launch({ args: ["--mute-audio"] });

for (const [width, height, scale] of [[1600, 900, 1], [1280, 720, 1.25], [390, 844, 3]]) {
  const phone = width < 500, tag = `${width}x${height}`;
  const ctx = await newContext(browser, { viewport: { width, height }, serviceWorkers: "block", hasTouch: phone, isMobile: phone, deviceScaleFactor: scale });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const win = p.getByRole("dialog").last(), btn = (name) => win.getByRole("button", { name, exact: true });
  const box = async () => { await p.waitForTimeout(350); const b = await win.boundingBox(); return [b.y, b.height, b.x, b.width]; };
  const same = (a, b, what) => check(a.every((n, i) => Math.abs(n - b[i]) < 0.1), `${tag}: ${what} (${a.map((n) => n.toFixed(2))} / ${b.map((n) => n.toFixed(2))})`);
  const go = async (hash) => { await p.goto("about:blank"); await p.goto(`${srv.base}/#/${hash}`); await p.waitForTimeout(700); };
  const sources = async () => { await go("library/all"); if (phone) await p.locator("[data-lists]").first().click(); };

  await sources();
  await p.getByRole("button", { name: "New Playlist" }).first().click();
  await win.locator("label").filter({ hasText: /^Dynamic$/ }).click();
  for (let n = 0; n < 3; n++) {
    const form = await box();
    await btn("Add Rule").click();
    same(form, await box(), `New Playlist with ${n} rules and New Rule`);
    const boxes = win.getByRole("checkbox");
    for (let i = 0; i < 6; i++) await boxes.nth(i).click();
    same(form, await box(), "six values picked");
    const [list, done] = [await win.getByRole("list", { name: "Values in the library" }).boundingBox(), await btn("Done").boundingBox()];
    check(list.y + list.height < done.y, `${tag}: the list ends above the buttons`);
    await btn("Done").click();
  }
  for (const line of [/^Match/, /^Sort/, /^Limit/]) {
    const form = await box();
    await win.getByRole("button", { name: line }).first().click();
    same(form, await box(), `New Playlist and ${line.source.slice(1)}`);
    await btn("Back to the playlist").click();
  }

  await sources();
  await p.getByRole("button", { name: "New Shared List" }).first().click();
  const choose = await box();
  await win.getByText("Pick Tracks").click();
  same(choose, await box(), "New Shared List and Pick Tracks");
  for (const q of ["Song 1", "nothing"]) { await win.getByRole("textbox").fill(q); same(choose, await box(), `Pick Tracks, "${q}" searched`); }

  await go("library/all");
  await p.getByRole("button", { name: /^Filter/ }).first().click();
  await p.getByRole("button", { name: "Batch Edit Metadata" }).click();
  const batch = await box();
  for (const r of await win.getByRole("radio").all()) { await r.click({ force: true }); same(batch, await box(), `Batch Edit, ${await r.getAttribute("value")}`); }

  await go("settings/offline");
  const add = p.getByRole("button", { name: "Add Downloads" }).filter({ visible: true }).first();
  await add.click();
  const kept = await box();
  for (const r of await win.getByRole("radio").all()) { await r.click({ force: true }); same(kept, await box(), `Add Downloads, ${await r.getAttribute("value")}`); }
  await win.getByRole("searchbox").fill("nothing");
  same(kept, await box(), "Add Downloads, nothing found");

  await go(`library/edit/${items[0].id}`);
  await p.getByRole("button", { name: "From Library" }).click();
  await win.getByText("Song 3", { exact: true }).waitFor();
  const copy = await box();
  await win.getByRole("textbox").fill("nothing");
  same(copy, await box(), "Copy From Library, nothing found");
  await win.getByRole("textbox").fill("Song 3");
  await win.getByText("Song 3", { exact: true }).click();
  await win.getByText("From this track").waitFor();
  same(copy, await box(), "Copy From Library and its track");
  await ctx.close();
}
await browser.close();
await srv.stop();
finish();
