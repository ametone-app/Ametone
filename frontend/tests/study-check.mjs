// The Study tab (docs/spec/study.md). The page's clock is moved on, the radio list and its streams are made up.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/study-check.mjs [folder for screenshots]   (ONLY=phone|computer)
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const out = process.argv[2], only = process.env.ONLY;
const srv = await startBackend("study");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3");
tone(mp3, 120, 220);
for (const n of [1, 2, 3]) await srv.upload({ id: `id${n}`, title: `Song ${n}`, audio: mp3 });
const api = async (url, body) => (await fetch(srv.base + url, { method: "POST", headers: { "content-type": "application/json", referer: `${srv.base}/` }, body: JSON.stringify(body) })).json();
const items = (await (await fetch(`${srv.base}/library`)).json()).items;
const list = await api("/playlists", { name: "Quiet Piano", kind: "manual" });
for (const t of items.slice(0, 2)) await api(`/playlists/${list.id}/tracks`, { track_id: t.track_id });
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const stations = [["a", "North LoFi FM", 0], ["b", "Quiet Harbour Radio", 0], ["c", "SomaFM Groove Salad", 0], ["d", "Old HLS One", 1]].map(([id, name, hls]) => ({ stationuuid: id, name, url_resolved: `https://radio.example/${id}`, hls, country: "Norway", bitrate: 128, votes: 5 }));

