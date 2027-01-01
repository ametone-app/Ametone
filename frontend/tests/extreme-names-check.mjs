// LIB-89: every screen, window and menu (tests/screens.mjs) filled with the worst names: nothing leaves the screen or its
// box, and no row gets taller. Usage: AMETONE_PYTHON=<python> node frontend/tests/extreme-names-check.mjs [folder for
// screenshots]   (ONLY=<screen names>, SIZE=phone|computer)
import path from "node:path";
import { loadPlaywright, reporter, sleep } from "./guard-lib.mjs";
import { everyScreen, startDemo } from "./screens.mjs";

const NAMES = [
  "Unbroken".repeat(30),
  "A very long title that goes on and on with many ordinary words until nobody can read it any more ".repeat(3).trim(),
  "Z" + "\u0338\u0322\u031b\u031f\u032d\u032e\u0325\u035a".repeat(4) + "algo Title",
  "أغنية طويلة جدا عن المطر والمدينة القديمة في الليل ".repeat(5).trim(),
  "非常长的歌曲名称没有任何空格".repeat(12),
  "दिल की धड़कन और संगीत की शाम ".repeat(4).trim(),
  "abc\u202egpj.3pm abcd",
  "Line one\nLine two\r\nLine three",
  "👨‍👩‍👧‍👦🎵".repeat(40),
  "﷽".repeat(20),
  "น้ำตาแสงใต้ที่นี่".repeat(10),
  "\u200e \u200b",
];
const ONE = /^(title|subtitle|album|artist|value)$/, MANY = /^(artists|albums|genres)$/;

/** Every name in an answer of the server replaced, each track with one of them. */
function fill(data) {
  let n = 0;
  const walk = (o, list) => {
    if (Array.isArray(o)) return o.forEach((x) => walk(x, list));
    if (!o || typeof o !== "object") return;
    const name = NAMES[n++ % NAMES.length];
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string" && v && (ONE.test(k) || (k === "name" && !list))) o[k] = name;
      else if (MANY.test(k) && Array.isArray(v) && typeof v[0] === "string") o[k] = [name, "Second"];
      else if (k === "custom_fields") for (const t of Object.keys(v ?? {})) v[t] = name;
      else walk(v, list);
    }
  };
  walk(data);
  return data;
}

const before = (p) => p.route((u) => /^\/(library|playlists|shares|stats|facets|suggestions)(\/[^/]+)?$/.test(u.pathname), async (r) => {
  if (r.request().method() !== "GET") return r.continue();
  const a = await r.fetch().catch(() => null);
  if (!a) return;
  let data;
  try { data = await a.json(); } catch { return r.fulfill({ response: a }); }
  return r.fulfill({ response: a, json: fill(data) });
});

/** What of the page breaks: wider than the screen, a part outside it, text over the edge of its box, a taller row. */
const look = () => {
  const out = new Set(), V = innerWidth, short = (e) => `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") ?? e.textContent).trim().slice(0, 16)}" ${String(e.className?.baseVal ?? e.className).slice(0, 60)}`;
  const clipped = (e) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).overflowX !== "visible") { const r = x.getBoundingClientRect(); if (r.left >= -1 && r.right <= V + 1) return true; } return false; };
  if (document.scrollingElement.scrollWidth > V) out.add(`the page is ${document.scrollingElement.scrollWidth} px wide`);
  for (const e of document.querySelectorAll("body *")) {
    if (!e.checkVisibility({ opacityProperty: true }) || e.closest("svg, [aria-hidden=true], [data-marker]")) continue;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.width && r.height && (r.right > V + 1 || r.left < -1) && e.textContent.trim() && !clipped(e)) out.add(`outside the screen: ${short(e)} ${Math.round(r.left)}..${Math.round(r.right)}`);
    // The text itself, not what hangs on it (the larger place for a tap of an (i)).
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !n.data.trim() || s.display === "inline" || s.overflowX !== "visible" || !e.clientWidth) continue;
      const t = document.createRange();
      t.selectNodeContents(n);
      const q = t.getBoundingClientRect();
      if ((q.right > r.right + 2 || q.left < r.left - 2) && !clipped(e)) out.add(`over its box: ${short(e)} ${Math.round(q.width)} in ${Math.round(r.width)}`);
    }
    if (e.matches("button, a[href], input") && r.width > 2) { // a control pushed out of the card or window it belongs to
      const box = e.closest("[role=dialog], [role=menu], .bg-surface, li, [role=listitem]")?.getBoundingClientRect();
      if (box && (r.left < box.left - 12 || r.right > box.right + 12) && !clipped(e)) out.add(`pushed out of its box: ${short(e)}`);
    }
  }
  for (const list of document.querySelectorAll("[role=list]")) {
    const tall = [...list.querySelectorAll("[data-pick-index]")].filter((e) => e.checkVisibility()).map((e) => Math.round(e.getBoundingClientRect().height));
    if (new Set(tall).size > 1) out.add(`rows of different heights: ${[...new Set(tall)]}`);
  }
  return [...out].slice(0, 10);
};

const { chromium } = await loadPlaywright(), { check, finish } = reporter(), shots = process.argv[2];
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] }), srv = await startDemo();
await Promise.all([true, false].filter((phone) => !process.env.SIZE || (process.env.SIZE === "phone") === phone).map(async (phone) => {
  const size = phone ? "phone" : "computer";
  const missing = await everyScreen(browser, srv.base, async (p, name) => {
    await sleep(300);
    const wrong = await p.evaluate(look);
    if (shots) await p.screenshot({ path: path.join(shots, `${size}-${name.replace(/\W+/g, "-")}.png`) });
    check(!wrong.length, `${size}, ${name}${wrong.length ? `:\n        ${wrong.join("\n        ")}` : ""}`);
  }, { phone, before, only: process.env.ONLY });
  check(!missing.length, `${size}: every screen opened${missing.length ? `: ${missing.join("; ")}` : ""}`);
}));
finish(async () => { await browser.close(); await srv.stop(); });
