// VIS-60: on every screen, window and menu (tests/screens.mjs) the text of a control stands in its middle, and text beside an
// icon on the icon's middle, measured from pixels at 100, 125, 150 and 200 % and on a phone. Measured with capitals in place
// of the words: the font's line counts, not the letters a name happens to have.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/text-middle-check.mjs [folder for screenshots]   (ONLY=<screens>, SCALES=1,1.25,1.5,2,phone, LIST=1)
import path from "node:path";
import { loadPlaywright, reporter, sleep } from "./guard-lib.mjs";
import { everyScreen, startDemo } from "./screens.mjs";

/** Words become capitals; each line of text with what it belongs to: a control of one line, or an icon beside it. */
const prepare = () => {
  const CONTROL = "button, a[href], label:not(.cursor-text), [role=tab], [role=menuitem], [role=option], [role=radio], [role=combobox], [role=switch], summary, kbd, [data-chip], .rounded-full";
  const style = document.createElement("style");
  style.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; text-shadow: none !important; } canvas, video { visibility: hidden !important; } [data-no-ink] * { -webkit-text-fill-color: transparent !important; }";
  document.head.append(style);
  const top = [...document.querySelectorAll("[role=dialog], [role=menu], [role=listbox]")].filter((d) => d.checkVisibility()).at(-1) ?? document.body;
  const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT), nodes = [];
  for (let n; (n = walk.nextNode());) if (/[\p{L}\p{N}]/u.test(n.data) && n.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !n.parentElement.closest("svg, [aria-hidden=true]:not(button *, a *, label *)")) nodes.push(n);
  for (const n of nodes) n.data = n.data.replace(/[\p{L}\p{N}\p{M}\p{P}\p{S}]/gu, "H");
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const out = [];
  for (const n of nodes) {
    const e = n.parentElement, s = getComputedStyle(e), size = parseFloat(s.fontSize), g = document.createRange();
    g.selectNodeContents(n);
    const lines = [...g.getClientRects()].filter((r) => r.width > 4);
    if (lines.length !== 1) continue;
    const q = lines[0], mid = (q.top + q.bottom) / 2;
    if (q.top < 1 || q.bottom > innerHeight - 1 || q.left < 0 || q.right > innerWidth) continue;
    // Where a name is cut, its dots are not its ink.
    const end = e.getBoundingClientRect().right, seen = q.right > end + 1 ? end - size * 1.5 : q.right;
    if (seen - q.left < 4) continue;
    // Nothing may cover it, or its ink is not its own.
    const hit = document.elementFromPoint(q.left + Math.min(8, q.width / 2), mid);
    if (!hit || !(e === hit || e.contains(hit) || hit.contains(e))) continue;
    const c = e.closest(CONTROL), name = `${e.tagName.toLowerCase()} ${size}px ${String(e.className).slice(0, 50)}`;
    let to = null, why = "";
    // An icon in the same row, centred on it.
    for (let x = e; x && x !== top && !to; x = x.parentElement) {
      const row = x.parentElement, rs = row && getComputedStyle(row);
      if (!rs || !/flex/.test(rs.display) || rs.flexDirection !== "row" || rs.alignItems !== "center") { if (x === c) break; continue; }
      const icon = [...row.children].map((k) => (k.matches("svg") ? k : k.children.length === 1 && k.firstElementChild.matches("svg") ? k.firstElementChild : null)).find((k) => k && k !== x && k.checkVisibility());
      if (icon) { const r = box(icon); if (r.b - r.t < 30) { to = r; why = "icon"; } }
      if (x === c) break;
    }
    if (!to && c) { const r = box(c); if (r.b - r.t < size * 3.2 && Math.abs((r.t + r.b) / 2 - mid) < size * 0.45) { to = r; why = "box"; } }
    if (!to || Math.abs((to.t + to.b) / 2 - mid) > size * 0.45) continue;
    out.push({ name, why, size, l: q.left, r: Math.min(seen, q.left + 60), t: mid - size * 0.75, b: mid + size * 0.75, mid: (to.t + to.b) / 2, in: (c?.getAttribute("aria-label") ?? c?.className ?? "").toString().slice(0, 40) });
  }
  return out;
};

