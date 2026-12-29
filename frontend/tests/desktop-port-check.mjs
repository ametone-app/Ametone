// DSK-05: what the desktop app's page keeps (localStorage, offline files) is there again when another program holds its port.
// Needs Electron (desktop/node_modules or ELECTRON=<binary>) and a built UI.
// Usage: xvfb-run -a node frontend/tests/desktop-port-check.mjs
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { desktopEnv, loadPlaywright, REPO, reporter, sleep, until } from "./guard-lib.mjs";

const { _electron } = await loadPlaywright();
const { check, finish } = reporter();
const DESK = path.join(REPO, "desktop"), ELECTRON = process.env.ELECTRON ?? path.join(DESK, "node_modules/electron/dist/electron");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ametone-guard-port-")), data = path.join(dir, "data");
fs.mkdirSync(path.join(dir, "music")); fs.mkdirSync(data);
fs.writeFileSync(path.join(data, "desktop.json"), JSON.stringify({ libraryDir: path.join(dir, "music") }));
const env = desktopEnv();
let app, page;
async function open() {
  app = await _electron.launch({ executablePath: ELECTRON, args: [DESK, `--user-data-dir=${data}`, "--mute-audio"], env });
  page = await app.firstWindow();
  await page.waitForLoadState("domcontentloaded");
  await until(() => page.evaluate(() => !!document.querySelector("nav, main")));
}
const kept = () => page.evaluate(async () => {
  const f = await (await (await navigator.storage.getDirectory()).getFileHandle("marker").catch(() => null))?.getFile();
  return [localStorage.getItem("marker"), f ? await f.text() : null, location.origin].join(" ");
});
/** The server answers the page: a list, an answer in pieces that stays open, and a body on its way there. */
const works = () => page.evaluate(async () => {
  const list = (await fetch("/library")).ok, stream = new EventSource("/playback/events?device=guard&name=Guard");
  const hears = await new Promise((r) => { stream.onopen = () => r(true); setTimeout(() => r(false), 5000); });
  stream.close();
  const put = await fetch("/fx-presets", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(await (await fetch("/fx-presets")).json()) });
  return [list, hears, put.status, isSecureContext].join();
});
const port = () => JSON.parse(fs.readFileSync(path.join(data, "desktop.json"), "utf8")).port;
try {
  await open();
  await page.evaluate(async () => {
    localStorage.setItem("marker", "one");
    const w = await (await (await navigator.storage.getDirectory()).getFileHandle("marker", { create: true })).createWritable();
    await w.write("two"); await w.close();
  });
  const first = await kept(), mine = port();
  check(first.startsWith("one two ") , `a first start (${first})`);
  check(mine >= 20000 && mine < 30000, `its port is not one the system hands out by itself (${mine})`);
  await sleep(1500); // Chromium writes localStorage a moment later
  await app.close();

  const other = net.createServer((s) => s.destroy());
  await new Promise((r) => other.listen(mine, "127.0.0.1", r));
  await open();
  check(await kept() === first, `another program holds the port: all is there (${await kept()})`);
  { const w = await works(); check(w === "true,true,200,true", `and the server answers: lists, the open stream, changes (${w})`); }
  check(await page.evaluate(() => fetch("/library").then((r) => r.status)) === 200 && port() === mine, "the port of the page is not changed");
  await page.evaluate(() => localStorage.setItem("marker", "three"));
  await sleep(1500);
  await app.close();
  await new Promise((r) => other.close(r));

  await open();
  check(await kept() === first.replace("one", "three"), `the port is free again: also what was kept meanwhile (${await kept()})`);
  { const w = await works(); check(w === "true,true,200,true", `and the server answers (${w})`); }
} catch (e) {
  check(false, `stopped: ${String(e).slice(0, 500)}`);
}
await app?.close().catch(() => {});
finish(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));
