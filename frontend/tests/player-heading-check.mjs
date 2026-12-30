// PLY-20: the line over the title says where the music comes from, or the device that plays or is controlled, with its icon
// before it. It is cut with dots, and nothing below it moves. In the Library's panel and in the phone's full player.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/player-heading-check.mjs [folder for pictures]
import path from "node:path";
import { loadPlaywright, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const LONG = "Upstairs Bedroom Television Computer";
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("heading");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 240, 220);
for (const t of ["Bravo", "Alpha"]) await srv.upload({ id: t, title: t, audio: mp3 });
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
async function open(name, { width = 1400, alone = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, serviceWorkers: "block", hasTouch: width < 600, isMobile: width < 600 });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => check(false, `${name}: page error: ${e.message}`));
  await p.addInitScript(([name, alone]) => {
    localStorage.setItem("ametone.device.name", name);
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    if (alone) localStorage.setItem("ametone.separate", "1");
  }, [name, alone]);
  await p.goto(`${srv.base}/#/library/all`);
  await p.getByText("Alpha", { exact: true }).first().waitFor();
  await sleep(1000);
  return p;
}
const tap = (p, t) => p.locator("[data-row-main]").filter({ hasText: t }).first().click();
const shot = async (p, n) => { if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], `${n}.png`) }); };

for (const [what, width] of [["computer", 1400], ["phone", 390]]) {
  await srv.api("POST", "/playback/close", { device: "check" });
  const p = await open("Here", { width }), box = p.locator(width < 600 ? "[data-player][role=dialog]" : "[data-np-panel]");
  const look = () => box.evaluate((el) => {
    const slider = el.querySelector("[role=slider]"), y = (e) => Math.round(e.getBoundingClientRect().y * 10) / 10;
    const title = [...el.querySelectorAll("*")].filter((e) => !e.childElementCount && e.textContent === "Alpha").at(-1), line = title.closest(".grid").previousElementSibling;
    const text = line?.querySelector("span"), icon = line?.querySelector(":scope > svg");
    return {
      text: text?.textContent ?? "", cut: !!text && text.scrollWidth > text.clientWidth, dots: !!text && getComputedStyle(text).textOverflow === "ellipsis",
      icon: !!icon && icon.getBoundingClientRect().right <= text.getBoundingClientRect().left, colour: line ? getComputedStyle(line).color : "",
      at: [y(title), y(slider)].join(" "), times: (el.textContent.match(/Playing on|Controlling/g) ?? []).length,
      inside: !line || line.getBoundingClientRect().right <= line.parentElement.getBoundingClientRect().right + 0.5,
    };
  });
  await tap(p, "Alpha");
  if (width < 600) { await p.getByRole("button", { name: "Open Player" }).first().click(); await sleep(900); }
  await sleep(800);
  const here = await look();
  check(/^Playing from /.test(here.text) && !here.icon, `${what}: this device plays: "${here.text}"`);
  await shot(p, `${what}-here`);

  const far = await open("Linux Computer");
  await far.locator("[data-np-panel]").getByRole("button", { name: /^(Play on another device|Playing on )/ }).click();
  await far.getByRole("menuitem").filter({ hasText: "This device" }).click();
  check(await until(async () => (await look()).text === "Playing on Linux Computer", 6000), `${what}: another device plays: the line names it`);
  const there = await look();
  check(there.icon && there.colour !== here.colour && there.times === 1, `${what}: its icon before the name, in the accent colour, said once`);
  check(there.at === here.at, `${what}: title and slider stay where they were (${here.at}, ${there.at})`);
  await shot(p, `${what}-there`);
  await far.context().close();
  await srv.api("POST", "/playback/close", { device: "check" });
  await p.context().close();

  // Standalone, with a long name.
  const tv = await open(LONG, { alone: true }), q = await open("Here", { width });
  await tap(q, "Alpha");
  if (width < 600) { await q.getByRole("button", { name: "Open Player" }).first().click(); await sleep(900); }
  const qbox = q.locator(width < 600 ? "[data-player][role=dialog]" : "[data-np-panel]");
  await qbox.getByRole("button", { name: /^(Play on another device|Playing on )/ }).click();
  await q.getByRole("menuitem").filter({ hasText: LONG }).click();
  const line = qbox.locator("p").filter({ hasText: `Controlling ${LONG}` });
  check(await until(() => line.count().then((n) => n === 1), 8000), `${what}: a Standalone device: Controlling and its name, once`);
  const l = await line.evaluate((e) => {
    const [svg, text] = [e.querySelector(":scope > svg"), e.querySelector("span")], x = e.querySelector("button[aria-label=Disconnect]"), r = e.getBoundingClientRect();
    return { icon: svg.getBoundingClientRect().right <= text.getBoundingClientRect().left, cut: text.scrollWidth > text.clientWidth, x: x.getBoundingClientRect().right <= r.right + 0.5, h: r.height };
  });
  check(l.icon && l.cut && l.x, `${what}: icon first, the long name cut with dots, the × inside (${JSON.stringify(l)})`);
  await shot(q, `${what}-control`);
  await line.getByRole("button", { name: "Disconnect" }).click();
  check(await until(() => line.count().then((n) => n === 0), 3000), `${what}: the × disconnects`);
  await tv.context().close();
  await q.context().close();
}
await browser.close();
finish(() => srv.stop());
