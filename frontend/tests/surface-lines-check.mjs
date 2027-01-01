// VIS-34, VIS-36, BDP-07: measured in the picture, not in the style: every surface that should have a line shows it, and
// the fine noise that hides the steps of few dark shades lies over the background.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/surface-lines-check.mjs
import { loadPlaywright, newContext, reporter, sleep, startBackend } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("surfacelines");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const browser = await chromium.launch({ args: ["--mute-audio"] });

/** In the page: the parts with a line, and how strongly the picture shows it; the longest run of one colour in `flat`. */
const measure = async ([png, k, flat]) => {
  const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode();
  const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0);
  const at = (x, y) => { const d = g.getImageData(Math.max(0, x - 3), y, 7, 1).data, o = [0, 0, 0]; for (let n = 0; n < 28; n++) if (n % 4 < 3) o[n % 4] += d[n] / 7; return o; }, far = (a, b) => Math.max(...a.map((v, n) => Math.abs(v - b[n])));
  const one = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), rgba = (v) => { one.clearRect(0, 0, 1, 1); one.fillStyle = v; one.fillRect(0, 0, 1, 1); return [...one.getImageData(0, 0, 1, 1).data]; };
  const missing = []; let lines = 0, run = 0, longest = 0, last = "";
  for (const e of document.querySelectorAll("#app-main .bg-surface")) {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e), l = rgba(s.borderTopColor), y = Math.round(r.top * k);
    if (!e.checkVisibility() || e.closest("[data-away]") || e.parentElement.closest(".bg-surface") || parseFloat(s.borderTopWidth) < 1 || l[3] < 14 || r.width < 60 || r.top < 70 || r.top > innerHeight - 110) continue;
    const x = Math.round((r.left + r.width / 2) * k), inside = at(x, y + 3 * k - 1), want = far(l.slice(0, 3), inside) * l[3] / 255; let got = 0;
    for (let d = -1; d < 2 * k; d++) got = Math.max(got, far(at(x, y + d), inside));
    lines++; if (got < want * 0.4) missing.push(`${e.innerText.slice(0, 14).replace(/\n/g, " ")} ${got.toFixed(0)} of ${want.toFixed(0)}`);
  }
  const row = g.getImageData(flat.x * k, flat.y * k, flat.w * k, 1).data;
  for (let n = 0; n < row.length; n += 4) { const v = `${row[n]},${row[n + 1]},${row[n + 2]}`; run = v === last ? run + 1 : 1; last = v; longest = Math.max(longest, run); }
  return { lines, missing, longest };
};

for (const [name, size] of [["computer", { viewport: { width: 1280, height: 800 } }], ["phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) for (const surface of ["solid", "frosted", "tint"]) {
  const ctx = await newContext(browser, { ...size, serviceWorkers: "block", bypassCSP: true });
  await ctx.addInitScript((s) => { localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.surface", JSON.stringify({ surface: s, dark: 0 })); localStorage.setItem("ametone.backdrop", JSON.stringify({ look: "fog" })); }, surface);
  const p = await ctx.newPage(), k = size.deviceScaleFactor ?? 1; let lines = 0; const missing = [], runs = [];
  for (const page of ["study", "stats", "settings"]) {
    await p.goto(`${srv.base}/?n=${page}#/${page}`); await p.locator("#app-main .bg-surface").first().waitFor(); await sleep(1500);
    const r = await p.evaluate(measure, [(await p.screenshot()).toString("base64"), k, { x: 1, y: 300, w: name === "phone" ? 8 : 22 }]);
    lines += r.lines; missing.push(...r.missing.map((m) => `${page}: ${m}`)); runs.push(r.longest);
  }
  const bent = surface === "tint" && name === "computer";
  check(bent ? !lines : lines > 4 && !missing.length, `${name}, ${surface}: ${bent ? "no line where light bends" : `each of ${lines} surfaces shows its line`} ${missing.join(", ")}`);
  // Everything but the background out of the way: with the fine noise no shade stands alone for long.
  await p.addStyleTag({ content: "#app-main { opacity: 0 !important; }" }); await sleep(300);
  const bare = await p.evaluate(measure, [(await p.screenshot()).toString("base64"), k, { x: 0, y: 400, w: size.viewport.width }]);
  check(bare.longest < 40, `${name}, ${surface}: the fine noise covers the fog (longest run of one shade ${bare.longest} pixels)`);
  await ctx.close();
}
// The header is glass from the window's first pixel to its line: bright things scrolling under it never show above it.
for (const surface of ["frosted", "clear", "tint"]) {
  const ctx = await newContext(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block", bypassCSP: true });
  await ctx.addInitScript((s) => { localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.surface", JSON.stringify({ surface: s, dark: 0 })); }, surface);
  const p = await ctx.newPage();
  await p.goto(`${srv.base}/#/settings`); await p.locator("#app-main .bg-surface").first().waitFor(); await sleep(800);
  await p.evaluate(() => { const e = document.createElement("div"); e.style.cssText = "height:3000px;background:#fff"; document.querySelector("#app-main").prepend(e); scrollTo(0, 600); }); await sleep(500);
  const png = (await p.screenshot({ clip: { x: 0, y: 0, width: 390, height: 70 } })).toString("base64");
  const rows = await p.evaluate(async (png) => { const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0);
    const end = Math.round((document.querySelector("[data-pane=bar]").getBoundingClientRect().bottom - 1) * 2); return Array.from({ length: end }, (_, y) => g.getImageData(2, y, 1, 1).data[0]); }, png);
  const jumps = [[0, 1], [1, 2], [rows.length - 2, rows.length - 3], [rows.length - 1, rows.length - 2]], off = jumps.flatMap(([a, b]) => (Math.abs(rows[a] - rows[b]) > 8 ? [`${a}: ${rows[a]}, beside ${rows[b]}`] : []));
  check(!off.length, `phone, ${surface}: the header is glass from its first row to its line${off.length ? ` (rows ${off.join("; ")})` : ""}`);
  await ctx.close();
}
await browser.close();
await srv.stop();
finish();
