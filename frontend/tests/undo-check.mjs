// VIS-58, LIB-46: deleting a song asks nothing; the message has Undo for 8 seconds, which puts the song back in its place, in
// its playlist and on the server. One song and several, the newest Undo first. Computer and phone.
// Usage: AMETONE_PYTHON=<python> [AMETONE_UI_DIR=<build>] [SHOTS=<folder>] node frontend/tests/undo-check.mjs   (ffmpeg)
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright(), { check, finish } = reporter(), srv = await startBackend("undo");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
for (const [i, n] of ["Alpha", "Bravo", "Charlie", "Delta"].entries()) {
  const f = path.join(srv.dir, `${n}.mp3`);
  tone(f, 20, 300 + i * 60);
  await srv.upload({ id: `u${i}`, title: n, audio: f });
}
const list = await srv.api("POST", "/playlists", { name: "Kept Order" });
for (const t of (await srv.items()).sort((a, b) => a.title.localeCompare(b.title))) await srv.api("POST", `/playlists/${list.id}/tracks`, { track_id: t.track_id });
const order = async () => (await srv.api("GET", `/playlists/${list.id}`)).track_ids.join();
const trash = async () => (await srv.api("GET", "/library/trash")).items.length;
const whole = await order(), browser = await chromium.launch({ args: ["--mute-audio"] });

for (const size of (process.env.SIZES ?? "computer,phone").split(",")) {
  const phone = size === "phone";
  const p = await (await newContext(browser, { viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 860 }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" })).newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const rows = () => p.evaluate(() => [...document.querySelectorAll("#app-main [data-pick-index]")].filter((e) => e.checkVisibility()).map((e) => /Alpha|Bravo|Charlie|Delta/.exec(e.textContent)?.[0]).join());
  const press = (l) => (phone ? l.tap() : l.click());
  const undo = p.locator(".going[data-message] [data-undo]"), says = async () => (await undo.count()) ? p.locator(".going-message").innerText() : "";
  const del = async (name) => {
    await press(p.getByRole("button", { name: `More actions for ${name}` }).first());
    await press((phone ? p.getByRole("button", { name: /^Delete/ }) : p.getByRole("menuitem", { name: "Delete", exact: true })).last());
  };
  await p.goto(`${srv.base}/#/library/all`);
  await until(async () => (await rows()).split(",").length === 4);
  let before = await rows();

  await del("Bravo");
  check(await until(async () => /Moved to the Trash/.test(await says()), 4000), `${size}: no question, and the message has Undo (${await says()})`);
  check(!(await rows()).includes("Bravo") && (await trash()) === 1, `${size}: the song is in the Trash`);
  await sleep(700);
  const box = await p.evaluate(() => { const g = document.querySelector(".going").getBoundingClientRect(), b = document.querySelector("[data-undo]").getBoundingClientRect(); return { in: b.left >= g.left && b.right <= g.right - 4 && b.top >= g.top + 4 && b.bottom <= g.bottom - 4, off: (b.top + b.bottom - g.top - g.bottom) / 2, w: g.width }; });
  check(box.in && Math.abs(box.off) < 0.6, `${size}: Undo stands inside the message, in its middle`);
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `undo-${size}.png`) });
  await press(undo);
  await sleep(60);
  check((await rows()) === before, `${size}: Undo brings it back at once, in its place`);
  check(await until(async () => (await trash()) === 0) && (await order()) === whole, `${size}: and on the server, in its playlist's order`);
  check(!(await p.locator(".going[data-message]").count()), `${size}: the message is gone`);

  await del("Alpha");
  await until(async () => (await undo.count()) > 0);
  const t1 = Date.now();
  await until(async () => !(await undo.count()), 12000);
  check(Math.abs(Date.now() - t1 - 8000) < 700, `${size}: untouched it leaves after 8 seconds`);
  check((await trash()) === 1, `${size}: and the song stays in the Trash`);
  await srv.api("POST", `/library/trash/${(await srv.api("GET", "/library/trash")).items[0].track_id}/restore`);
  await p.reload(); // songs of the same second may now stand in another order
  await until(async () => (await rows()).split(",").length === 4);
  before = await rows();

  // Charlie stays in the Trash, Delta comes back.
  const left = before.split(",").filter((n) => n !== "Charlie").join();
  await del("Charlie");
  await until(async () => (await undo.count()) > 0);
  await del("Delta");
  await until(async () => (await trash()) === 2);
  await sleep(500);
  await press(undo);
  check(await until(async () => (await rows()) === left, 3000) && (await until(async () => (await trash()) === 1)), `${size}: two one after the other: Undo is the last one's`);
  await srv.api("POST", `/library/trash/${(await srv.api("GET", "/library/trash")).items[0].track_id}/restore`);
  await p.reload(); // songs of the same second may now stand in another order
  await until(async () => (await rows()).split(",").length === 4);
  before = await rows();

  await press(p.getByRole("button", { name: "More actions for Alpha" }).first());
  await press((phone ? p.getByRole("button", { name: "Select", exact: true }) : p.getByRole("menuitem", { name: "Select", exact: true })).last());
  await sleep(500); // a press right after selecting starts is dropped (VIS-52)
  await press(p.locator("#app-main [data-pick-index]").filter({ hasText: "Charlie" }).locator("[data-row-main]"));
  await p.getByText("2 Selected").first().waitFor();
  await press(p.getByRole("button", { name: /^Actions(?! for)/ }).last());
  await sleep(400);
  await press((phone ? p.getByRole("button", { name: /^Delete/ }) : p.getByRole("menuitem", { name: "Delete", exact: true })).last());
  check(await until(async () => /Moved 2 tracks to the Trash/.test(await says()), 4000), `${size}: several: one message`);
  await press(undo);
  check(await until(async () => (await rows()) === before, 3000) && (await until(async () => (await trash()) === 0)) && (await order()) === whole, `${size}: Undo brings all of them back`);
  await sleep(400);
  await p.reload();
  check(await until(async () => (await rows()).split(",").sort().join() === before.split(",").sort().join()), `${size}: after a reload too`);
  check(!errors.length, `${size}: no page errors`);
  await p.context().close();
}
await finish(async () => { await browser.close(); await srv.stop(); });
