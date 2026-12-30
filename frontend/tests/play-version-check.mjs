// PHN-54: the app for Google Play has the Internet Archive as its only source and no Settings › Plugins, also beside a
// server with others, and says nothing of them; the APK has them.
// Usage: VITE_APP=1 VITE_PLAY=1 npx vite build --outDir <play> --emptyOutDir; the same without VITE_PLAY for <apk>;
//        AMETONE_PYTHON=<python> node frontend/tests/play-version-check.mjs <play> <apk>
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { loadPlaywright, reporter, sleep, startBackend } from "./guard-lib.mjs";

const [play, apk] = process.argv.slice(2);
if (!play || !apk) { console.error("usage: node play-version-check.mjs <play build> <app build>"); process.exit(2); }
let dir = play;
const plugins = fs.mkdtempSync(path.join(os.tmpdir(), "ametone-guard-plugin-"));
for (const [n, name, host] of [["one", "First", "one.test"], ["archive", "Internet Archive", "archive.org"], ["other", "Third", "other.archive.org"]]) {
  const info = path.join(plugins, `ametone_${n}-1.0.dist-info`);
  fs.mkdirSync(info);
  fs.writeFileSync(path.join(info, "METADATA"), `Metadata-Version: 2.1\nName: ametone-${n}\nVersion: 1.0\n`);
  fs.writeFileSync(path.join(info, "entry_points.txt"), `[ametone.sources]\n${n} = ametone_${n}:Source\n`);
  fs.writeFileSync(path.join(plugins, `ametone_${n}.py`), `
class Source:
    api, id, name, hint = 1, "${n}", "${name}", "Link or search terms"
    def item_id(self, url):
        return "${n}-" + url.split("/track/")[1].split("?")[0] if "//${host}/track/" in url else None
    def is_list(self, url):
        return True if "//${host}/list/" in url else False if "//${host}/track/" in url else None
    def items(self, url):
        return [{"id": f"${n}-{i}", "url": f"https://${host}/track/{i}", "title": f"Song {i}", "author": "Someone", "duration": 60} for i in (1, 2)] if "//${host}/list/" in url else None
    def info(self, url):
        n = url.split("/track/")[1].split("?")[0]
        if n == "broken":
            raise ValueError("no such track")
        return {"title": "Song " + n, "author": "Someone", "duration": 60}
    def search(self, q, limit):
        return []
    def fetch(self, url, dest_dir, item_id, progress):
        raise RuntimeError("not in this check")
`);
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
const site = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0]), f = path.join(dir, p === "/" ? "index.html" : p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
await new Promise((r) => site.listen(0, "127.0.0.1", r));
const page = `http://localhost:${site.address().port}`;
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("play-version", { PYTHONPATH: plugins });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const stop = async () => { await browser.close(); site.close(); await srv.stop(); };
process.on("uncaughtException", async (e) => { console.error(e); await stop(); process.exit(1); });


/** The app on the server: what Import and Settings show, and where links go. */
async function look(build, links) {
  dir = build;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  await ctx.addInitScript((base) => {
    localStorage.setItem("ametone.shared", "off");
    localStorage.setItem("ametone.server", JSON.stringify({ base, token: "", mediaKey: "", addresses: [base], serverId: "" }));
  }, srv.base);
  const p = await ctx.newPage();
  await p.goto(`${page}/#/import`);
  await sleep(2500);
  const text = () => p.locator("body").innerText();
  const start = await text(), says = [];
  for (const link of links) {
    const field = p.getByRole("textbox", { name: /Link/ });
    await field.fill(link);
    await field.press("Enter");
    await sleep(1500);
    says.push({ text: await text(), titles: await p.locator("input").evaluateAll((all) => all.map((i) => i.value)) });
  }
  await p.goto(`${page}/#/settings`);
  await sleep(1200);
  const settings = await text();
  await ctx.close();
  return { start, says, settings };
}

const g = await look(play, ["https://one.test/track/7", "https://other.archive.org/track/7", "https://archive.org/track/7"]);
const a = await look(apk, ["https://one.test/track/7"]);
await stop();
const refused = (s) => s.text.includes("Only links of the Internet Archive can be opened") && !s.titles.includes("Song 7");
check(!/First|Third/.test(g.start + g.settings), "Google Play: the other sources are nowhere");
check(refused(g.says[0]), "  a link of another source is refused in plain words");
check(refused(g.says[1]), "  also one at an address of the Archive that another source answers for");
check(g.says[2].titles.includes("Song 7"), "  a link of the Internet Archive opens");
check(g.settings.includes("Account") && !/Plugins/.test(g.settings), "  Settings has no Plugins");
check(["First", "Internet Archive", "Third"].every((n) => a.start.includes(n)) && a.says[0].titles.includes("Song 7"), "the APK has them all and opens their links");
check(/Plugins/.test(a.settings), "  and Settings › Plugins");
finish();
