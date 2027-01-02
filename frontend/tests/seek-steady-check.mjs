// PLY-71: the position slider, read in every frame while two devices of one real server hand the player over: it never
// falls to the start, it moves on between two reports, a jump glides, a press on the bar glides there shortly, a small step back does not show, a new track starts at its beginning.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/seek-steady-check.mjs [app or client build]   (BROWSER=firefox; with a
// build also a change of the server's address)
import http from "node:http";
import path from "node:path";
import { loadPlaywright, reporter, sleep, serveDir, startBackend, tone, until } from "./guard-lib.mjs";

const pw = await loadPlaywright();
const { check: tell, finish } = reporter();
const check = (ok, what, how) => tell(ok, how ? `${what} (${how})` : what);
const srv = await startBackend("seek-steady");
const wav = path.join(srv.dir, "a.mp3");
tone(wav, 240, 220);
for (const [i, t] of ["Bravo", "Alpha"].entries()) {
  await srv.upload({ id: `seek${i}`, title: t, audio: wav });
  await sleep(1100);
}
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });

// Both devices load slowly: what the slider shows meanwhile is the point.
const U = new URL(srv.base);
const slow = http.createServer((q, r) => setTimeout(() => {
  const u = http.request({ host: U.hostname, port: U.port, path: q.url, method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); a.on("error", () => r.destroy()); });
  u.on("error", () => (r.headersSent ? r.destroy() : r.writeHead(503).end()));
  q.pipe(u);
  r.on("close", () => u.destroy());
}, /\/audio/.test(q.url) ? 700 : 0));
await new Promise((d) => slow.listen(0, "127.0.0.1", d));
const BASE = `http://127.0.0.1:${slow.address().port}`;

const kind = process.env.BROWSER === "firefox" ? "firefox" : "chromium";
const browser = await pw[kind].launch(kind === "chromium" ? { args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] }
  : { firefoxUserPrefs: { "media.volume_scale": "0", "media.autoplay.default": 0 } });