/** Rows of ink (the difference of the two pictures) inside each line's own place. */
const read = async ([a, b, items, k]) => {
  const load = async (s) => { const i = new Image(); i.src = `data:image/png;base64,${s}`; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height); };
  const [p, q] = [await load(a), await load(b)], W = p.width;
  return items.map((it) => {
    const rows = [], t0 = Math.max(0, Math.floor(it.t * k)), t1 = Math.min(p.height, Math.ceil(it.b * k)), l = Math.ceil(it.l * k), r = Math.floor(it.r * k);
    for (let y = t0; y < t1; y++) { let s = 0; for (let x = l; x < r; x++) { const i = (y * W + x) * 4; s += Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]); } rows.push(s); }
    const full = [...rows].sort((m, n) => n - m)[Math.min(4, rows.length - 1)], on = rows.map((s, i) => [s, i]).filter(([s]) => s > full * 0.12);
    if (!on.length || full < 200) return null;
    const first = on[0], last = on.at(-1), top = first[1] + 1 - Math.min(1, first[0] / full), bottom = last[1] + Math.min(1, last[0] / full);
    return (t0 + (top + bottom) / 2) / k - it.mid;
  });
};

const { chromium } = await loadPlaywright(), { check, finish } = reporter(), shots = process.argv[2];
const SCALES = (process.env.SCALES ?? "1,1.25,1.5,2,phone").split(",");
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] }), srv = await startDemo();
const found = new Map();
const one = async (scale) => {
  const phone = scale === "phone", k = phone ? 2.625 : Number(scale), far = new Set();
  let n = 0;
  const missing = await everyScreen(browser, srv.base, async (p, name) => {
    await p.evaluate(() => document.fonts.ready);
    const items = await p.evaluate(prepare);
    await sleep(120);
    const shot = async () => (await p.screenshot({ animations: "disabled" })).toString("base64");
    const a = await shot();
    await p.evaluate(() => document.documentElement.setAttribute("data-no-ink", ""));
    const b = await shot(), off = await p.evaluate(read, [a, b, items, k]);
    if (shots) await import("node:fs").then((fs) => fs.writeFileSync(path.join(shots, `${scale}-${name.replace(/\W+/g, "-")}.png`), Buffer.from(a, "base64")));
    items.forEach((it, i) => {
      if (off[i] === null) return;
      n++;
      // Browsers put text on whole device pixels: half of one at 100 %, and a little. At 125 and 150 % the box itself falls
      // between pixels too: one whole. No style changes that (tried: text-box, translate, padding).
      const most = Number.isInteger(k) || phone ? 0.62 : 1 / k + 0.29;
      const key = `${it.why} ${it.name} | ${it.in}`;
      if (process.env.LIST) { const f = found.get(key) ?? {}; (f[scale] ??= []).push(off[i]); found.set(key, f); }
      if (Math.abs(off[i]) > most) far.add(`${off[i] > 0 ? "+" : ""}${off[i].toFixed(2)} ${key} (${name})`);
    });
  }, { phone, only: process.env.ONLY, options: { deviceScaleFactor: k } });
  check(n > 0 && !far.size, `${phone ? "a phone" : `${k * 100} %`}: ${n} texts in the middle${far.size ? `, ${far.size} not:\n        ${[...far].slice(0, 40).join("\n        ")}` : ""}`);
  check(!missing.length, `every screen opened${missing.length ? `: ${missing.join("; ")}` : ""}`);
};
for (let i = 0; i < SCALES.length; i += 2) await Promise.all(SCALES.slice(i, i + 2).map(one));
for (const [key, f] of [...found].sort()) console.log(Object.entries(f).map(([s, v]) => `${s}:${Math.min(...v).toFixed(2)}${Math.max(...v) - Math.min(...v) > 0.05 ? `..${Math.max(...v).toFixed(2)}` : ""}`).join(" "), key);
await finish(async () => { await browser.close(); await srv.stop(); });
