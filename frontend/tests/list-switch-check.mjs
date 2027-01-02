// LIB-81: switching lists on a slow server: the header and the search field are there in every drawn frame, in one place.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/list-switch-check.mjs
import os from "node:os";
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("switch");
let browser;
process.on("uncaughtException", async (e) => { console.error(e); await browser?.close(); await srv.stop(); process.exit(1); });
const file = path.join(os.tmpdir(), `ametone-switch-${process.pid}.mp3`);
tone(file, 40);
await Promise.all([0, 1, 2, 3].map((i) => srv.upload({ id: `sw${i}`, title: `Song ${i}`, audio: file })));
const items = await srv.items();
for (const [i, t] of items.entries()) await srv.api("PATCH", `/library/${t.id}`, { artists: [i % 2 ? "Ann" : "Bob"], genres: [i < 2 ? "Pop" : "Folk"] });
const ids = items.map((t) => t.track_id);
const made = [];
for (const name of ["First", "Second"]) {
  const pl = await srv.api("POST", "/playlists", { name, kind: "manual" });
  for (const id of ids.slice(0, 3)) await srv.api("POST", `/playlists/${pl.id}/tracks`, { track_id: id });
  made.push(pl);
}
const pop = await srv.api("POST", "/playlists", { name: "Pop Mix", kind: "dynamic", filters: [{ field: "genre", value: "Pop" }], sort: {} });
browser = await chromium.launch({ args: ["--mute-audio"] });

/** Goes to a list and notes, frame by frame, the open list's name, the search field's top and the placeholder rows. */
const watch = (p, hash) => p.evaluate((h) => new Promise((done) => {
  const seen = [], t0 = performance.now();
  location.hash = h;
  const look = () => {
    const search = [...document.querySelectorAll('input[placeholder="Search your library"]')].at(-1);
    const at = { name: document.querySelector("header[data-pane=header] h1")?.textContent ?? "", y: search ? Math.round(search.getBoundingClientRect().top * 10) / 10 : -1, rows: document.querySelectorAll("[aria-label=\"Loading tracks\"]").length, tracks: document.querySelector("header[data-pane=header] :is([data-list-waits], [data-list-stats])")?.textContent ?? "" };
    if (JSON.stringify(at) !== JSON.stringify(seen.at(-1))) seen.push(at);
    if (performance.now() - t0 < 900) requestAnimationFrame(look); else done(seen);
  };
  requestAnimationFrame(look);
}), hash);

for (const width of [1280, 390]) {
  const ctx = await newContext(browser, { viewport: { width, height: 844 }, serviceWorkers: "block", hasTouch: width < 500 });
  const p = await ctx.newPage();
  let slow = 400;
  await ctx.route(/\/playlists\/[^/?]+$/, async (r) => { await new Promise((ok) => setTimeout(ok, slow)); await r.continue().catch(() => {}); });
  const opened = async () => { await p.goto("about:blank"); const lists = p.waitForResponse((r) => new URL(r.url()).pathname === "/playlists"); await p.goto(`${srv.base}/#/library/browse/genre/Pop`); await p.locator("header h1", { hasText: "Pop" }).waitFor(); await lists; await p.waitForTimeout(60); };
  await opened();
  // A start on a playlist, before its name is known.
  await p.goto("about:blank");
  await p.goto(`${srv.base}/#/library/playlist/${made[0].id}`);
  await p.locator("header[data-pane=header] h1").waitFor();
  const top = () => p.getByPlaceholder("Search your library").last().boundingBox().then((b) => b.y);
  const before = await top();
  await p.locator("main").getByText(items[0].title, { exact: true }).last().waitFor();
  check(before === await top(), `${width}: a start on a playlist: the search field stays where it is`);
  await opened();
  const bad = (seen, first = 0) => seen.slice(first).filter((s) => !s.name || s.y !== seen.at(-1).y);
  // Pressed before its tracks came: the header is there at once with its count.
  const early = await watch(p, `#/library/playlist/${made[1].id}`);
  check(bad(early).length === 0 && early.at(-1).name === "Second", `${width}: a playlist whose tracks are still on their way keeps the header and the search field in place ${JSON.stringify(early)}`);
  check(early.some((s) => s.name === "Second" && s.rows && s.tracks.startsWith("3 tracks")), `${width}: its number of tracks is there before they are`);
  await opened();
  const rules = await watch(p, `#/library/playlist/${pop.id}`);
  check(bad(rules).length === 0 && rules.every((s) => !s.rows), `${width}: a dynamic playlist opens at once, without placeholder rows`);
  // All fetched by now, one after another.
  slow = 0;
  await p.waitForTimeout(1300);
  slow = 400;
  for (const [what, to] of [["genre to artist", "browse/artist/Ann"], ["artist to genre", "browse/genre/Folk"], ["genre to playlist", `playlist/${made[0].id}`], ["playlist to playlist", `playlist/${made[1].id}`], ["playlist to artist", "browse/artist/Bob"], ["artist to Favorites", "favorites"]]) {
    const seen = await watch(p, `#/library/${to}`);
    check(bad(seen).length === 0 && seen.every((s) => !s.rows), `${width}: ${what}: no frame without the header, nothing moves${bad(seen).length ? ` ${JSON.stringify(seen)}` : ""}`);
  }
  await ctx.close();
}
await browser.close();
await srv.stop();
finish();
