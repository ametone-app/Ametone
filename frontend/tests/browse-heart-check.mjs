// LIB-91: the toolbar's heart goes from Browse to Favorites and back, with search and filters; in a playlist it filters.
// LIB-85: the toolbar stands at one height in Browse and Favorites; on touch screens heart and ⋮ stand 36 px apart in every list.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/browse-heart-check.mjs [folder for screenshots]
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const out = process.argv[2];
const pw = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("browse-heart");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 90, 220);
for (const t of ["Alpha", "Alder", "Bravo", "Cedar", "Delta"]) await srv.upload({ id: `heart${t}`, title: t, audio: mp3 });
const items = await srv.items(), pl = await srv.api("POST", "/playlists", { name: "Focus" });
for (const t of items) {
  if (["Alpha", "Bravo"].includes(t.title)) await srv.api("PATCH", `/library/${t.id}/favorite`, { favorite: true });
  await srv.api("POST", `/playlists/${pl.id}/tracks`, { track_id: t.track_id });
}
const share = await srv.api("POST", "/shares", { kind: "playlist", ref: String(pl.id), title: "Night Drive", duration: "7d", allow_save: true, show_hearts: true });
const browser = await pw.chromium.launch({ args: ["--mute-audio"] });
for (const phone of [false, true]) {
  const ctx = await newContext(browser, { viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: phone ? 3 : 1, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")));
  const p = await ctx.newPage(), tag = phone ? "phone" : "computer";
  const main = p.locator("#app-main"), seen = (l) => l.filter({ visible: true }).first();
  const heart = () => seen(main.getByRole("button", { name: "Show favorites only" })), press = async () => { await (phone ? heart().tap() : heart().click()); await sleep(700); };
  const field = () => seen(main.getByLabel("Search the library"));
  const rows = () => p.evaluate(() => [...document.querySelectorAll("[data-pick-index]")].filter((e) => e.checkVisibility()).length);
  const at = () => p.evaluate(() => location.hash), on = () => heart().getAttribute("aria-pressed");
  const top = () => p.evaluate(() => [...document.querySelectorAll("[data-toolbar]")].find((e) => e.checkVisibility()).getBoundingClientRect().top);
  const apart = (q) => q.evaluate(() => [...new Set([...document.querySelectorAll("[data-row-main] + div")].filter((d) => d.checkVisibility() && d.querySelector('[aria-label^="More "]')).map((d) => [...d.querySelectorAll("button")].map((b) => { const r = b.getBoundingClientRect(); return r.x + r.width / 2; })).filter((x) => x.length > 1).map((x) => Math.round(x.at(-1) - x.at(-2))))]);
  await p.goto(`${srv.base}/#/library/all`);
  await p.locator("[data-pick-index]").first().waitFor();
  await sleep(800);
  if (out) await p.screenshot({ path: `${out}/heart-${tag}-browse.png` });
  const was = await top(), gaps = { browse: await apart(p) };
  await press();
  check(await at() === "#/library/favorites" && await on() === "true" && await until(async () => await rows() === 2), `${tag}: in Browse it opens Favorites (${await at()}, ${await rows()} songs)`);
  if (out) await p.screenshot({ path: `${out}/heart-${tag}-favorites.png` });
  check(Math.abs(await top() - was) < 0.6, `${tag}: the toolbar stays where it is (${was}, ${await top()})`);
  gaps.favorites = await apart(p);
  await press();
  check(await at() === "#/library" && await on() === "false" && await until(async () => await rows() === 5), `${tag}: there it opens Browse (${await at()}, ${await rows()} songs)`);
  await field().fill("Al");
  await sleep(500);
  const all = await rows();
  await press();
  check(all === 2 && await at() === "#/library/favorites" && await field().inputValue() === "Al" && await until(async () => await rows() === 1), `${tag}: the search goes along (${all}, then ${await rows()})`);
  await field().fill("");
  await sleep(300);
  await press();
  check(await field().inputValue() === "" && await until(async () => await rows() === 5), `${tag}: and back, as it is there now`);
  await p.evaluate((id) => { location.hash = `#/library/playlist/${id}`; }, pl.id);
  await p.getByRole("heading", { name: "Focus" }).waitFor();
  await sleep(500);
  await press();
  check(await at() === `#/library/playlist/${pl.id}` && await on() === "true" && await until(async () => await rows() === 2), `${tag}: in a playlist it filters and stays (${await rows()} songs)`);
  gaps.playlist = await apart(p);
  await p.evaluate((t) => { location.hash = `#/library/shared/${t}`; }, share.token);
  await sleep(1200);
  gaps.shared = await apart(p);
  const g = await ctx.newPage();
  await g.goto(`${srv.base}/share/${share.token}/`);
  await sleep(2500);
  gaps.guest = await apart(g);
  const want = phone ? { browse: 36, favorites: 36, playlist: 36, guest: 36 } : { browse: 28, favorites: 28, playlist: 28, guest: 36 }; // the guests' has a count
  check(Object.entries(want).every(([k, w]) => gaps[k].length === 1 && gaps[k][0] === w) && !gaps.shared.length, `${tag}: heart and ⋮ stand as far apart in every list ${JSON.stringify(gaps)}`);
  await ctx.close();
}
await browser.close();
await srv.stop();
finish();
