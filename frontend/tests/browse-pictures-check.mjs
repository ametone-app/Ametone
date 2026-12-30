// LIB-86: Browse's pictures are there in the first frame after a switch between groups, also on the first visit of a group
// and after a memory cleanup. In data saver mode nothing is loaded before it is shown.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/browse-pictures-check.mjs
import { execFileSync } from "node:child_process";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("browse-pictures");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
// 12 albums, 12 artists, 12 genres, each with a picture of its own.
const KINDS = ["album", "artist", "genre"];
for (let i = 0; i < 36; i++) {
  const f = path.join(srv.dir, `t${i}.mp3`), kind = KINDS[Math.floor(i / 12)];
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=d=1", "-f", "lavfi", "-i", `color=c=0x${["ff4040", "40ff40", "ffff40"][Math.floor(i / 12)]}:s=600x600:d=1,noise=alls=60:allf=t:all_seed=${i + 1}`, "-frames:v", "1", "-map", "0:a", "-map", "1:v", "-c:v", "mjpeg", "-q:v", "3", "-disposition:v", "attached_pic", f]);
  await srv.upload({ id: `b${i}`, title: `T${i}`, artist: kind === "artist" ? `Artist ${10 + i}` : "", audio: f });
}
for (const it of await srv.items()) {
  const i = +it.title.slice(1), kind = KINDS[Math.floor(i / 12)];
  if (kind !== "artist") await srv.api("PATCH", `/library/${it.id}`, kind === "album" ? { album: `Album ${10 + i}` } : { genre: `Genre ${i}` });
}
// Seen once, a picture has its lasting address (`cover_hash`).
for (const it of await srv.items()) await fetch(`${srv.base}/library/${it.id}/cover?s=300&f=1`).then((r) => r.arrayBuffer());
await sleep(2000);
const browser = await chromium.launch({ args: ["--js-flags=--expose-gc"] });
for (const saver of [false, true]) {
  const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 }, serviceWorkers: "block" }), p = await ctx.newPage();
  p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  if (saver) await p.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true, addEventListener() {}, removeEventListener() {} } }));
  let asked = 0;
  await p.route(/\/(covers\/|library\/\d+\/cover)/, async (r) => { asked++; await sleep(250); await r.continue(); });
  await p.goto(`${srv.base}/#/library/all`);
  const tab = (n) => p.getByRole("radiogroup", { name: "Group by" }).locator("label", { hasText: n });
  await tab("Artists").waitFor();
  await sleep(4500);
  // Every frame: the pictures in sight in the row that cannot be drawn yet.
  await p.evaluate(() => {
    window.log = [];
    const f = () => { const im = [...document.querySelectorAll("section[aria-label=Browse] img")].filter((e) => e.getBoundingClientRect().left < e.closest("[data-flip]").parentElement.getBoundingClientRect().right); if (window.on) log.push([im.length, im.filter((e) => !e.complete || !e.naturalWidth || +getComputedStyle(e).opacity < 1).length]); requestAnimationFrame(f); };
    f();
  });
  const go = async (n) => {
    await p.evaluate(() => { log.length = 0; window.on = true; });
    await tab(n).click();
    await sleep(700);
    const l = await p.evaluate(() => { window.on = false; return log.slice(); });
    return { n: l.at(-1)[0], bad: l.filter((x) => x[1] > 0).length };
  };
  const before = asked, first = await go("Artists");
  if (saver) {
    check(first.bad > 0 && asked > before, `data saver: a group's pictures load when it is shown (${asked - before} asked)`);
    const again = [await go("Genres"), await go("Artists")].at(-1);
    check(again.bad === 0, "data saver: seen once, they are there at once");
  } else {
    check(first.n >= 4 && first.bad === 0, `a group shown for the first time has its pictures at once (${first.n} pictures, ${first.bad} frames without)`);
    let bad = 0;
    for (const n of ["Genres", "Albums", "Artists", "Genres", "Albums"]) bad += (await go(n)).bad;
    check(bad === 0, `through repeated switches no frame misses a picture (${bad})`);
    const c = await ctx.newCDPSession(p);
    bad = 0;
    for (const n of ["Artists", "Genres", "Albums"]) { await c.send("HeapProfiler.collectGarbage"); await sleep(400); bad += (await go(n)).bad; }
    check(bad === 0, `nor after a memory cleanup (${bad})`);
    check(asked === before, `and none is asked for again (${asked - before})`);
  }
  await ctx.close();
}
await browser.close();
finish(() => srv.stop());
