// SRV-46: Library Changes in Server Storage is a button with one word, and its window says what waits, what failed and why. Phone and computer.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/library-changes-check.mjs [folder for pictures]
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2], srv = await startBackend("library-changes");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const none = { files: 0, file_updates: 0, failed_files: 0, failed_updates: 0, last_flush: null }, now = Math.floor(Date.now() / 1000);
const STATES = [
  ["never", none, "Saved", /^Last Written Not Yet$/],
  ["first ones wait", { ...none, files: 2 }, "Waiting", /Not Yet Waiting 2 changes$/],
  ["waiting", { ...none, files: 1, last_flush: now }, "Waiting", /Last Written \d.* Waiting 1 change$/],
  ["drive away, all waits", { ...none, files: 3, last_flush: now, why: "away" }, "Waiting", /3 changes Reason The music drive isn't connected\. Ametone keeps trying\.$/],
  ["failed", { ...none, files: 3, file_updates: 2, failed_updates: 1, last_flush: now - 9 * 86400, why: "full" }, "Failed", /Last Written \D*\d.* Waiting 4 changes Failed 1 change Reason The music drive is full\./],
  ["an older server, a music file", { ...none, file_updates: 1, failed_updates: 1 }, "Failed", /Reason Some music files didn't take/],
  ["a word it does not know", { ...none, files: 1, failed_files: 1, why: "moon" }, "Failed", /Reason Some changes couldn't be written/],
  ["written", { ...none, last_flush: now }, "Saved", /^Last Written \d\d:\d\d( [AP]M)?$/],
];
for (const phone of [true, false]) {
  const ctx = await newContext(browser, { viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 850 }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" });
  const p = await ctx.newPage(), tag = phone ? "phone" : "computer";
  let writes = none;
  await p.route("**/cache/status", async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, json: { ...(await a.json()), writes } }); });
  for (const [name, w, value, line] of STATES) {
    writes = w;
    await p.goto(`${srv.base}/#/settings`);
    await p.reload();
    const row = p.locator("#settings-server [data-control-width]").filter({ hasText: "Library Changes" });
    await row.waitFor();
    const button = row.getByRole("button", { name: /^(Saved|Waiting|Failed)$/ });
    check((await button.innerText()).trim() === value, `${tag}: ${name}: ${value}`);
    const g = await row.evaluate((e) => { const [a, b] = [e.querySelector("label, [data-slot=label], span"), [...e.querySelectorAll("button")].at(-1)].map((x) => x.getBoundingClientRect()); return (a.top + a.bottom - b.top - b.bottom) / 2; });
    await button.scrollIntoViewIfNeeded(); await sleep(400);
    await button.click();
    const box = p.locator("[data-library-changes]"), said = await box.innerText().then((x) => x.replace(/\s+/g, " ").trim());
    check(line.test(said), `${tag}: ${name}: the window (${said})`);
    if (name === "failed") {
      const edge = await box.evaluate((e) => { const r = e.closest("[role=dialog]").getBoundingClientRect(); return r.left >= 12 && r.right <= innerWidth - 12 && r.bottom <= innerHeight; });
      check(edge && Math.abs(g) <= 1, `${tag}: it fits, the button level with the name (${g})`);
      if (shots) await p.screenshot({ path: path.join(shots, `changes-${tag}.png`) });
    }
  }
  await ctx.close();
}
await finish(async () => { await browser.close(); await srv.stop(); });
