// VIS-16: on a touch screen every control of every screen, window and menu (tests/screens.mjs) answers a 44 px tap around its
// centre. Usage: AMETONE_PYTHON=<python> node frontend/tests/touch-targets-check.mjs   (ONLY=<screen names>)
import { loadPlaywright, reporter, sleep } from "./guard-lib.mjs";
import { everyScreen, startDemo } from "./screens.mjs";

// Smaller on purpose: [what it is, why].
const SMALLER = [
  [/^(input|textarea)(\[combobox\])? .* \d+x(2[6-9]|3\d|4[0-3]):/, "a text field: wide, and a tap anywhere in its box counts"],
  [/^input "[^"]*" \d+x4:/, "a slider: the library's (my-you-eye#272)"],
  [/^div\[slider\] "Seek"/, "the position's caret: the whole bar answers"],
  [/^button\[tab\] "[^"]*" \d+x38:/, "tabs: the library's (my-you-eye#272)"],
  [/^button "Edit /, "a tag's own text: beside it stand its × and the field, which have their room"],
  [/^button "Filter field: [^"]*" \d+x\d+: below\b/, "18 px under its middle; then the switch below begins"],
  [/^button "New (Playlist|Shared List)" \d+x\d+: below\b/, "the first row of its list stands 6 px under it"],
];

/** What of each shown control does not answer 20 px from its centre. */
const measure = (debug) => {
  const CONTROL = 'button, a[href], input:not([type=hidden]), textarea, select, [role=switch], [role=slider], [role=tab], [role=radio], [role=checkbox], [role=menuitem], [role=combobox], summary, [role=option], [data-row-main]';
  const top = [...document.querySelectorAll("[role=dialog], [role=menu], [role=listbox]")].filter((d) => d.checkVisibility()).at(-1), out = {};
  let n = 0;
  for (const c of (top ?? document).querySelectorAll(CONTROL)) {
    const r = (/after:inset-0/.test(c.className) ? c.parentElement.closest(".relative") : c).getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (!c.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || c.disabled || r.width < 2 || x < 1 || y < 1 || x > innerWidth - 1 || y > innerHeight - 1 || c.closest("[aria-hidden=true]")) continue;
    const label = c.closest("label") ?? (c.id ? document.querySelector(`label[for="${CSS.escape(c.id)}"]`) : null);
    const bar = (e) => e?.closest("[data-pane=bar], .island, [data-info-text]") && !c.closest("[data-pane=bar], .island"); // the page runs under these
    const mine = (e) => e && (c.contains(e) || label?.contains(e));
    if (!mine(document.elementFromPoint(x, y))) continue; // under something else
    if ([[r.left + 1, y], [r.right - 1, y]].some(([a, b]) => a < 0 || a > innerWidth || c.closest("[class*=overflow-x-auto]") && (a < c.closest("[class*=overflow-x-auto]").getBoundingClientRect().left || a > c.closest("[class*=overflow-x-auto]").getBoundingClientRect().right))) continue; // half scrolled away
    n++;
    const miss = [], away = (e, px, py) => { const q = e.getBoundingClientRect(); return Math.hypot(Math.max(q.left - px, 0, px - q.right), Math.max(q.top - py, 0, py - q.bottom)); };
    for (const [dx, dy] of [[-20, 0], [20, 0], [0, -20], [0, 20]]) {
      const px = x + dx, py = y + dy;
      if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) continue;
      const hit = document.elementFromPoint(px, py), other = hit?.closest(CONTROL) ?? hit?.closest("label, .touch-none"); // a switch's part, a slider's line
      if (bar(hit)) continue;
      // Closer than 44 px to the next one: the place between them belongs to the nearer, which a slider's line reaches down to.
      if (!mine(hit) && !(other && !other.matches("[data-row-main]") && away(other, px, py) <= away(c, px, py) + 4)) miss.push(dx ? (dx < 0 ? "left" : "right") : dy < 0 ? "above" : "below", !debug ? "" : `[${Math.round(px)},${Math.round(py)} of ${Math.round(r.top)}-${Math.round(r.bottom)}: ${hit?.tagName} ${hit?.getAttribute("aria-label")?.slice(0, 30)} ${Math.round(hit?.getBoundingClientRect().top)}-${Math.round(hit?.getBoundingClientRect().bottom)} .${String(hit?.className).slice(0, 50)}]`);
    }
    const edge = (size) => Math.min(6, size / 4);
    // What is seen of a control is its own, whatever stands beside it.
    for (const [px, py] of [[r.left + edge(r.width), y], [r.right - edge(r.width), y], [x, r.top + edge(r.height)], [x, r.bottom - edge(r.height)]]) {
      const hit = document.elementFromPoint(px, py)?.closest(CONTROL);
      if (hit && !bar(hit) && r.width <= 120 && !mine(hit) && !hit.contains(c) && px > 0 && px < innerWidth && py > 0 && py < innerHeight) miss.push(`taken by "${(hit.getAttribute("aria-label") ?? hit.textContent).trim().slice(0, 20)}"`);
    }
    if (miss.length) out[`${c.tagName.toLowerCase()}${c.getAttribute("role") ? `[${c.getAttribute("role")}]` : ""} "${(c.getAttribute("aria-label") ?? c.textContent).trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}: ${miss.join(" ")}`] = 1;
  }
  return { n, small: Object.keys(out) };
};

const { chromium } = await loadPlaywright(), { check, finish } = reporter();
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] }), srv = await startDemo();
const missing = await everyScreen(browser, srv.base, async (p, name) => {
  const small = new Set();
  let n = 0;
  for (let i = 0; i < 14; i++) { // down a long page, one screen after another
    const m = await p.evaluate(measure, !!process.env.DEBUG);
    n += m.n;
    m.small.forEach((s) => small.add(s));
    const more = await p.evaluate(() => { const was = scrollY; scrollBy(0, innerHeight * 0.6); return scrollY > was + 2 && !document.querySelector("[role=dialog], [role=menu]"); });
    if (!more) break;
    await sleep(250);
  }
  const left = [...small].filter((s) => !SMALLER.some(([what]) => what.test(s)));
  check(n > 0 && !left.length, `${name}: ${n} controls${left.length ? `, too small:\n        ${left.join("\n        ")}` : ""}`);
}, { only: process.env.ONLY });
check(!missing.length, `every screen opened${missing.length ? `: ${missing.join("; ")}` : ""}`);
finish(async () => { await browser.close(); await srv.stop(); });
