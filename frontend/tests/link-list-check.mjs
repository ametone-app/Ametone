// IMP-93: the empty field opens the source's own site. IMP-95: Music Only. IMP-68, IMP-70: a link to several tracks, with a stand-in plugin: the whole list, one in part, a private one, one naming a track.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/link-list-check.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";

const site = fs.mkdtempSync(path.join(os.tmpdir(), "ametone-guard-plugin-"));
fs.mkdirSync(path.join(site, "ametone_guard-1.0.dist-info"));
fs.writeFileSync(path.join(site, "ametone_guard-1.0.dist-info", "METADATA"), "Metadata-Version: 2.1\nName: ametone-guard\nVersion: 1.0\n");
fs.writeFileSync(path.join(site, "ametone_guard-1.0.dist-info", "entry_points.txt"), "[ametone.sources]\nguard = ametone_guard:Source\n");
fs.writeFileSync(path.join(site, "ametone_guard.py"), `
class Missing(ValueError):
    missing = True
class Tracks(list):
    total = None
class Source:
    api, id, name, hint = 1, "guard", "Guard", "Paste a link"
    home = "https://guard.test/"
    def item_id(self, url):
        if "guard.test" not in url:
            return None
        if "/track/" not in url:
            raise ValueError("no track")
        return "g-" + url.split("/track/")[1].split("?")[0]
    music_only = True
    def search(self, query, limit, music_only=True):
        return [{"id": "g-9", "url": "https://guard.test/track/9", "title": "Music" if music_only else "Lecture", "author": "Someone", "duration": 60}]
    def info(self, url):
        return {"title": "Track " + self.item_id(url), "author": "Someone", "duration": 60}
    def is_list(self, url):
        return ("guard.test/list/" in url) if "guard.test" in url else None
    def items(self, url):
        if "guard.test/list/" not in url:
            return None
        what = url.split("/list/")[1]
        if what.startswith("slow"):
            import time
            time.sleep(2)
            what = what[4:]
        if what == "private":
            raise Missing("private")
        out = Tracks({"id": f"g-{i}", "url": f"https://guard.test/track/{i}", "title": f"Row {i}", "author": "Someone", "duration": 60} for i in range(int(what)))
        if what == "100":
            out.total = 150
        return out
    def fetch(self, url, dest_dir, item_id, progress):
        raise RuntimeError("no audio here")
`);
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("link-list", { PYTHONPATH: site });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const p = await (await newContext(browser, { viewport: { width: 1280, height: 900 }, serviceWorkers: "block" })).newPage();
await p.context().route("https://guard.test/**", (r) => r.fulfill({ body: "site", contentType: "text/html" }));
for (const width of [1280, 390]) {
  await p.setViewportSize({ width, height: 900 });
  await p.goto(`${srv.base}/#/import`);
  const open = p.getByRole("button", { name: "Open Guard" }), field = p.getByPlaceholder("Paste a link");
  await open.waitFor();
  const [tab] = await Promise.all([p.context().waitForEvent("page"), open.click()]);
  check(tab.url() === "https://guard.test/", `${width}: nothing typed, the button opens the source's site`);
  await tab.close();
  await field.fill("words");
  check(!(await open.isVisible()) && await p.getByRole("button", { name: "Find" }).isVisible(), `${width}: something typed, it is Find again`);
  await field.fill("");
  check(await open.isVisible(), `${width}: emptied, the site again`);
  // IMP-95: Music Only.
  const tick = p.getByRole("switch", { name: "Music Only" }), title = (t) => p.getByRole("list", { name: "Search results" }).getByText(t).waitFor({ timeout: 5000 }).then(() => true, () => false);
  check(await tick.isChecked(), `${width}: Music Only is there and ticked at first`);
  await field.fill("words");
  await field.press("Enter");
  check(await title("Music") && await p.getByText("1 result", { exact: true }).isVisible(), `${width}: the search finds music, and says how many`);
  // VIS-54: the × empties the field; what was found stays, the field has the focus.
  await p.getByRole("button", { name: "Clear Search" }).click();
  check(await field.inputValue() === "" && await field.evaluate((e) => e === document.activeElement) && await title("Music") && await open.isVisible(), `${width}: the × empties the field, the results stay`);
  check(await p.getByRole("button", { name: "Clear Search" }).count() === 0 && await p.getByText("Files", { exact: true }).isVisible(), `${width}: the magnifier is back, and Files under the results`);
  const [bar, sw] = [await p.getByText("Search", { exact: true }).last().boundingBox(), await tick.boundingBox()];
  check(Math.abs(bar.y + bar.height / 2 - sw.y - sw.height / 2) < 2, `${width}: Music Only is on the title's row`);
  await field.fill("words");
  await field.press("Enter");
  await title("Music");
  await tick.click();
  check(await title("Lecture"), `${width}: without it the same words find all audio`);
  await p.reload();
  check(!(await tick.isChecked()), `${width}: remembered`);
  await tick.click();
  // A source without a site or a filter: the button is there, disabled, and a greyed switch.
  await p.route("**/config", async (r) => { const a = await r.fetch(), j = await a.json(); j.sources = j.sources.map((x) => ({ ...x, home: "", music_only: false })); await r.fulfill({ response: a, json: j }); });
  await p.reload();
  await open.waitFor();
  check(await open.isDisabled() && await tick.isDisabled() && await tick.isChecked(), `${width}: without a site it is disabled, without a filter the switch is greyed and on`);
  await p.unroute("**/config");
  await p.goto("about:blank");
}
await p.setViewportSize({ width: 1280, height: 900 });
const paste = async (link, says) => {
  await p.goto("about:blank");
  await p.goto(`${srv.base}/#/import`);
  const field = p.getByPlaceholder("Paste a link");
  await field.waitFor();
  await field.fill(link);
  await field.press("Enter");
  return says ? p.getByText(says, { exact: true }).waitFor({ timeout: 8000 }).then(() => true, () => false) : sleep(2500);
};
check(await paste("https://guard.test/list/3", "This link holds 3 tracks, pick the ones you want"), "a list says how many it holds");
check(await p.getByText("Row 2", { exact: true }).isVisible(), "and shows its tracks");
check(await paste("https://guard.test/list/1", "This link holds 1 track"), "a list of one track is a list too");
check(await paste("https://guard.test/list/100", "These are the first 100 of 150 tracks, pick the ones you want"), "a list in part says so");
check(await paste("https://guard.test/list/501", "These are the first 500 of 501 tracks, pick the ones you want"), "also when Ametone cuts it");
check(await paste("https://guard.test/list/private", "This list is private or does not exist"), "a private list says so");
check(await p.getByPlaceholder("Paste a link").inputValue() === "https://guard.test/list/private", "and the link stays in the field");
check(await paste("https://guard.test/list/0", "This list has no tracks"), "an empty list says so");
// A list link stays in the search with loading rows: the editor never shows, not even for a moment.
{
  await p.goto("about:blank");
  await p.goto(`${srv.base}/#/import`);
  const field = p.getByPlaceholder("Paste a link");
  await field.waitFor();
  await field.fill("https://guard.test/list/slow2");
  await field.press("Enter");
  let editor = false, rows = false;
  for (let i = 0; i < 60 && !(await p.getByText("Row 1", { exact: true }).isVisible()); i++) {
    editor ||= await p.getByRole("textbox", { name: "Title", exact: true }).isVisible();
    rows ||= await p.locator('[aria-label="Loading tracks"]').isVisible();
    await sleep(50);
  }
  check(!editor, "a list link never opens the editor");
  check(rows, "it shows loading rows while the list comes");
}
await paste("https://guard.test/track/7?list=3");
check((await p.getByRole("textbox", { name: "Title", exact: true }).inputValue()) === "Track g-7", "a link that names a track opens that track");
await browser.close();
fs.rmSync(site, { recursive: true, force: true });
finish(srv.stop);
