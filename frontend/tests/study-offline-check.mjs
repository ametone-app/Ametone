// STY-04, SRV: Study's first session after the page was loaded without a network, also after an update, and with its clock
// worker unable to load; the rounds follow the clock. Usage: AMETONE_PYTHON=<python> node frontend/tests/study-offline-check.mjs
// (a fresh `npm run build`; AMETONE_UI_DIR names another build folder)
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, REPO, reporter, sleep, startBackend, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const built = process.env.AMETONE_UI_DIR || path.join(REPO, "frontend/dist");
const ui = fs.mkdtempSync(path.join(process.env.TMPDIR || "/tmp", "ametone-ui-"));
fs.cpSync(built, ui, { recursive: true });
const srv = await startBackend("study-offline", { AMETONE_UI_DIR: ui });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio"] });

const time = (p) => p.getByRole("timer").first().innerText();
const press = (p, name) => p.getByRole("button", { name, exact: true }).last().click({ timeout: 8000 });
const kept = (p) => p.evaluate(async () => (await (await caches.open("ametone-shell-v1")).keys()).map((r) => new URL(r.url).pathname));
const runs = async (p) => { const a = await time(p); return until(async () => (await time(p)) !== a, 4000); };
const workers = fs.readdirSync(path.join(ui, "assets")).filter((f) => /worker/i.test(f)).map((f) => `/assets/${f}`);

const ctx = await newContext(browser, { viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
await p.goto(`${srv.base}/#/study`);
await p.evaluate(() => navigator.serviceWorker.ready);
check(await until(async () => { const k = await kept(p); return workers.every((w) => k.includes(w)); }, 10000), `after one visit every worker of the build is kept (${workers.length})`);
await srv.down();
await p.reload();
await press(p, "Start Session");
check(await runs(p), `the first session after a load without a server runs (${await time(p)})`);
await p.reload();
const still = await time(p);
await sleep(1500);
check((await time(p)) === still && still !== "25:00", `loaded again it waits, paused (${still})`);
const forget = (pg) => pg.addInitScript(() => { if (sessionStorage.getItem("fresh")) { localStorage.removeItem("ametone.study.session"); sessionStorage.removeItem("fresh"); } });
await forget(p); // the next load starts without a session

// An update: the clock's file has another name.
const old = workers.find((w) => /clock/.test(w)), fresh = old.replace(/-[^-]+\.js$/, "-UPDATED1.js");
fs.renameSync(path.join(ui, old), path.join(ui, fresh));
for (const f of [path.join(ui, "index.html"), ...fs.readdirSync(path.join(ui, "assets")).filter((f) => f.startsWith("index-") && f.endsWith(".js")).map((f) => path.join(ui, "assets", f))]) {
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replaceAll(path.basename(old), path.basename(fresh)));
}
await srv.back();
await p.evaluate(() => sessionStorage.setItem("fresh", "1"));
await p.reload();
check(await until(async () => { const k = await kept(p); return k.includes(fresh) && !k.includes(old); }, 10000), "an update brings its own worker and drops the old one");
await srv.down();
await p.reload();
await press(p, "Start Session");
check(await runs(p), "and the first session without a server runs after it");
await ctx.close();
await srv.back();

// The worker cannot load at all.
const ctx2 = await newContext(browser, { viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
await ctx2.addInitScript(() => { const now = Date.now; window.AHEAD = 0; Date.now = () => now() + window.AHEAD; });
await ctx2.route(/clock\.worker/, (r) => r.abort());
const q = await ctx2.newPage();
await q.goto(`${srv.base}/#/study`);
await press(q, "Start Session");
check(await runs(q), "without its worker the page keeps the time");
await q.evaluate(() => { window.AHEAD += 25 * 60_000; });
check(await until(async () => /^0?[45]:\d\d$/.test(await time(q)), 3000), `the round's end begins the break (${await time(q)})`);
await q.evaluate(() => { window.AHEAD += 5 * 60_000 + 3000; document.dispatchEvent(new Event("visibilitychange")); });
await sleep(150);
check(/^24:5\d$/.test(await time(q)), `seen again after a sleep it is right at once (${await time(q)})`);
await press(q, "Pause Session");
const held = await time(q);
await sleep(1500);
check((await time(q)) === held, "Pause stops it");
finish(async () => { await browser.close(); await srv.stop(); fs.rmSync(ui, { recursive: true, force: true }); });
