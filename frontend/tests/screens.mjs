// Every screen, window and menu of the app, for the guards that look at all of them: each opens from a fresh page of the
// made-up library (--demo). A new screen gets its line here in the commit that builds it.
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { newContext, REPO, sleep } from "./guard-lib.mjs";

const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => r(port)); }); });

/** A server on the made-up library; its folder stays in the temp folder, since making the songs takes minutes the first time. */
export async function startDemo() {
  fs.mkdirSync(path.join(os.tmpdir(), "ametone-guard-demo"), { recursive: true });
  const dir = path.join(os.tmpdir(), "ametone-guard-demo"), port = await freePort(), base = `http://127.0.0.1:${port}`;
  const child = spawn(process.env.AMETONE_PYTHON || "python3", [path.join(REPO, "backend/main.py"), "--demo", "--cache-dir", dir, "--host", "127.0.0.1", "--port", String(port)], { stdio: "ignore", env: { ...process.env, AMETONE_NO_PLUGIN_UPDATE: "1" } });
  process.on("exit", () => child.kill());
  for (let i = 0; ; i++) {
    if (child.exitCode !== null) throw new Error(`the demo ended by itself: does another one still use ${dir}?`);
    try { if ((await fetch(`${base}/library`)).ok) break; } catch { /* not yet */ }
    if (i > 900) { child.kill(); throw new Error("the demo did not start"); }
    await sleep(500);
  }
  return { base, stop: async () => { const gone = new Promise((r) => child.once("exit", r)); child.kill(); await gone; } };
}

/** What a step can do: press what has this name, press the first of a selector, open a row's menu. */
const press = (p, name, n = 0) => p.evaluate(([name, n]) => {
  const re = new RegExp(name), top = [...document.querySelectorAll("[role=dialog], [role=menu]")].filter((d) => d.checkVisibility()).at(-1);
  const all = [...(top ?? document).querySelectorAll("button, a, [role=menuitem], [role=tab]")].filter((b) => b.checkVisibility() && re.test((b.getAttribute("aria-label") ?? b.textContent).trim()));
  if (!all[n]) throw new Error(`nothing called ${name}`);
  for (const t of ["pointerdown", "pointerup"]) all[n].dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, button: 0, pointerType: "mouse" }));
  if (!all[n].matches('[aria-haspopup="menu"][data-state=open]')) all[n].click();
}, [name, n]).then(() => sleep(700));
const first = (p, q) => p.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.checkVisibility()); if (!e) throw new Error(`no ${q}`); e.click(); }, q).then(() => sleep(900));
const play = (p) => first(p, "#app-main [data-pick-index] [data-row-main]");

/** [name, address, steps, "phone" | "computer" for one size only] */
export const SCREENS = [
  ["Import", "import"],
  ["Import: an editor", "library/edit/{track}"],
  ["Import: Advanced", "library/edit/{track}", (p) => press(p, "^(Advanced|Advanced options)")],
  ["Import: Search Details", "library/edit/{track}", (p) => press(p, "^Search$|^Search Details")],
  ["Import: From Library", "library/edit/{track}", (p) => press(p, "^From Library")],
  ["Library: Browse", "library/all"],
  ["Library: a playlist", "library/playlist/{playlist}"],
  ["Library: Favorites", "library/favorites"],
  ["Library: an artist", "library/all", (p) => first(p, "[data-flip] button, button[data-flip]")],
  ["Library: Trash", "library/trash"],
  ["Library: Filters", "library/all", (p) => press(p, "^Filters")],
  ["Library: a track's menu", "library/all", (p) => press(p, "^More")],
  ["Library: selecting", "library/all", async (p) => { await press(p, "^More"); await press(p, "^Select"); }],
  ["Library: a playlist's menu", "library/playlist/{playlist}", (p) => press(p, "^More for")],
  ["Library: Edit Playlist", "library/playlist/{playlist}", (p) => press(p, "^Edit")],
  ["Library: Share", "library/playlist/{playlist}", (p) => press(p, "^Share")],
  ["Library: numbers of a list", "library/favorites", (p) => first(p, "[data-list-stats]")],
  ["Library: the lists", "library/all", (p) => first(p, "[data-lists]"), "phone"],
  ["Library: New Playlist", "library/all", async (p, phone) => { if (phone) await first(p, "[data-lists]"); await press(p, "^New Playlist"); }],
  ["Library: delete a playlist", "library/playlist/{playlist}", async (p) => { await press(p, "^More for"); await press(p, "^Delete"); }],
  ["Player: small", "library/all", play],
  ["Player: full", "library/all", async (p, phone) => { await play(p); await first(p, phone ? "[data-pane=island] button" : '[aria-label="Open Full Player"], [aria-label^="Full"], [aria-label^="Expand"]'); }],
  ["Study", "study"],
  ["Study: full", "study", (p) => press(p, "^Start Session")],
  ["Stats", "stats"],
  ["Stats: a story", "stats", (p) => first(p, '[aria-label="Your stories"] button')],
  ["Settings", "settings"],
  ["Settings: Find a Setting", "settings", async (p) => { await p.locator('input[placeholder="Find a setting"]').filter({ visible: true }).first().fill("vol"); await sleep(600); }],
];

/** Opens each screen in turn and hands it over: `look(page, name, phone)`. `before(page)` runs on a new page, `only` picks by
 *  name. Resolves the screens that could not be opened. */
export async function everyScreen(browser, base, look, { phone = true, before, only, options = {} } = {}) {
  const items = (await (await fetch(`${base}/library`)).json()).items, lists = await (await fetch(`${base}/playlists`)).json();
  const at = { track: items[0].id, playlist: (lists.items ?? lists.playlists ?? lists)[0].id }, missing = [];
  const ctx = await newContext(browser, { viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 860 }, hasTouch: phone, isMobile: phone, serviceWorkers: "block", ...options });
  await ctx.addInitScript(() => localStorage.setItem("ametone.shared", "off"));
  for (const [name, hash, steps, size] of SCREENS) {
    if ((size && size !== (phone ? "phone" : "computer")) || (only && !new RegExp(only).test(name))) continue;
    const p = await ctx.newPage();
    try {
      await before?.(p);
      await p.goto(`${base}/#/${hash.replace(/\{(\w+)\}/, (_, k) => at[k])}`);
      await sleep(/edit/.test(hash) ? 2600 : 1800);
      await steps?.(p, phone);
      await look(p, name, phone);
    } catch (e) { missing.push(`${name}: ${String(e.message ?? e).split("\n").find((l) => /Error|nothing|no /.test(l))?.slice(0, 120)}`); }
    await p.close();
  }
  await ctx.close();
  return missing;
}
