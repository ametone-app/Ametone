// LIB-82: what changes on one device shows on another that is open, by itself: tracks, playlists, pins, Browse pictures.
// Usage (own server; ffmpeg): AMETONE_PYTHON=<python> [AMETONE_UI_DIR=<build>] node frontend/tests/other-devices-check.mjs
import { execFileSync } from "node:child_process";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, until } from "./guard-lib.mjs";

const { check, finish } = reporter();
const { chromium } = await loadPlaywright();
const srv = await startBackend("other-devices");
const browser = await chromium.launch({ args: ["--mute-audio"] });
const color = (c) => execFileSync("ffmpeg", ["-loglevel", "error", "-f", "lavfi", "-i", `color=${c}:s=300x300`, "-frames:v", "1", "-f", "mjpeg", "-"]).toString("base64");
const seen = (fn, ms = 7000) => until(fn, ms).then((v) => !!v, () => false);

try {
  const mp3 = path.join(srv.dir, "a.mp3");
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=f=300:d=5", mp3]);
  for (const [i, t] of ["First", "Second"].entries()) await srv.upload({ id: `v${i}`, title: t, audio: mp3 });
  const items = await srv.items();
  for (const it of items) await srv.api("PATCH", `/library/${it.id}`, { genres: ["Folk"] });
  await srv.api("PUT", "/facets/genre/Folk/cover", { cover_base64: color("red") });

  await Promise.all([[1280, 800], [390, 844]].map(async ([width, height]) => {
    const phone = width < 600, name = phone ? "phone" : "computer";
    const ctx = await newContext(browser, { viewport: { width, height }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" });
    const p = await ctx.newPage();
    p.errors = [];
    p.on("pageerror", (e) => p.errors.push(e.message));
    p.name = name;
    await p.goto(`${srv.base}/#/library/all`);
    await p.getByText("First", { exact: true }).first().waitFor();
    await p.evaluate(() => document.querySelector("[data-pick-index]").setAttribute("data-same", ""));
    return p;
  })).then(async (pages) => {
    const all = async (what, fn, ms) => { for (const p of pages) check(await seen(() => fn(p), ms), `${p.name}: ${what}`); };
    const shows = (t) => (p) => p.getByText(t, { exact: true }).first().isVisible();
    await sleep(1500);

    await srv.upload({ id: "v9", title: "Third", audio: mp3 });
    await all("a track added elsewhere appears", shows("Third"));
    await srv.api("PATCH", `/library/${items[0].id}`, { title: "Renamed" });
    await all("one renamed elsewhere has its new name", shows("Renamed"));
    await all("the other rows are not drawn anew", (p) => p.evaluate(() => !!document.querySelector("[data-same]")));

    // Browse, Genres: the picture's own colour, as drawn.
    const drawn = (p) => p.evaluate(async () => {
      const i = [...document.querySelectorAll("img")].find((x) => /\/facets\/genre\/Folk\/cover/.test(x.src) && x.offsetParent);
      if (!i) return null;
      await i.decode();
      const c = new OffscreenCanvas(1, 1).getContext("2d");
      c.drawImage(i, 0, 0, 1, 1);
      const [r, , b] = c.getImageData(0, 0, 1, 1).data;
      return r > b ? "red" : "blue";
    });
    for (const p of pages) await p.evaluate(() => { location.hash = "#/library/browse/genre"; });
    await all("the genre has its picture", async (p) => (await drawn(p)) === "red");
    await srv.api("PUT", "/facets/genre/Folk/cover", { cover_base64: color("blue") });
    await all("a picture replaced elsewhere is replaced here", async (p) => (await drawn(p)) === "blue");

    const [wide] = pages;
    await srv.api("POST", "/playlists", { name: "Made Elsewhere" });
    check(await seen(() => shows("Made Elsewhere")(wide)), "computer: a playlist made elsewhere is in the sidebar");
    await srv.api("PUT", "/pins", { items: [{ field: "genre", value: "Folk" }] });
    check(await seen(() => wide.getByText("Pinned", { exact: true }).first().isVisible()), "computer: so is a pin");

    // Nothing is asked for while nothing changes, and a page that is not seen waits.
    const asked = [];
    for (const p of pages) p.on("request", (r) => asked.push(new URL(r.url()).pathname));
    await sleep(3000);
    check(!asked.some((u) => /^\/(library|playlists|pins|facets)$/.test(u)), "nothing is asked for while nothing changes", asked);
    const hide = (p, v) => p.evaluate((v) => { Object.defineProperty(document, "hidden", { value: v, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, v);
    await hide(wide, true);
    asked.length = 0;
    await pages[1].close();
    await srv.upload({ id: "v10", title: "Fourth", audio: mp3 });
    await sleep(3000);
    check(!asked.includes("/library"), "a page out of sight asks for nothing", asked);
    await hide(wide, false);
    check(await seen(() => asked.includes("/library")), "and asks once it is seen again");

    await wide.evaluate(() => { location.hash = "#/library/all"; });
    await srv.down();
    await srv.back();
    await srv.upload({ id: "v11", title: "Fifth", audio: mp3 });
    check(await seen(() => shows("Fifth")(wide), 25000), "after a break the page catches up");
    for (const p of pages) check(!p.errors.length, `${p.name}: no page errors`, p.errors);
  });
} finally {
  await browser.close();
  await srv.stop();
}
finish();
process.exit();
