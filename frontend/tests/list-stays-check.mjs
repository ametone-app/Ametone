// LIB-83: a list on screen stays when the server does not answer a refresh; a playlist that is gone says so, one that could
// not be asked for says that, with Retry. Usage: AMETONE_PYTHON=<python> node frontend/tests/list-stays-check.mjs
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const pw = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("list-stays");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 5, 220);
for (const [i, t] of ["Bravo", "Alpha"].entries()) await srv.upload({ id: `stay${i}`, title: t, audio: mp3 });
const ids = (await srv.items()).map((t) => t.track_id);
const pl = await srv.api("POST", "/playlists", { name: "Focus" });
for (const track_id of ids) await srv.api("POST", `/playlists/${pl.id}/tracks`, { track_id });
const browser = await pw.chromium.launch({ args: ["--mute-audio"] });
const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
await ctx.addInitScript(() => localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")));
const p = await ctx.newPage();
let down = false, asked = 0;
await p.route(/\/(library|playlists|stats)(\/[^/?]+)?(\?.*)?$/, (r) => (r.request().resourceType() !== "fetch" || !down ? r.continue() : (asked++, r.fulfill({ status: 503, body: "" }))));
const sees = (t) => p.getByText(t, { exact: true }).first().isVisible();
const go = (h) => p.evaluate((h) => { location.hash = h; }, h);
await p.goto(`${srv.base}/#/library/all`);
await p.getByText("Alpha", { exact: true }).first().waitFor();
await go(`#/library/playlist/${pl.id}`);
await p.getByRole("heading", { name: "Focus" }).waitFor();
await go("#/stats");
await sleep(1500);
down = true;
await sleep(16000); // the lists count as old now
for (const [h, t] of [["#/library/all", "Alpha"], [`#/library/playlist/${pl.id}`, "Bravo"]]) {
  await go(h);
  await sleep(1500);
  check(await sees(t), `${h.split("/").slice(2, 3)}: the tracks stay on screen (${asked} requests failed)`);
}
await go("#/import");
await sleep(400);
await go("#/stats");
await sleep(1500);
check(!(await p.getByText(/Stats are not available/).isVisible()), "Stats keep their last numbers");
check(asked > 0, "the lists were asked for meanwhile");
const q = await ctx.newPage();
await q.route(/\/playlists\/[^/?]+$/, (r) => (r.request().resourceType() === "fetch" && down ? r.fulfill({ status: 503, body: "" }) : r.continue()));
await q.goto(`${srv.base}/#/library/playlist/${pl.id}`);
check(await until(() => q.getByText("Could not load the playlist").isVisible(), 20000), "a playlist not held here: it could not be loaded");
check(!(await q.getByText("Playlist not found").isVisible()), "and it is not called deleted");
down = false;
await q.getByRole("button", { name: "Retry" }).last().click();
check(await until(() => q.getByText("Alpha", { exact: true }).first().isVisible(), 5000), "Retry opens it");
await q.goto(`${srv.base}/#/library/playlist/nothing`);
check(await until(() => q.getByText("Playlist not found").isVisible(), 8000), "one that is gone says so");
await browser.close();
await srv.stop();
finish();
