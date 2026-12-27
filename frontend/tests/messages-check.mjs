// NTC-08: a message is the capsule itself: it grows into the words without the progress, shrinks back, stands at the end
// of the open list, above the full player, and one takes the place of another. Computer and phone.
// Usage: AMETONE_PYTHON=<python> [SHOTS=<folder>] node frontend/tests/messages-check.mjs   (ffmpeg, a fresh `npm run build`)
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("messages");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const song = path.join(srv.dir, "a.mp3");
tone(song, 60);
await srv.upload({ id: "m1", title: "Alpha", audio: song });
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const queue = { active: true, items: ["done", "done", "working", "waiting"].map((state, i) => ({ id: `q${i}`, url: "x", video_id: `v${i}`, title: `Song ${i}`, author: "Someone", later: false, state, reason: "", ...(state === "working" ? { progress: 50 } : {}) })) };

async function run(size) {
  const phone = size === "phone";
  const p = await (await newContext(browser, { viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 860 }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" })).newPage();
  p.setDefaultTimeout(8000);
  let work = false, wait = 0;
  await p.route("**/import-queue", (r) => (work ? r.fulfill({ json: queue }) : r.continue()));
  await p.route("**/library/discover*", async (r) => { await sleep(wait); await r.fulfill({ json: { discovered: found++ } }); });
  let found = 0;
  const now = () => p.evaluate(() => {
    const e = document.querySelector(".going"), r = e.getBoundingClientRect(), s = (q) => Number(getComputedStyle(e.querySelector(q)).opacity), m = e.querySelector(".going-message [role]")?.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), mid: Math.abs(r.x + r.width / 2 - document.documentElement.clientWidth / 2) < 1, seen: Number(getComputedStyle(e).opacity), on: e.hasAttribute("data-message"), fill: s(".going-fill"), text: e.querySelector(".going-message")?.textContent, inside: !m || (m.left >= r.left && m.right <= r.right && m.bottom <= r.bottom), left: r.left, right: r.right };
  });
  const look = () => p.getByRole("button", { name: "Look", exact: true }).click();
  const shot = (n) => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, `${size}-${n}.png`) });

  await p.goto(`${srv.base}/#/settings/server-storage`);
  await p.getByRole("button", { name: "Look", exact: true }).scrollIntoViewIfNeeded();
  await sleep(600);
  await look();
  await until(async () => (await now()).on);
  const t = Date.now();
  await sleep(800);
  let a = await now();
  check(a.text === "Found 0 files" && a.mid && a.seen === 1 && a.inside && a.h > 30 && a.h < 48, `${size}: with nothing going on the message grows out of nothing, in the middle`, JSON.stringify(a));
  await shot("alone");
  await until(async () => !(await now()).on);
  check(Math.abs(Date.now() - t - 3000) < 400, `${size}: it leaves after 3 seconds`, Date.now() - t);
  await sleep(700);
  check((await now()).seen === 0, `${size}: and nothing is left`);

  work = true;
  await p.reload();
  await p.locator(".going[data-going~=import]").waitFor();
  await look();
  await until(async () => (await now()).on);
  await sleep(800);
  a = await now();
  check(a.on && a.fill === 0 && a.inside && a.left >= 0 && a.right <= (phone ? 390 : 1280), `${size}: while an import runs the message stands alone, without the progress`, JSON.stringify(a));
  await shot("import");
  await p.locator(".going").click();
  await sleep(700);
  a = await now();
  check(!a.on && a.w === 48 && a.h === 6 && a.fill === 1, `${size}: a tap sends it away, the mark is back`, JSON.stringify(a));

  // The next one takes its place without shrinking in between.
  await look();
  await until(async () => (await now()).on);
  await look();
  let low = 99;
  const end = Date.now() + 4200;
  await sleep(700);
  const first = (await now()).text;
  while (Date.now() < end) { low = Math.min(low, (await now()).h); await sleep(30); }
  check(first !== (await now()).text && low > 30, `${size}: a second message takes the place of the first`, `${first} ${(await now()).text} ${low}`);
  await until(async () => !(await now()).on);

  // The list open: a line at its lower end, which goes away again.
  wait = 1500;
  await look();
  await p.getByRole("button", { name: "Show What Is Going On" }).click();
  const list = p.getByRole("dialog", { name: "Going On" });
  await sleep(800);
  await list.getByRole("status").waitFor();
  await sleep(700);
  const grown = await now();
  await shot("list");
  const last = await list.evaluate((e) => e.lastElementChild.contains(e.querySelector("[role=status]")));
  check(last && !grown.on, `${size}: with the list open it is a line at the lower end`);
  await list.getByRole("status").waitFor({ state: "detached" });
  await sleep(700);
  check((await list.isVisible()) && (await now()).h < grown.h - 20, `${size}: which goes, and the list stays open`);
  await p.keyboard.press("Escape");
  await sleep(600);

  // Above the full player, where the mark is not.
  await look();
  await p.evaluate(() => { location.hash = "#/library/all"; });
  await p.getByText("Alpha", { exact: true }).first().click();
  await p.getByRole("button", { name: "Open Player" }).first().click({ force: true });
  const top = () => p.evaluate(() => { const r = document.querySelector(".going").getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(".going, .going-hit"); });
  await until(async () => (await now()).on);
  await sleep(700);
  check(await top(), `${size}: the message shows above the full player`);
  await shot("player");
  await until(async () => !(await now()).on);
  await sleep(700);
  check(!(await top()), `${size}: the mark does not`);
  await p.context().close();
}
await Promise.all([run("computer"), run("phone")]);
await browser.close();
finish(() => srv.stop());
