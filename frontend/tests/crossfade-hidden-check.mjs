// PLY-41 in the Android app's page: songs fade into each other also with the page out of sight, over several changes, and an
// output that stops in the middle of a fade leaves the next song at full volume.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/crossfade-hidden-check.mjs <app build>   (Chromium, muted, about 60 s)
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, reporter, serveDir, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const dir = process.argv[2], SECONDS = 2;
if (!dir || !fs.existsSync(path.join(dir, "index.html"))) { console.error("usage: node crossfade-hidden-check.mjs <app build>"); process.exit(2); }
const { chromium, devices } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("fade"), site = await serveDir(dir);
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
try {
  for (const [i, n] of ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot"].entries()) {
    const f = path.join(srv.dir, `${n}.mp3`);
    tone(f, 14, 300 + 60 * i);
    await srv.upload({ id: `fade${i}`, title: n, audio: f });
  }
  const ctx = await browser.newContext({ ...devices["Pixel 7"], serviceWorkers: "block" });
  await ctx.addInitScript(([base, secs]) => {
    localStorage.setItem("ametone.server", JSON.stringify({ base, token: "", mediaKey: "", addresses: [base] }));
    localStorage.setItem("ametone.shared", "off");
    localStorage.setItem("ametone.crossfade", String(secs));
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    Object.defineProperty(Document.prototype, "visibilityState", { get: () => (window.away ? "hidden" : "visible") });
    Object.defineProperty(Document.prototype, "hidden", { get: () => !!window.away });
  }, [srv.base, SECONDS]);
  const p = await ctx.newPage(), errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${site}/#/library/all`);
  await p.locator("[data-row-main]").filter({ hasText: "Tester" }).first().click();
  const report = () => p.evaluate(() => window.ametoneCrossfadeReport());
  const one = async () => { const r = await report(), on = r.elements.filter((e) => !e.paused && e.src); return !r.fading && on.length === 1 ? on[0] : null; };
  check(await until(async () => (await one())?.time > 0.3), "a song plays");
  await p.evaluate(() => { window.away = true; document.dispatchEvent(new Event("visibilitychange")); });

  for (let n = 1; n <= 3; n++) {
    const before = (await one())?.src;
    await p.evaluate((s) => window.ametoneCrossfadeSeek(s), SECONDS + 1.2);
    let together = 0, quiet = 0, low = 9, high = 0;
    for (const t = Date.now(); Date.now() - t < 6000; await sleep(50)) {
      const r = await report(), on = r.elements.filter((e) => !e.paused && e.src);
      if (on.length === 2) { together++; const power = on.reduce((a, e) => a + e.gain ** 2, 0); low = Math.min(low, power); high = Math.max(high, power); }
      if (!on.length || on[0].state !== "running") quiet++;
    }
    const after = await one();
    check(together > 20 && !quiet && low > 0.85 && high < 1.15, `out of sight, change ${n}: both sound together at even loudness (${low.toFixed(2)} to ${high.toFixed(2)}), no gap (${quiet})`);
    check(after && after.src !== before && after.gain > 0.98, `change ${n}: then the next one alone, at full volume`);
  }

  await p.evaluate((s) => window.ametoneCrossfadeSeek(s), SECONDS + 0.8);
  check(await until(async () => (await report()).elements.filter((e) => !e.paused && e.src).length === 2, 5000, 30), "another fade starts");
  await sleep(300);
  await p.evaluate(() => window.ametoneCrossfadeStop());
  const full = await until(async () => { const e = await one(); return e && e.gain > 0.98 && e.state === "running"; }, 1500, 30);
  const at = (await one())?.time;
  await sleep(700);
  check(full && (await one())?.time > at + 0.3, "the output stops in the middle of it: the next song goes on alone at full volume");
  check(!errors.length, `no page errors ${errors.join(" ")}`);
} catch (e) {
  check(false, String(e).slice(0, 400));
}
await finish(async () => { await browser.close(); await srv.stop(); });
