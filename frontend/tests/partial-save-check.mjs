// SRV-44, NTC-02: a save whose record could not be written has its line in the capsule, and Retry finishes it.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/partial-save-check.mjs   (a fresh `npm run build`, ffmpeg)
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const SHOTS = process.env.SHOTS;
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("partial-save");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const audio = path.join(srv.dir, "a.mp3"), records = path.join(srv.dir, "music", ".ametone", "meta");
tone(audio, 2);
await srv.upload({ id: "one", title: "One", audio });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const p = await (await newContext(browser, { viewport: { width: 390, height: 844 }, serviceWorkers: "block" })).newPage();
await p.goto(`${srv.base}/#/import`);

fs.chmodSync(records, 0o555);
await p.locator("input[type=file]").first().setInputFiles(audio);
await p.getByRole("textbox", { name: "Title", exact: true }).fill("Two");
const save = p.getByRole("button", { name: /^Save/ }).last();
await until(async () => save.isEnabled(), 15000);
await save.click();
const text = p.getByText("not in your library yet").first();
check(await text.waitFor({ timeout: 20000 }).then(() => true, () => false), "a save without its record says so");
check((await p.getByText("Saved to your library").count()) === 0, "and does not say it is saved");
const line = p.locator("[data-going-line=repairs]");
await sleep(4500);
await p.getByRole("button", { name: "Show What Is Going On" }).click();
check(/1 Song Not in the Library Yet/.test((await line.textContent({ timeout: 10000 })) ?? ""), "the capsule has its line");
await sleep(500);
if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "partial-save.png") });
await line.getByRole("button", { name: "Retry" }).click();
check(await p.getByText("could not be written yet").first().waitFor({ timeout: 8000 }).then(() => true, () => false), "Retry that does not work yet says so, and the line stays");
check((await line.count()) === 1, "the line is still there");
fs.chmodSync(records, 0o755);
await line.getByRole("button", { name: "Retry" }).click();
check(await until(async () => (await srv.items()).length === 2, 8000), "Retry brings it into the library");
check(await until(async () => (await line.count()) === 0, 8000), "and its line goes");
finish(async () => { await browser.close(); await srv.stop(); });
