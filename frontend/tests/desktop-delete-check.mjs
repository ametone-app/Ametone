// SEC-35: Delete After Import in the desktop app deletes files the person picked or dropped, once, and no other path that a
// page names; never one inside the library folder.
// Needs Electron (desktop/node_modules or ELECTRON=<binary>) and a built UI.
// Usage: xvfb-run -a node frontend/tests/desktop-delete-check.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { desktopEnv, loadPlaywright, REPO, reporter } from "./guard-lib.mjs";

const { _electron } = await loadPlaywright();
const { check, finish } = reporter();
const DESK = path.join(REPO, "desktop"), ELECTRON = process.env.ELECTRON ?? path.join(DESK, "node_modules/electron/dist/electron");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ametone-guard-delete-"));
const lib = path.join(dir, "music"), data = path.join(dir, "data");
fs.mkdirSync(lib); fs.mkdirSync(data);
fs.writeFileSync(path.join(data, "desktop.json"), JSON.stringify({ libraryDir: lib }));
const file = (d, name) => { const p = path.join(d, name); fs.writeFileSync(p, "x"); return p; };
const picked = file(dir, "picked.mp3"), other = file(dir, "a letter.txt"), mine = file(lib, "mine.mp3");
const app = await _electron.launch({ executablePath: ELECTRON, args: [DESK, `--user-data-dir=${data}`, "--mute-audio"], env: desktopEnv() });
try {
  const page = await app.firstWindow();
  await page.waitForFunction(() => !!window.ametoneDesktop, null, { timeout: 40000 });
  await page.evaluate(() => { const i = document.createElement("input"); i.type = "file"; i.multiple = true; i.id = "pick-test"; document.body.append(i); });
  const del = (paths) => page.evaluate(async (p) => (await window.ametoneDesktop.deleteFiles(p)).deleted, paths);
  check((await del([other, picked])) === 0 && fs.existsSync(other) && fs.existsSync(picked), "a path the page only names is not deleted");
  await page.setInputFiles("#pick-test", [picked, mine]);
  const paths = await page.evaluate(() => [...document.getElementById("pick-test").files].map((f) => window.ametoneDesktop.pathForFile(f)));
  check(paths.join() === [picked, mine].join(), `picked files have their paths ${paths}`);
  check(await page.evaluate((p) => window.ametoneDesktop.pathForFile(new File(["x"], p)), other) === "", "a file the page makes up has none");
  check((await del([...paths, other])) === 1 && !fs.existsSync(picked), "a picked file is deleted");
  check(fs.existsSync(other), "  the one beside it, which was only named, is not");
  check(fs.existsSync(mine), "  nor one inside the library folder");
  file(dir, "picked.mp3");
  check((await del([picked])) === 0 && fs.existsSync(picked), "a new file of the same name is not deleted by an old pick");
} finally {
  await app.close().catch(() => {});
  fs.rmSync(dir, { recursive: true, force: true });
}
finish();
