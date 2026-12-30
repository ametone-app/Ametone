// ROL-01, IMP-75, IMP-90: the Android app on a plugin-only server. An Editor's shared link opens and plays, a failed download says
// why, and a Listener is told that the account can only listen.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; AMETONE_PYTHON=<python> node frontend/tests/plugin-only-share-check.mjs <dir>
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { loadPlaywright, newContext, reporter, serveDir, startBackend, until } from "./guard-lib.mjs";

const dir = process.argv[2];
if (!dir || !fs.existsSync(path.join(dir, "index.html"))) { console.error("usage: node plugin-only-share-check.mjs <app build>"); process.exit(2); }
const plugins = fs.mkdtempSync(path.join(os.tmpdir(), "ametone-guard-plugin-"));
fs.mkdirSync(path.join(plugins, "ametone_one-1.0.dist-info"));
fs.writeFileSync(path.join(plugins, "ametone_one-1.0.dist-info", "METADATA"), "Metadata-Version: 2.1\nName: ametone-one\nVersion: 1.0\n");
fs.writeFileSync(path.join(plugins, "ametone_one-1.0.dist-info", "entry_points.txt"), "[ametone.sources]\none = ametone_one:Source\n");
fs.writeFileSync(path.join(plugins, "ametone_one.py"), `
import subprocess
class Source:
    api, id, name, hint = 1, "one", "First", "Link or search terms"
    def item_id(self, url):
        return "one-" + url.split("/track/")[1] if "one.test/track/" in url else None
    def info(self, url):
        return {"title": "Song", "author": "Someone", "duration": 20}
    def search(self, q, limit):
        return []
    def fetch(self, url, dest_dir, item_id, progress):
        if url.endswith("/bad"):
            raise RuntimeError("refused")
        p = f"{dest_dir}/{item_id}.webm"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "sine=f=300:d=20", "-c:a", "libopus", p], check=True)
        return p
`);
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const page = (await serveDir(dir)).replace("127.0.0.1", "localhost");
const srv = await startBackend("plugin-only-share", { PYTHONPATH: plugins, SAVE_DIRECTORY: undefined, AMETONE_AUTH: undefined, AMETONE_SETUP_CODE: "TEST2345" });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const post = async (url, body, token) => (await fetch(srv.base + url, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) })).json();

async function share(token, link) {
  const ctx = await newContext(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await ctx.addInitScript(({ base, token, link }) => {
    localStorage.setItem("ametone.setupAsked", "1");
    localStorage.setItem("ametone.shared", "off");
    if (!localStorage.getItem("ametone.server")) localStorage.setItem("ametone.server", JSON.stringify({ base, token, mediaKey: "", addresses: [base], processing: true }));
    let text = link;
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: {
      AmetoneLibrary: { audioAccess: async () => ({ state: "granted" }), access: async () => ({ read: true, write: true }), scan: async () => ({ files: [] }), forget: async () => {}, listAudio: async () => ({ files: [] }) },
      AmetoneLinks: { pending: async () => { const t = text; text = null; return { url: null, text: t, file: null }; } },
    } };
    window.said = [];
    setInterval(() => { const t = document.querySelector(".going[data-message] .going-message [role]")?.textContent; if (t && window.said.at(-1) !== t) window.said.push(t); }, 60);
  }, { base: srv.base, token, link });
  const p = await ctx.newPage();
  p.setDefaultTimeout(9000);
  p.asked = [];
  p.segments = 0;
  p.on("request", (r) => { if (r.url().startsWith(srv.base)) p.asked.push(new URL(r.url()).pathname); });
  p.on("response", (r) => { if (r.url().includes("/preview/segment") && r.ok()) p.segments++; });
  await p.goto(page);
  return p;
}
const said = (p, re) => until(() => p.evaluate((s) => window.said.some((t) => new RegExp(s).test(t)), re.source), 8000).catch(() => false);
const play = (p) => p.getByRole("button", { name: /play preview|^play/i }).first().click();

try {
  await post("/auth/setup", { name: "owner", password: "owner-pass-1", code: "TEST-2345" });
  const admin = (await post("/auth/login", { name: "owner", password: "owner-pass-1", app: true })).token;
  const tokens = {};
  for (const role of ["editor", "listener"]) {
    await post("/auth/users", { name: role, password: "a-password-1", role: "editor" }, admin); // no Listener is made here (ROL-06)
    tokens[role] = (await post("/auth/login", { name: role, password: "a-password-1", app: true })).token;
  }
  // A Listener from earlier: put into the stored accounts by hand.
  await srv.down();
  const file = fs.readdirSync(srv.dir, { recursive: true }).map((f) => path.join(srv.dir, f)).find((f) => path.basename(f) === "auth.json");
  const doc = JSON.parse(fs.readFileSync(file, "utf8"));
  doc.users.find((u) => u.name === "listener").role = "listener";
  fs.writeFileSync(file, JSON.stringify(doc));
  await srv.back();
  let p = await share(tokens.editor, "https://one.test/track/7");
  await play(p);
  check(await until(() => p.segments > 1, 9000).catch(() => false), "an Editor's shared link opens and its preview plays");
  await p.context().close();
  p = await share(tokens.editor, "https://one.test/track/bad");
  await play(p).catch(() => {});
  check(await said(p, /Could not get this track from its source/), "a failed download says why");
  check(!(await p.evaluate(() => window.said)).some((t) => /could not play/.test(t)), "and not only that the preview could not play", await p.evaluate(() => window.said));
  await p.context().close();
  p = await share(tokens.listener, "https://one.test/track/7");
  check(await said(p, /You cannot import links\s*Your account can only listen/), "a Listener is told so", await p.evaluate(() => window.said));
  check(!p.asked.some((u) => /^\/(search|source-|preview|info)/.test(u)), "and nothing is asked of the server for it", p.asked);
  await p.context().close();
} finally {
  await browser.close();
  await srv.stop();
  fs.rmSync(plugins, { recursive: true, force: true });
}
finish();
process.exit();
