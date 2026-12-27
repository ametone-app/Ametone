// IMP-94, IMP-79: Copy From Library: a track chosen, its details taken one by one or by mode into the editor's card, saved
// only by the card's own Save. Computer and phone.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/from-library-check.mjs [folder for pictures]
import { execFileSync } from "node:child_process";
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const shots = process.argv[2];
const srv = await startBackend("fromlib");
let browser;
process.on("uncaughtException", async (e) => { console.error(e); await browser?.close(); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3"), png = path.join(srv.dir, "c.png");
tone(mp3, 3);
execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=red:s=320x320", "-frames:v", "1", png]);
const cover = (await import("node:fs")).readFileSync(png).toString("base64");
for (const who of ["computer", "phone"]) for (const n of ["Target", "Source", "Aside"]) await srv.upload({ id: `${n}${who}`, title: `${n} ${who}`, artist: n === "Source" ? "Mira" : "Alex", audio: mp3 });
const all = await srv.items(), idOf = (t) => all.find((i) => i.title === t).id;
const track = async (t) => (await fetch(`${srv.base}/library/${idOf(t)}`)).json();
for (const who of ["computer", "phone"]) {
  await srv.api("PATCH", `/library/${idOf(`Target ${who}`)}`, { genres: ["Rock"], year: "1994", custom_tags: [{ key: "Label", value: "Mine" }, { key: "Mood", value: "Calm" }] });
  await srv.api("PATCH", `/library/${idOf(`Source ${who}`)}`, { subtitle: "Live", genres: ["Folk", "Rock"], year: "2001", albums: ["First", "Second"], custom_tags: [{ key: "Label", value: "Other" }, { key: "Instrument", value: "Harp;Flute" }], thumbnail_base64: cover });
  await srv.api("POST", "/library/set-aside", { ids: [idOf(`Aside ${who}`)] });
}
browser = await chromium.launch({ args: ["--mute-audio"] });

await Promise.all(["computer", "phone"].map(async (who) => {
  const phone = who === "phone", t = `Target ${who}`, s = `Source ${who}`;
  const ctx = await newContext(browser, { viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 850 }, hasTouch: phone, isMobile: phone, serviceWorkers: "block", deviceScaleFactor: 2 });
  await ctx.addInitScript(() => localStorage.setItem("ametone.shared", "off"));
  const p = await ctx.newPage(), errors = [], ok = (c, what) => check(c, `${who}: ${what}`);
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errors.push(String(e)));
  const win = p.getByRole("dialog"), row = (f) => win.locator(`[data-detail="${f}"]`), text = async (f) => (await row(f).innerText()).replace(/\s+/g, " ");
  const btn = (name) => win.getByRole("button", { name, exact: true }), use = win.getByRole("button", { name: /^Use( \d+)?$/ });
  const shot = (n) => shots && p.screenshot({ path: path.join(shots, `from-${n}-${who}.png`) });
  const mode = async (name) => { await win.getByRole("button", { name: /^(Fill Empty|Fill and Add|Replace)$/ }).click(); if (name === "Replace") ok(await p.getByText("The other track wins").isVisible(), "Replace says what it does here"); await p.getByRole("menuitem", { name: new RegExp(`^${name}`) }).click(); await p.waitForTimeout(250); };
  const ticked = () => win.locator('[aria-pressed="true"]').evaluateAll((x) => x.map((b) => b.getAttribute("aria-label").replace("Use ", "")).join());
  await p.goto(`${srv.base}/#/library/edit/${idOf(t)}`);
  const open = p.getByRole("button", { name: "From Library", exact: true });
  await open.click();
  await p.waitForTimeout(700);
  await shot("1");
  await win.getByText(s).first().waitFor();
  ok(await win.getByText(t, { exact: true }).count() === 0, "the track being edited is not in the list");
  ok(await win.getByText(/^Aside/).count() === 0, "nor one in Unresolved");
  ok(await use.isDisabled(), "nothing to use before a track is chosen");
  const find = win.getByRole("textbox", { name: "Find a track" });
  ok((await find.evaluate((e) => e === document.activeElement)) === !phone, "the field has the focus on a computer only");
  await find.fill("live second");
  await win.getByText(s).first().click();
  await row("Cover").getByText("320 × 320").first().waitFor();
  await p.waitForTimeout(300);
  ok(await ticked() === "Album,Instrument", `Fill Empty ticks what is empty, not the Subtitle or the Cover (${await ticked()})`);
  ok(/Yours: Empty/.test(await text("Subtitle")) && /Yours: 1994/.test(await text("Year")) && /Same as yours|Yours: Rock/.test(await text("Genre")) && await row("Mood").count() === 0, "each row says what is yours; a tag that track lacks is not listed");
  await mode("Fill and Add");
  await shot("2");
  ok(await ticked() === "Artist,Album,Genre,Label,Instrument" && /Adds to Rock/.test(await text("Genre")), `Fill and Add adds to lists (${await ticked()})`);
  await mode("Replace");
  ok(await ticked() === "Artist,Album,Year,Genre,Label,Instrument", `Replace leaves Cover, Title and Subtitle alone (${await ticked()})`);
  await p.keyboard.press("Escape");
  ok(await find.isVisible() && await find.inputValue() === "live second", "Esc goes back to the list, the words are still there");
  await win.getByText(s).first().click();
  ok(await btn("Replace").isVisible(), "the mode stays for the next track");
  await btn(`${s}: choose another track`).click();
  ok(await find.isVisible(), "a press on the track goes back to the list");
  await win.getByText(s).first().click();
  await mode("Fill and Add");
  await btn("Use Cover").click();
  await btn("Use Label").click();
  await btn("Use Artist").click();
  await btn("Use 4").click();
  await until(async () => (await win.count()) === 0);
  ok(await p.getByLabel("Title", { exact: true }).inputValue() === t, "the title stays");
  ok(String((await track(t)).genres) === "Rock", "nothing is saved yet");
  await p.getByRole("button", { name: "Save", exact: true }).last().click();
  ok(await until(async () => String((await track(t)).genres) === "Folk,Rock"), "Save saves it");
  const d = await track(t), tags = JSON.stringify(d.custom_fields);
  ok(String(d.albums) === "First,Second" && String(d.year) === "1994" && String(d.artists) === "Alex" && !d.subtitle, "only what was ticked was taken");
  ok(/Mine/.test(tags) && !/Other/.test(tags) && /Harp/.test(tags) && /Flute/.test(tags) && /Calm/.test(tags), `tags: taken, left and your own (${tags})`);
  const pic = await p.evaluate(async (u) => { const b = await createImageBitmap(await (await fetch(u)).blob()); const c = new OffscreenCanvas(1, 1).getContext("2d"); c.drawImage(b, 0, 0, 1, 1); return [b.width, ...c.getImageData(0, 0, 1, 1).data].join(); }, `${srv.base}/library/${idOf(t)}/cover?v=${Date.now()}`);
  ok(/^320,2[45]\d,\d,\d,/.test(pic), `the picture came along (${pic})`);
  ok(!errors.length, `no errors ${errors.slice(0, 2)}`);
  await ctx.close();
}));
await browser.close();
await srv.stop();
finish();
