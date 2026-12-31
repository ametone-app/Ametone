// IMP-77, IMP-81, SHR, VIS-16, STA: the capsule with an import and its list on both sizes, the preview's waiting state,
// the share dialog's first focus, switches on touch screens, story text contrast and the ended link's page.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/import-pill-check.mjs   (a fresh `npm run build`)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, until } from "./guard-lib.mjs";

const site = fs.mkdtempSync(path.join(os.tmpdir(), "ametone-guard-plugin-"));
fs.mkdirSync(path.join(site, "ametone_guard-1.0.dist-info"));
fs.writeFileSync(path.join(site, "ametone_guard-1.0.dist-info", "METADATA"), "Metadata-Version: 2.1\nName: ametone-guard\nVersion: 1.0\n");
fs.writeFileSync(path.join(site, "ametone_guard-1.0.dist-info", "entry_points.txt"), "[ametone.sources]\nguard = ametone_guard:Source\n");
fs.writeFileSync(path.join(site, "ametone_guard.py"), `
import math, os, struct, time, wave
class NoMatch(RuntimeError):
    not_found = True
class Source:
    api, id, name, hint = 1, "guard", "Guard", "Paste a link or search"
    def item_id(self, url):
        return "g-" + url.split("/track/")[1] if "guard.test/track/" in url else None
    def info(self, url):
        n = url.split("/track/")[1]
        if n == "slow":
            time.sleep(3)
        return {"title": "Song " + n, "author": "Someone", "duration": 4}
    def search(self, q, limit):
        return [{"id": f"g-{i}", "url": f"https://guard.test/track/{i}", "title": f"Song {i}", "author": "Someone", "duration": 4} for i in ("missing", 1, 2, 3)]
    def fetch(self, url, dest_dir, item_id, progress):
        if url.endswith("missing"):
            raise NoMatch("nowhere")
        progress(50)
        time.sleep(3)
        out = os.path.join(dest_dir, item_id + ".wav")
        with wave.open(out, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(22050)
            w.writeframes(b"".join(struct.pack("<h", int(8000 * math.sin(i / 10))) for i in range(22050 * 4)))
        return out
`);
const SHOTS = process.env.SHOTS; // a folder for pictures, when wanted
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("import-pill", { PYTHONPATH: site });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const seen = (l, timeout = 10000) => l.waitFor({ timeout }).then(() => true, () => false);
const shot = (pg, name) => SHOTS && pg.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const post = (p, body) => fetch(srv.base + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) }).then((r) => r.json());
const link = (n) => ({ url: `https://guard.test/track/${n}`, title: `Song ${n}`, author: "Someone", duration: 4 });

const p = await (await newContext(browser, { viewport: { width: 1280, height: 900 }, serviceWorkers: "block" })).newPage();
await p.goto(`${srv.base}/#/import`);
const pill = p.locator(".going[data-going~=import]"), line = p.locator("[data-going-line=import]"), hit = (pg) => pg.getByRole("button", { name: "Show What Is Going On" });
const says = (l, text, ms = 10000) => until(async () => text.test((await l.textContent().catch(() => "")) ?? ""), ms);
check((await pill.count()) === 0, "nothing under the top bar without an import");

// Waiting: a slow link says so in the preview card, with a spinner and no handles
const field = p.getByPlaceholder("Paste a link or search");
await field.fill("https://guard.test/track/slow");
await field.press("Enter");
check(await seen(p.locator("p[role=status]").filter({ hasText: "Looking up the link" }).first()), "the preview says what it waits for");
check((await p.getByRole("slider", { name: "Start time" }).count()) === 0, "without trim handles meanwhile");
const drawn = () => p.locator('[aria-label="Preview track"] canvas').evaluate((c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v) => v));
check(await drawn(), "placeholder bars are drawn");
await shot(p, "waiting");
check(await seen(p.getByRole("slider", { name: "Start time" })), "the handles come with the track");
await p.getByRole("button", { name: "New", exact: true }).click();