async function open(calm = false, page = BASE, link = null) {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: "block" });
  const p = await ctx.newPage();
  await p.addInitScript(({ calm, link }) => {
    if (link && !localStorage.getItem("ametone.server")) localStorage.setItem("ametone.server", JSON.stringify(link));
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    localStorage.setItem("ametone.backdrop", JSON.stringify({ look: "none" })); // more frames without a graphics chip
    if (calm) localStorage.setItem("ametone.minimal", '{"mode":"custom","hidden":["motion"]}');
    const A = window.Audio;
    window.__els = [];
    window.Audio = function (...a) { const e = new A(...a); window.__els.push(e); return e; };
    window.__seen = [];
    const look = () => {
      const s = document.querySelector("[data-np-panel] [role=slider][aria-label=Seek], [data-np-panel] input[aria-label=Seek]");
      if (s) window.__seen.push([Number(s.getAttribute("aria-valuenow") ?? s.value), Number(s.getAttribute("aria-valuemax") ?? s.max)]);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, { calm, link });
  await p.goto(`${page}/#/library/all`);
  await p.getByText("Alpha", { exact: true }).first().waitFor();
  await sleep(1000);
  return p;
}
const panel = (p) => p.locator("[data-np-panel]");
const press = (p, name) => panel(p).getByRole("button", { name, exact: true }).click();
const sounds = (p) => p.evaluate(() => window.__els.some((x) => !x.paused && x.currentTime > 0));
const fresh = (...ps) => Promise.all(ps.map((p) => p.evaluate(() => void (window.__seen = []))));
/** What the slider showed since `fresh`: lowest, highest, first, last, the lowest length, and the values between two. */
const seen = (p) => p.evaluate(() => {
  const at = window.__seen.map((x) => x[0]);
  return { n: at.length, low: Math.min(...at), high: Math.max(...at), last: at.at(-1), length: Math.min(...window.__seen.map((x) => x[1])),
    back: Math.max(0, ...at.slice(1).map((v, i) => at[i] - v)), values: [...new Set(at.map((v) => v.toFixed(1)))].map(Number) };
});
const say = (s) => `${s.n} frames, ${s.low.toFixed(1)} to ${s.high.toFixed(1)}, length ${s.length.toFixed(0)}`;
/** Seek by the arrows of the page, far enough to be a jump. */
const forward = async (p) => { const s = panel(p).getByRole("slider", { name: "Seek" }); await s.focus(); for (let i = 0; i < 3; i++) await p.keyboard.press("PageUp"); };

/** Pick this device in its Play On list. */
async function bring(p) {
  await panel(p).getByRole("button", { name: /^(Play on another device|Playing on )/ }).click();
  await p.getByRole("menuitem").filter({ hasText: "This device" }).click();
}

const a = await open(), b = await open();
await a.getByText("Alpha", { exact: true }).first().click();
await sleep(2500);
await fresh(b);
await forward(a);
await sleep(1500);
let s = await seen(b);
let between = s.values.filter((v) => v > s.low + 5 && v < s.high - 5).length;
check(s.high > 80 && between >= 2, "a jump made on another device glides there", `${say(s)}, ${between} between`);

/** How often the slider shows another place in two seconds of playing, and its longest step in seconds. */
const steps = async (p) => {
  await fresh(p);
  await sleep(2000);
  return p.evaluate(() => {
    const at = window.__seen.map((x) => x[0]).filter((v, i, all) => v !== all[i - 1]);
    return { n: at.length, most: Math.max(...at.slice(1).map((v, i) => v - at[i])) };
  });
};
for (const [p, name] of [[a, "the playing device"], [b, "a device that only shows it"]]) {
  const t = await steps(p);
  check(t.n >= 14 && t.most < 0.24, `it moves gradually on ${name}`, `${t.n} places in 2 s, longest step ${t.most.toFixed(2)} s`);
}
{
  const bar = await panel(a).getByRole("slider", { name: "Seek" }).evaluate((e) => { const r = e.closest('[role="group"]').getBoundingClientRect(); return { x: r.x, y: r.y + r.height / 2, w: r.width }; });
  const caret = () => a.evaluate(() => { const r = document.querySelector("[data-np-panel] [role=slider][aria-label=Seek]").getBoundingClientRect(); return r.x + r.width / 2; });
  await a.evaluate(() => {
    window.__caret = [];
    const t0 = performance.now(), go = () => { const r = document.querySelector("[data-np-panel] [role=slider][aria-label=Seek]").getBoundingClientRect(); window.__caret.push([Math.round(performance.now() - t0), r.x + r.width / 2]); if (performance.now() - t0 < 1500) requestAnimationFrame(go); };
    go();
  });
  const to = bar.x + bar.w * 0.2, was = await caret();
  await a.mouse.move(to, bar.y);
  await a.mouse.down();
  await sleep(40);
  await a.mouse.up();
  await sleep(1500);
  const way = await a.evaluate(() => window.__caret), low = Math.min(was, to) + 5, high = Math.max(was, to) - 5;
  const mid = way.filter(([, x]) => x > low && x < high);
  check(mid.length >= 2 && mid.at(-1)[0] - mid[0][0] < 200 && Math.abs(way.at(-1)[1] - to) < 6, "a press on the bar glides there shortly", `${mid.length} places between, ${mid.length ? mid.at(-1)[0] - mid[0][0] : 0} ms`);
  await a.mouse.down();
  await sleep(200);
  await a.mouse.move(to + 60, bar.y, { steps: 3 });
  await sleep(50);
  check(Math.abs(await caret() - to - 60) < 2, "a drag keeps the playhead under the pointer", `${(await caret() - to - 60).toFixed(1)} px away`);
  await a.mouse.up();
  await sleep(1200);
}

for (const [p, name] of [[b, "to the second device"], [a, "and back"]]) {
  const from = (await seen(p)).last;
  await fresh(a, b);
  await bring(p);
  await sleep(2500);
  const here = await seen(p), there = await seen(p === a ? b : a);
  check(await sounds(p), `playing, ${name}: the sound is there`);
  check(here.low > from - 2 && here.length > 200, `playing, ${name}: the slider never falls back on the new device`, say(here));
  check(there.low > from - 2 && there.length > 200, `playing, ${name}: nor on the old one`, say(there));
  check(here.back < 0.05, `playing, ${name}: no step back shows`, `largest ${here.back.toFixed(2)} s`);
}

await press(a, "Pause");
await sleep(700);
for (const [p, name] of [[b, "to the second device"], [a, "and back"]]) {
  const from = (await seen(p)).last;
  await fresh(a, b);
  await bring(p);
  await sleep(700);
  await press(p, "Play");
  await sleep(1800);
  const here = await seen(p), there = await seen(p === a ? b : a);
  check(here.low > from - 2 && here.length > 200 && await sounds(p), `paused, then Play, ${name}: the slider goes on from its place`, say(here));
  check(there.low > from - 2 && there.length > 200, `paused, then Play, ${name}: also on the old one`, say(there));
  await press(p, "Pause");
  await sleep(700);
}

await press(a, "Play");
await sleep(1200);
await fresh(a);
await sleep(400);
await a.evaluate(() => { const e = window.__els.find((x) => !x.paused && x.currentTime > 20); e.currentTime -= 0.9; });
await sleep(1600);
s = await seen(a);
check(s.back < 0.05, "a small correction does not show", `largest step back ${s.back.toFixed(2)} s`);

await fresh(a, b);
const place = (await a.evaluate(() => window.__els.find((x) => !x.paused && x.currentTime > 20).currentTime));
await srv.down();
await sleep(2500);
await srv.back();
await sleep(6000);
for (const [p, name] of [[a, "the playing device"], [b, "the other device"]]) {
  s = await seen(p);
  check(s.low > place - 2 && s.length > 200, `the server away and back: ${name} keeps its place`, say(s));
}

const start = (await seen(a)).last;
await fresh(a);
const bar = panel(a).getByRole("slider", { name: "Seek" }), box = await bar.evaluate((e) => { while (e.getBoundingClientRect().width < 150) e = e.parentElement; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await a.mouse.click(box.x + box.w * 0.9, box.y + box.h / 2);
await sleep(900);
s = await seen(a);
between = s.values.filter((v) => v > start + 8 && v < s.high - 8).length;
check(s.high > start + 30 && !between, "your own press on the slider is there at once", `${start?.toFixed(1)} to ${s.high.toFixed(1)}, ${between} between`);

await fresh(a);
await a.getByText("Bravo", { exact: true }).first().click();
await sleep(2200);
s = await seen(a);
between = s.values.filter((v) => v > 6 && v < s.high - 6).length;
check(s.last < 4 && !between && s.length > 200, "a new track starts at its beginning", `${say(s)}, ${between} between`);

const c = await open(true);
await fresh(c);
await forward(a);
await sleep(1500);
s = await seen(c);
between = s.values.filter((v) => v > s.low + 8 && v < s.high - 8).length;
check(s.high > 60 && between <= 2, "Minimal: a jump does not glide", `${say(s)}, ${between} between`);

if (process.argv[2]) {
  // The address in use stops answering while the music plays: the server's other address takes over.
  const d = await open(false, await serveDir(path.resolve(process.argv[2])), { base: BASE, token: "", addresses: [BASE, srv.base] });
  await d.getByText("Alpha", { exact: true }).first().click();
  await sleep(2000);
  await forward(d);
  await sleep(1000);
  const from = (await seen(d)).last;
  await fresh(d);
  slow.closeAllConnections();
  slow.close();
  const moved = await until(() => d.evaluate((b) => window.__els.some((x) => !x.paused && x.src.startsWith(b)), srv.base), 60_000);
  await sleep(1500);
  s = await seen(d);
  check(moved && s.low > from - 2 && s.length > 200 && await sounds(d), "a change of the server's address: the slider keeps its place", `from ${from}, ${say(s)}`);
}

await browser.close();
slow.closeAllConnections();
slow.close();
await srv.stop();
finish();
