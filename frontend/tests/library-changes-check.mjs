// SRV-46: Library Changes in Server Storage tells waiting, failed, never written and all written apart. Phone and computer.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/library-changes-check.mjs [folder for pictures]
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2], srv = await startBackend("library-changes");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const none = { files: 0, file_updates: 0, failed_files: 0, failed_updates: 0, last_flush: null }, now = Math.floor(Date.now() / 1000);
const STATES = [
  ["never", none, /None yet/, /Never written so far\./],
  ["first ones wait", { ...none, files: 2 }, /2 waiting/, /Never written so far\./],
  ["waiting", { ...none, files: 3, file_updates: 1, last_flush: now }, /4 waiting/, /All were last written today, /],
  ["failed", { ...none, files: 3, file_updates: 2, failed_updates: 1, last_flush: now - 9 * 86400 }, /1 failed · 4 waiting/, /music files did not take.*tries again\. All were last written \D*\d/],
  ["written", { ...none, last_flush: now }, /All written/, /^(?!.*tries again).*last written today, /],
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
    const text = (await row.innerText()).replace(/\s+/g, " "), said = text.replace(/^.*?Library Changes/, "");
    check(value.test(text) && line.test(said), `${tag}: ${name} (${text})`);
    if (name === "failed") {
      check(await row.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${tag}: it fits`);
      if (shots) { await row.evaluate((e) => e.scrollIntoView({ block: "center" })); await p.screenshot({ path: path.join(shots, `changes-${tag}.png`) }); }
    }
  }
  await ctx.close();
}
await finish(async () => { await browser.close(); await srv.stop(); });