// The capsule (NTC-02 to NTC-06): four links, one that no source has
await post("/import-queue", { items: ["missing", 1, 2, 3].map(link), later: false });
const from = Date.now();
await p.reload();
check((await seen(pill)) && Date.now() - from > 2900, "it comes after 3 seconds of work, also after a reload");
check(await says(line, /Importing \d of 4/), "its line counts the run");
const mark = () => p.evaluate(() => { const e = document.querySelector(".going"), r = e.getBoundingClientRect(); return { mid: Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2), w: Math.round(r.width), h: Math.round(r.height), needs: e.hasAttribute("data-needs") }; });
const pageTop = () => p.evaluate(() => document.querySelector("#app-main").firstElementChild.getBoundingClientRect().top);
await sleep(700);
const at = await pageTop();
let one = await mark();
check(one.w === 48 && one.h === 6 && one.mid <= 1, "closed it is a mark of 48 x 6 px in the middle", JSON.stringify(one));
await p.route("**/import-queue", (r) => r.abort());
check(await says(line, /^ImportingWaiting for the server/, 6000), "no answer from the import queue: no count that stands still", await line.textContent());
await p.unroute("**/import-queue");
check(await says(line, /Importing \d of 4/, 8000), "and the count is back by itself");
await p.route("**/config", async (r) => { const a = await r.fetch(), d = await a.json(); await r.fulfill({ response: a, json: { ...d, library: { ...d.library, away: true } } }); });
await p.reload();
check(await seen(p.locator(".going[data-named] .going-name")), "the library away says its name");
await sleep(700);
await shot(p, "away");
one = await mark();
check(one.needs && one.mid <= 1 && Math.abs((await pageTop()) - at) < 1, "in amber and in the middle, and the page did not move", JSON.stringify(one));
await sleep(4300);
one = await mark();
check(one.w === 48 && one.h === 6 && one.needs, "after 4 seconds only the amber mark is left", JSON.stringify(one));
await hit(p).click();
const list = p.getByRole("dialog", { name: "Going On" });
check((await seen(list.getByText(/The music drive isn't connected/))) && (await list.getByRole("button", { name: "Retry" }).isVisible()), "a press names the folder and offers Retry");
await sleep(700);
await shot(p, "away-details");
await p.unroute("**/config");
await list.getByRole("button", { name: "Retry" }).click();
check(await p.locator("[data-going-line=library]").waitFor({ state: "detached", timeout: 8000 }).then(() => true, () => false), "Retry with the library back: its line goes");
await p.keyboard.press("Escape");
await sleep(700);
check((await mark()).h === 6, "Esc shrinks it back");
await post("/import-queue", { items: [21, 22, 23, 24].map(link), later: false }); // enough left for the list below
await p.reload();
await seen(pill);
await hit(p).click();
await line.getByRole("button", { name: /^Importing/ }).click();
check(await seen(list.getByRole("region", { name: "Now" })), "the line opens the list with the track coming in");
check(await seen(list.getByText("45%")), "with how far it is");
check(await seen(list.getByText("None of your sources has this song.")), "a song not found says why");
await sleep(600);
await shot(p, "panel");
await list.getByRole("button", { name: "Stop" }).click();
check(await says(line, /1 Track Not Imported/, 15000), "after Stop the failed one stays");
await shot(p, "failed");
await list.getByRole("button", { name: "Clear" }).click();
check(await pill.waitFor({ state: "detached", timeout: 7000 }).then(() => true, () => false) && (await until(async () => !(await list.count()), 6000)), "Clear: it goes, closed");

// The share dialog: the focus is on the picked duration
await p.goto(`${srv.base}/#/library`);
const row = p.getByText("Song 1", { exact: true }).first();
await row.waitFor();
await row.click({ button: "right" });
await p.getByRole("menuitem", { name: /^Share/ }).click();
await p.getByRole("button", { name: "Create Link" }).waitFor();
await sleep(300);
check((await p.evaluate(() => document.activeElement?.value)) === "24h", "the share dialog's focus is on the picked duration");
await shot(p, "share");
await p.keyboard.press("Escape");

// The phone: the same list, 44 px switches
const m = await (await newContext(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" })).newPage();
await post("/import-queue", { items: [4, 5].map(link), later: false });
await m.goto(`${srv.base}/#/settings`);
const mp = m.locator(".going[data-going~=import]");
// There the durations are two rows: the first has nothing picked.
const picked = async () => {
  await m.goto(`${srv.base}/#/library`);
  await m.getByRole("button", { name: "More actions for Song 1" }).first().click();
  await m.getByRole("dialog").getByRole("button", { name: "Share", exact: true }).click();
  await m.getByRole("button", { name: "Create Link" }).waitFor();
  await sleep(300);
  return m.evaluate(() => document.activeElement?.value);
};
check(await seen(mp), "it shows on a phone");
await hit(m).tap();
check(await seen(m.getByRole("dialog", { name: "Going On" }).locator("[data-going-line=import]")), "a tap opens the list");
check(await m.evaluate(() => { const r = document.querySelector(".going").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), "inside the screen");
await sleep(500);
await shot(m, "phone");
await m.goBack();
check(await m.getByRole("dialog").waitFor({ state: "detached", timeout: 5000 }).then(() => true, () => false), "Back shrinks it back");
await post("/import-queue/stop");
const tap = await m.getByRole("switch", { name: "Daily Stories" }).evaluate((el) => {
  el.scrollIntoView({ block: "center" });
  const r = el.getBoundingClientRect();
  return [r.height, document.elementFromPoint(r.left + r.width / 2, r.top - 10) === el, document.documentElement.scrollWidth <= innerWidth];
});
check(tap[0] === 20 && tap[1], "a switch answers a tap 10 px above it, its look unchanged", String(tap));
check(tap[2], "and nothing overflows sideways");
check((await picked()) === "24h", "on a phone too the share dialog starts on the picked duration");

// Stories: every colour at every hue keeps 4.5:1 for the quietest text, at the lightest point of the field
const worst = await p.evaluate(() => {
  const c = document.createElement("canvas"); c.width = c.height = 1;
  const g = c.getContext("2d", { willReadFrequently: true });
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, gr, b]) => 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
  const el = document.createElement("div"), t = document.createElement("span");
  el.className = "story-field"; t.className = "story-rest"; el.append(t); document.body.append(el);
  let low = 99;
  for (let tone = 0; tone <= 8; tone++) for (let h = 0; h < 360; h += 15) {
    el.dataset.tone = tone; el.style.setProperty("--color-primary", `oklch(0.746 0.16 ${h})`);
    for (let k = 1; k <= 8; k++) el.style.removeProperty(`--color-chart-${k}`);
    const first = getComputedStyle(el).backgroundImage.match(/okl\w+\([^)]*\)|rgba?\([^)]*\)|color\([^)]*\)/)[0];
    g.globalCompositeOperation = "copy"; g.fillStyle = first; g.fillRect(0, 0, 1, 1);
    const bg = [...g.getImageData(0, 0, 1, 1).data];
    g.globalCompositeOperation = "source-over"; g.fillStyle = getComputedStyle(t).color; g.fillRect(0, 0, 1, 1);
    low = Math.min(low, (lum([...g.getImageData(0, 0, 1, 1).data]) + 0.05) / (lum(bg) + 0.05));
  }
  el.remove();
  return low;
});
check(worst >= 4.5, "story text keeps 4.5:1 on every colour", worst.toFixed(2));

// An ended link's page
const g = await (await newContext(browser, { viewport: { width: 900, height: 600 } })).newPage();
const res = await g.goto(`${srv.base}/share/nosuchlink/`);
await g.evaluate(() => document.fonts.ready);
check(res.status() === 404 && await g.getByRole("heading", { name: "This link has ended." }).isVisible(), "an ended link says so");
check(await g.evaluate(() => document.fonts.check("700 30px Outfit") && [...document.fonts].every((f) => f.status === "loaded")), "in the app's own fonts");
check((await g.locator("svg").count()) === 1, "with the logo");
await shot(g, "ended");

await browser.close();
fs.rmSync(site, { recursive: true, force: true });
finish(srv.stop);