async function run(name, size) {
  const say = (ok, what, more) => check(ok, `${name}: ${what}${ok || !more ? "" : ` (${more})`}`);
  const ctx = await newContext(browser, { viewport: size, serviceWorkers: "block", hasTouch: name === "phone", isMobile: name === "phone" });
  await ctx.addInitScript(() => {
    localStorage.setItem("ametone.shared", "off");
    window.ALL = []; const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (!ALL.includes(this) && !(this.loop && this.src.startsWith("blob:"))) ALL.push(this); return play.call(this); };
    window.SEEN = new Set(); const look = () => { SEEN.add(document.querySelectorAll(".island").length); requestAnimationFrame(look); }; requestAnimationFrame(look); // islands in every frame
    const now = Date.now; window.AHEAD = 0; Date.now = () => now() + window.AHEAD;
  });
  await ctx.route("https://*.api.radio-browser.info/**", (r) => r.fulfill({ json: stations, headers: { "access-control-allow-origin": "*" } }));
  await ctx.route(/radio\.example|loficafe|laut\.fm|fluxfm|hunter\.fm|plaza\.one/, (r) => r.fulfill({ body: readFileSync(mp3), contentType: "audio/mpeg" }));
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) errors.push(m.text()); });
  p.setDefaultTimeout(8000);
  const shot = (n) => out && p.screenshot({ path: path.join(out, `${name}-${n}.png`) });
  const sounding = () => p.evaluate(() => ALL.filter((a) => !a.paused).map((a) => new URL(a.src).pathname));
  const btn = (n) => p.getByRole("button", { name: n, exact: true }).last(); // the big view lies over the tab
  const gone = () => p.locator("[data-study-full]").waitFor({ state: "detached" }).then(() => true, () => false);
  const time = () => p.getByRole("timer").first().innerText();
  const island = p.locator(".island[aria-label='Now playing']");
  const until = (fn, arg) => p.waitForFunction(fn, arg).then(() => true, () => false);
  const ahead = (ms) => p.evaluate((ms) => { window.AHEAD += ms; }, ms);
  const only1 = (re) => p.waitForFunction((r) => { const on = ALL.filter((a) => !a.paused); return on.length === 1 && new RegExp(r).test(on[0].src); }, re).then(() => true, () => false);

  // The player's own music first.
  await p.goto(`${srv.base}/#/library/all`);
  await p.locator("[data-pick-index] [data-row-main]:visible").first().click();
  await until(() => ALL.some((a) => a.currentTime > 0.5));
  await p.evaluate(() => { location.hash = "#/study"; });
  await btn("Start Session").waitFor();
  say(await time() === "25:00" && (await sounding()).length === 1 && /Song/.test(await island.innerText()), "opening the tab changes nothing: 25:00, the music plays on");
  if (name === "computer") {
    const g = await p.evaluate(() => { const c = [...document.querySelectorAll(".study-page > .grid > *")].map((e) => e.getBoundingClientRect()); return { h: c.map((r) => Math.round(r.height)), scene: document.querySelector(".study-scene").getBoundingClientRect().height }; });
    say(new Set(g.h).size === 1, "the three cards are as high as each other", JSON.stringify(g));
  }
  await sleep(400); await shot("1-tab");
  // The pencil at the time's upper right corner, further out the larger the digits; the time in the middle (STY-01).
  const pencil = async (where) => {
    const g = await p.evaluate(() => {
      const time = [...document.querySelectorAll(".player-time")].filter((e) => e.checkVisibility()).at(-1), f = time.closest(".player-frame");
      const [t, b, r] = [time, f.querySelector("[aria-label='Change Lengths']"), f].map((e) => e.getBoundingClientRect()), px = parseFloat(getComputedStyle(time).fontSize);
      return { gap: (b.left - t.right) / px, top: b.top - time.parentElement.getBoundingClientRect().top, middle: (t.left + t.right - r.left - r.right) / 2, room: r.right - b.right, size: b.width };
    });
    say(Math.abs(g.gap - 0.1) < 0.02 && Math.abs(g.top) < 1 && Math.abs(g.middle) < 1 && g.room >= 0, `${where}: the pencil at the time's corner, the time in the middle`, JSON.stringify(g));
    return g.size;
  };
  const small = await pencil("in the tab");

  say(await p.getByRole("button", { name: /^Goal/ }).evaluate((e) => [...e.querySelectorAll("*")].every((x) => x.scrollWidth <= x.clientWidth || !x.clientWidth)), "the daily goal is written out");
  await p.locator(".study-scene .player-top").click(); await sleep(700);
  say(await p.locator("[data-study-full]").count() === 1 && await btn("Start Session").isVisible() && (await Promise.all(["Stop Session", "Go to Break"].map((n) => btn(n).isDisabled()))).every(Boolean) && (await sounding()).length === 1, "a press on the time opens the big view without a session too, and changes nothing");
  say(await pencil("full screen") === small, "the pencil keeps its size"); await shot("1-big");
  await btn("Leave Full Screen").click(); await gone();
  await btn("Full Screen").click(); await sleep(700);
  await btn("Minimize Study").click(); await gone();

  // Lengths.
  await btn("Change Lengths").click();
  // The window stands under the middle of the time, also when the time gets a digit more.
  const hangs = () => p.evaluate(() => {
    const time = [...document.querySelectorAll(".player-time")].filter((e) => e.checkVisibility()).at(-1).getBoundingClientRect(), box = document.querySelector("[data-radix-popper-content-wrapper]").getBoundingClientRect();
    return { left: box.left, off: (box.left + box.right - time.left - time.right) / 2, w: time.width };
  });
  await sleep(300);
  const h1 = await hangs();
  let presses = 0;
  while (!/^\d{3}/.test(await time()) && presses < 40) { await btn("More Focus").click(); presses++; }
  await sleep(300);
  const h2 = await hangs();
  say(Math.abs(h1.off) < 1 && Math.abs(h2.left - h1.left) < 1 && h2.w > h1.w, "the lengths stay under the middle of the time", JSON.stringify([h1, h2]));
  while (presses-- > 0) await btn("Less Focus").click();
  await btn("More Focus").click();
  const more = await time();
  await btn("Less Focus").click();
  for (let i = 0; i < 4; i++) await btn("More Rounds").click();
  const fits = await p.locator(".study-scene .study-rounds").evaluate((e) => [e.querySelectorAll(".study-round").length, e.scrollWidth - e.clientWidth]);
  say(await btn("More Rounds").isDisabled() && fits[0] === 8 && fits[1] <= 0, "at most 8 rounds, and they fit", String(fits));
  for (let i = 0; i < 6; i++) await btn("Less Rounds").click();
  await shot("2-lengths");
  await p.keyboard.press("Escape");
  say(more === "30:00" && await time() === "25:00" && await p.locator(".study-scene .study-round").count() === 2, "the pencil sets the lengths and the rounds");

  // Pictures.
  await btn("Choose Picture").click();
  await btn("By the Fire").click();
  await sleep(300); await shot("3-pictures");
  await p.keyboard.press("Escape");
  say(/fire/.test(await p.locator(".study-scene").evaluate((e) => e.style.backgroundImage)), "a picture is chosen");

  // Sound without a session (STY-20 to STY-25).
  const tile = (n) => p.getByRole("group", { name: "Sound", exact: true }).getByRole("button", { name: n, exact: true });
  const marked = () => p.evaluate(() => [...document.querySelectorAll("[role=group][aria-label=Sound] button")].filter((b) => b.ariaPressed === "true").map((b) => `${b.innerText.trim()}${b.querySelector(".island-light") ? "*" : ""}`).join());
  const marks = (want) => p.waitForFunction((w) => [...document.querySelectorAll("[role=group][aria-label=Sound] button")].filter((b) => b.ariaPressed === "true").map((b) => `${b.innerText.trim()}${b.querySelector(".island-light") ? "*" : ""}`).join() === w, want).then(() => true, () => false);
  const names = async () => (await island.getByRole("button").evaluateAll((b) => b.map((x) => x.ariaLabel))).join();
  const SMALL = (open, close = "Close Player") => (name === "computer" ? `${open},Previous,Pause,Next,${close}` : `${open},Pause`);
  say(await marks("Playlist*") && await names() === SMALL("Open Player"), "a song of the library stands under Playlist", `${await marked()} ${await names()}`);
  await tile("Playlist").click(); await sleep(900);
  say((await sounding()).length === 0 && await marks(""), "a press on what sounds pauses it, and no tile is marked", await marked());
  await tile("Playlist").click();
  say(await only1("/library/") && await marks("Playlist*"), "the next one plays it again");

  await p.evaluate(() => SEEN.clear());
  await tile("Radio").click();
  say(await only1("loficafe") && await marks("Radio*"), "Radio sounds at once, the song gives way", await marked());
  say(await names() === SMALL("Open Study") && /LoFi Cafe Chilling\s+Radio/.test(await island.innerText()), "the same small player has it", await names());
  const edge = await tile("Radio").evaluate((e) => [getComputedStyle(e).borderTopWidth, getComputedStyle(e.querySelector(".island-light")).borderTopWidth]);
  say(edge[0] !== "0px" && edge[1] === "0px", "the tile has one line around it, not the glow's over its own", String(edge));
  say(await tile("Radio").locator(".island-light").getAttribute("data-light") === "breathe", "its glow is slow: a station has no beat to go with");
  await btn("Pause Sound").click(); await sleep(900);
  say((await sounding()).length === 0 && await marks("") && await btn("Play Sound").isVisible(), "the line's Pause: silent, no tile marked");
  await btn("Change LoFi Cafe Chilling").click();
  say(await p.getByRole("list", { name: "Stations" }).locator("li").count() === 5 && await p.getByRole("button", { name: /^Remove / }).count() === 0, "five stations to start with, none can be removed");
  await p.getByLabel("Search stations").fill("lofi");
  await p.getByRole("button", { name: /Quiet Harbour/ }).first().click();
  say(await only1("radio.example/b"), "a press plays the station");
  const found = await p.getByRole("list", { name: "Stations found" }).innerText();
  say(!/Soma|HLS/.test(found) && /North LoFi/.test(found), "no SomaFM and no stream the page cannot play");
  await p.getByRole("button", { name: /North LoFi/ }).first().click();
  await only1("radio.example/a"); await sleep(1100);
  say(await only1("radio.example/a") && await p.evaluate(() => ALL.find((a) => !a.paused).volume === 1), "another station takes over and plays on"); await shot("4-radio");
  await p.keyboard.press("Escape"); await sleep(900);
  say(await only1("radio.example/a"), "the list closes and the station plays on");
  await p.evaluate(() => { location.hash = "#/stats"; }); await sleep(600);
  say(await only1("radio.example/a") && await island.isVisible(), "on another tab too, with its small player");
  await p.evaluate(() => { location.hash = "#/study"; }); await sleep(500);
  say([...await p.evaluate(() => [...SEEN])].join() === "1", "one small player in every frame", String(await p.evaluate(() => [...SEEN])));
  // Moved to the side it ends, and the song is back, paused.
  const away = async () => { const r = await island.boundingBox(), y = r.y + r.height / 2; await p.mouse.move(r.x + 90, y); await p.mouse.down(); await p.mouse.move(r.x + 90 + r.width * 0.7, y, { steps: 8 }); await p.mouse.up(); await sleep(2000); };
  await away();
  say((await sounding()).length === 0 && /Song/.test(await island.innerText()) && await marks(""), "moved to the side it ends, the song is there again, paused", await island.innerText());

  // Start goes on with what sounds, or plays the last choice.
  await btn("Start Session").click();
  await p.locator("[data-study-full]").first().waitFor();
  const line = p.locator("[data-study-full] [data-study-song]");
  say(await only1("radio.example/a") && /North LoFi FM/.test(await line.innerText()), "Start in silence: the last choice plays, the line says so");
  await sleep(600);
  const g = await p.evaluate(() => { const at = (x, y) => !!document.elementFromPoint(x, y)?.closest("[data-study-full]"), t = document.querySelector("[data-study-full] [role=timer]").getBoundingClientRect(), low = document.querySelector("[data-study-full] [data-study-song]").getBoundingClientRect(); return { top: at(innerWidth / 2, 20), island: at(innerWidth / 2, innerHeight - 30), middle: Math.abs((t.left + t.right) / 2 - innerWidth / 2) < 2, low: low.top > innerHeight / 2 }; });
  say(Object.values(g).every(Boolean), "it covers the top bar and the island; the time in the middle, the rest along the bottom", JSON.stringify(g));
  await sleep(1200); await shot("5-full");
  say(/^24:5\d$/.test(await time()), "the time runs", await time());
  say(await btn("Change Lengths").count() === 0, "no pencil during a session (STY-01)");
  await btn("Next").click();
  say(await only1("loficafe") && /LoFi Cafe Chilling/.test(await line.innerText()), "Next after the last own station is the first of the five");
  await btn("Previous").click();
  say(await only1("radio.example/a"), "and Previous goes back");
  await btn("Pause Session").click(); await sleep(900);
  const t2 = await time(); await sleep(1300);
  say((await sounding()).length === 0 && await time() === t2, "the big Pause stops both");
  await btn("Resume Session").click();
  say(await only1("radio.example/a"), "and brings both back");
  await btn("Leave Full Screen").click();
  say(await gone() && await btn("Pause Session").isVisible(), "the arrow leaves it, the timer runs on in the tab");
  await shot("6-tab-running");
  await island.getByRole("button", { name: "Pause", exact: true }).click(); await sleep(900);
  const t1 = await time(); await sleep(1300);
  say((await sounding()).length === 0 && await time() !== t1, "the small player's Pause stops the sound alone");
  await island.getByRole("button", { name: "Play", exact: true }).click(); await only1("radio.example/a");
  await p.evaluate(() => { location.hash = "#/library/all"; }); await sleep(600);
  await shot("7-library");
  await island.getByRole("button", { name: "Open Study" }).click();
  await p.locator("[data-study-full]").first().waitFor();
  await p.goBack();
  say(await gone() && /library/.test(p.url()), "a tap on the small player opens the big view, Back leaves it");
  await island.getByRole("button", { name: "Open Study" }).click(); await sleep(700);
  await p.mouse.move(size.width / 2, 120); await p.mouse.down(); await p.mouse.move(size.width / 2, 300, { steps: 6 }); await p.mouse.move(size.width / 2, size.height - 60, { steps: 6 }); await p.mouse.up();
  say(await gone() && /library/.test(p.url()), "and so does a drag down");
  await sleep(300); // the swipe's own click is over

  // Other music goes with the session, only Import asks.
  const ask = p.getByRole("alertdialog").or(p.getByRole("dialog", { name: "End the session?" })).first();
  const pressSong = (n) => p.locator("[data-pick-index] [data-row-main]:visible").nth(n).click();
  const runs = () => p.evaluate(() => !!localStorage.getItem("ametone.study.session"));
  if (name === "computer") {
    await p.evaluate((id) => { location.hash = `#/library/edit/${id}`; }, items[0].id);
    const play = p.getByRole("button", { name: /^(Play|Play preview|Play Preview)$/ }).first();
    await play.waitFor(); await until(() => document.querySelector("[data-island=import]")); await sleep(1500);
    say(await only1("radio.example/a") && await island.count() === 0, "a song open in Import has the island, the session goes on");
    await play.click(); await ask.waitFor();
    say(/2[34]:\d\d is left in this round/.test(await ask.innerText()), "its Play asks", await ask.innerText());
    await shot("7b-ask"); await btn("Keep Studying").click(); await ask.waitFor({ state: "detached" });
    await btn("Cancel").click();
    say(await island.waitFor().then(() => true, () => false) && await only1("radio.example/a"), "Keep Studying changes nothing; closed, the island is the station's again");
    await p.evaluate(() => { location.hash = "#/library/all"; }); await sleep(600);
  }
  await pressSong(1);
  say(await only1("/library/") && await ask.count() === 0 && await runs(), "a song pressed in the Library takes the station's place, nothing is asked and the timer runs on");
  await p.evaluate(() => { location.hash = "#/study"; });
  say(await marks("Playlist*") && /Song/.test(await p.locator(".study-scene [data-study-song]").innerText()), "Study shows it", await marked());
  await btn("Go to Break").click(); await sleep(900);
  say((await sounding()).length === 0 && /Paused for the break/.test(await p.locator(".study-scene [data-study-song]").innerText()), "the break pauses it");
  await btn("Start Next Round").click();
  say(await only1("/library/"), "the next round brings it back");
  await btn("Stop Session").click(); await sleep(900);
  say(await only1("/library/") && !(await runs()) && await ask.count() === 0, "Stop asks nothing and leaves the sound as it is");
  await btn("Start Session").click(); await p.locator("[data-study-full]").first().waitFor(); await sleep(700);
  say(await only1("/library/"), "Start goes on with what sounds");
  await btn("Minimize Study").click(); await gone();

  // A playlist is the player's own.
  await tile("Radio").click(); await only1("radio.example/a");
  await tile("Playlist").click(); // none picked yet: the list opens
  await btn("Quiet Piano").click();
  await p.keyboard.press("Escape");
  const song = await until(() => /Song/.test(document.querySelector(".island").innerText)) && await island.innerText();
  say(await only1("/library/") && await names() === SMALL("Open Player") && await btn("Change Quiet Piano").isVisible(), "a playlist plays in the player", `${song} ${await names()}`);
  await btn("Next").click();
  say(await until((was) => { const t = document.querySelector(".island").innerText; return /Song/.test(t) && t !== was; }, song), "Next is its next song");
  await tile("Ambience").click();
  say(await until(() => /Rainy Night/.test(document.querySelector(".island").innerText) && ALL.every((a) => a.paused)) && await marks("Ambience*"), "a mix");
  await btn("Change Rainy Night").click(); await sleep(400); await shot("8-mixes");
  await btn("Play Shore").click(); await p.keyboard.press("Escape");
  say(await until(() => /Shore/.test(document.querySelector(".island").innerText)) && await p.evaluate(() => !JSON.parse(localStorage.getItem("ametone.ambient") || "{}").on), "another mix; Background Sound stays off");

  // The rounds go by.
  await ahead(24.9 * 60e3); await sleep(1200); await ahead(20e3);
  say(await until(() => /^0[45]:/.test(document.querySelector("[role=timer]").innerText)), "after the round, the break", await time());
  say(await p.evaluate(() => { const d = Object.values(JSON.parse(localStorage.getItem("ametone.study.log")))[0]; return d.r === 1 && d.s > 1400 && d.s < 1700; }), "the round and its time are kept");
  await until(() => /Paused for the break/.test(document.querySelector(".island").innerText));
  say(/Shore/.test(await island.innerText()) && await island.getByRole("button", { name: "Play", exact: true }).count() === 1 && await marks(""), "the break pauses the sound", await island.innerText());
  await shot("9-break");
  await btn("Start Next Round").click();
  say(await until(() => /^2[45]:/.test(document.querySelector("[role=timer]").innerText)) && await btn("Go to Break").isDisabled(), "on into the last round, which has no break");
  say(await until(() => /Ambience/.test(document.querySelector(".island").innerText)) && await marks("Ambience*"), "the next round brings the sound back");
  await p.reload(); await btn("Resume Session").waitFor();
  say(/^2[45]:/.test(await time()), "a reload keeps the session, paused");
  await btn("Resume Session").click();
  say(await marks("Ambience*"), "Resume plays the last choice");
  await ahead(25.1 * 60e3);
  await btn("Start Session").waitFor(); await sleep(1500);
  say(await marks("Ambience*") && /Shore/.test(await island.innerText()), "at the end the sound goes on as it is", await marked());
  await shot("10-end");

  // None is silence.
  await tile("None").click(); await sleep(900);
  say(await marks("None") && (await sounding()).length === 0 && !/Shore/.test(await p.evaluate(() => document.querySelector(".island")?.innerText ?? "")), "None: silent, and marked", await marked());
  await btn("Start Session").click(); await sleep(900);
  say((await sounding()).length === 0 && /No Sound/.test(await line.innerText()), "Start with None stays silent");
  await shot("11-none");
  await btn("Stop Session").click(); await sleep(900);
  say((await sounding()).length === 0 && await btn("Start Session").isVisible(), "Stop ends the session at once");
  // The time studied is on the server, for another device of the same account.
  const there = await (await fetch(`${srv.base}/stats/study`, { method: "POST", headers: { "content-type": "application/json", referer: `${srv.base}/` }, body: JSON.stringify({ device: "other-device" }) })).json();
  const mine = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem("ametone.study.log"))).reduce((a, d) => a + d.s, 0));
  const kept = Object.values(there.others).reduce((a, d) => a + d.s, 0);
  say(mine > 2400 && kept >= mine - 60, "the server has the time studied", `${mine} ${kept}`);
  await p.evaluate(() => { location.hash = "#/stats"; });
  await p.getByRole("heading", { name: "Study", exact: true }).waitFor();
  const st = await p.evaluate(() => { const h = [...document.querySelectorAll("#app-main h2")].map((e) => e.textContent); return { h: h.join(), studied: [...document.querySelectorAll("[data-tiles]")][1].innerText.replace(/\n/g, " ") }; });
  say(/^Listening,Study,(Shared,)?Library,Storage/.test(st.h) && /Studied\s+(4\d|5\d|1 h|2 h)/.test(st.studied), `Stats: its section after Listening ${JSON.stringify(st)}`);
  // Minimal's Player Buttons are left out for a mix as for a song (PLY-74).
  await p.evaluate(() => { location.hash = "#/settings/display"; }); await sleep(1200); // the page glides to it
  await p.locator('#settings-display [aria-label="Minimal"]').locator("label").filter({ hasText: /^Custom$/ }).click(); await sleep(500);
  await p.locator("#settings-display").getByRole("button", { name: "Player Buttons", exact: true }).click();
  await p.evaluate(() => { location.hash = "#/study"; });
  await tile("Ambience").click(); await marks("Ambience*");
  say(await names() === "Open Study", "without Player Buttons a mix has none either", await names());
  say(errors.length === 0, "no errors", errors.join(" | ").slice(0, 400));
  await ctx.close();
}
if (only !== "phone") await run("computer", { width: 1280, height: 860 });
if (only !== "computer") await run("phone", { width: 390, height: 844 });
await browser.close();
finish(srv.stop);
