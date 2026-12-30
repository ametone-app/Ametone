// Your Image for the guards: puts a picture on the page, and measures every text and icon against what is drawn behind it.
import { sleep } from "./guard-lib.mjs";

/** Pictures drawn in the page: [name, painter(g, w, h)]. */
export const PICTURES = {
  white: "g.fillStyle='#fff';g.fillRect(0,0,w,h)",
  black: "g.fillStyle='#000';g.fillRect(0,0,w,h)",
  split: "g.fillStyle='#fff';g.fillRect(0,0,w,h/2);g.fillStyle='#0a1408';g.fillRect(0,h/2,w,h/2)",
  across: "g.fillStyle='#f4f6ff';g.fillRect(0,0,w/2,h);g.fillStyle='#050a18';g.fillRect(w/2,0,w/2,h)",
  checker: "for(let y=0;y<h;y+=40)for(let x=0;x<w;x+=40){g.fillStyle=(x+y)/40%2?'#fff':'#000';g.fillRect(x,y,40,40)}",
  spots: "g.fillStyle='#0c1220';g.fillRect(0,0,w,h);g.fillStyle='#fff';for(let i=0;i<900;i++)g.fillRect((i*337)%w,(i*911)%h,6,6)",
  accent: "g.fillStyle='oklch(0.746 0.16 233)';g.fillRect(0,0,w,h)",
};

/** Saves a picture (a painter above, or an image as a data address) as this browser's own background; load the page anew after it. */
export const givePicture = (p, painter, prefs = {}) => p.evaluate(async ([painter, prefs]) => {
  const c = document.createElement("canvas"); c.width = 1600; c.height = 1200;
  const g = c.getContext("2d");
  if (painter.startsWith("data:")) { const i = new Image(); i.src = painter; await i.decode(); c.width = i.width; c.height = i.height; g.drawImage(i, 0, 0); } else new Function("g", "w", "h", painter)(g, 1600, 1200);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.95));
  await new Promise((ok, no) => {
    const r = indexedDB.open("ametone-background", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("images");
    r.onerror = () => no(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction("images", "readwrite");
      t.objectStore("images").put({ blob, info: { has: true, v: Math.random().toString(36), width: c.width, height: c.height, brightness: 0.5 } }, localStorage.getItem("ametone.account") || "");
      t.oncomplete = () => { r.result.close(); ok(); };
    };
  });
  localStorage["ametone.backdrop"] = JSON.stringify({ look: "image", image: prefs });
  localStorage["ametone.rain"] ??= "off";
}, [painter, prefs]);

/** Waits until the picture's versions are on the page. */
export const pictureShown = (p) => p.waitForFunction(() => [...document.querySelectorAll(".backdrop canvas")].some((c) => c.width > 1), null, { timeout: 15000 });

/** How each bare text and icon reads as it is drawn, its edge counted, but not what fades out at the end of a sideways list: two pictures of the page (with the letters, and with only
 *  their edges) give the letters' own points, and each is held against what lies within 2 px of it, in patches of 10 px. */
export async function legible(p, tool, least = 4.5) {
  const items = await p.evaluate(() => {
    const out = [], main = document.getElementById("app-main"), adaptive = main.hasAttribute("data-adaptive"), OWN = ":is(.bg-surface, .bg-surface-opaque, .bg-surface-elevated, .bg-bg, .bg-secondary:not(span.overflow-hidden), .bg-primary, .bg-primary-soft, .story-field, .study-picture, input, textarea, span:has(> input), [data-pane], [data-active], [data-toolbar], [data-cover-badge], [class*='bg-bg/'], [data-away], .sr-only)";
    const add = (el, r, what) => {
      const g = el.closest(OWN); if (g && g !== main && main.contains(g)) return;
      let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      let x = Math.max(0, r.left), y = Math.max(0, r.top), x2 = Math.min(innerWidth, r.right), y2 = Math.min(innerHeight, r.bottom);
      for (let e = el.parentElement; e && e !== main; e = e.parentElement) if (getComputedStyle(e).overflowX !== "visible") { const c = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(e).overflowX) && (r.right > c.right - 48 && e.scrollLeft + e.clientWidth < e.scrollWidth - 2 || r.left < c.left + 48 && e.scrollLeft > 2)) return; x = Math.max(x, c.left); x2 = Math.min(x2, c.right); y = Math.max(y, c.top); y2 = Math.min(y2, c.bottom); }
      if (o < 0.99 || !el.checkVisibility() || x2 - x < 3 || y2 - y < 5 || el.closest(":disabled, [aria-disabled=true]")) return;
      const top = document.elementFromPoint((x + x2) / 2, (y + y2) / 2);
      if (!top || !(el.contains(top) || top.contains(el))) return;
      out.push({ what, x, y, w: x2 - x, h: y2 - y, ink: adaptive ? el.closest("[data-ink]")?.dataset.ink : "light", small: !what.startsWith("icon") && parseFloat(getComputedStyle(el).fontSize) < 13 });
    };
    const w = document.createTreeWalker(main, 5), range = document.createRange();
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (n.data.trim()) { range.selectNodeContents(n); for (const r of range.getClientRects()) { const b = n.parentElement.getBoundingClientRect(); add(n.parentElement, { left: r.left, top: r.top, right: Math.min(r.right, b.right || r.right), bottom: r.bottom }, n.data.trim().slice(0, 30)); } } }
      else if (n.tagName === "svg") add(n, n.getBoundingClientRect(), `icon ${n.getAttribute("class")?.match(/lucide-[a-z-]+/)?.[0] ?? ""}`);
    }
    return out;
  });
  const shot = async () => { await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await sleep(120); return (await p.screenshot()).toString("base64"); };
  const still = await p.addStyleTag({ content: "*{transition:none!important;animation-play-state:paused!important}" }), a = await shot();
  const hide = await p.addStyleTag({ content: "#app-main *{color:transparent!important;-webkit-text-fill-color:transparent!important} #app-main svg{visibility:hidden!important}" }), b = await shot();
  await hide.evaluate((e) => e.remove()); await still.evaluate((e) => e.remove());
  const found = await tool.evaluate(async ({ a, b, items, wide }) => {
    const load = async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0); return [g, i.width / wide]; };
    const [A, k] = await load(a), [B] = await load(b), lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return items.map((t) => {
      const m = 3, x = Math.max(0, Math.round(t.x * k) - m), y = Math.max(0, Math.round(t.y * k) - m), w = Math.round(t.w * k) + 2 * m, h = Math.round(t.h * k) + 2 * m;
      const p = A.getImageData(x, y, w, h).data, q = B.getImageData(x, y, w, h).data, Y = new Float32Array(w * h), Z = new Float32Array(w * h);
      for (let i = 0; i < Y.length; i++) { const j = i * 4; Y[i] = 0.2126 * lin(p[j]) + 0.7152 * lin(p[j + 1]) + 0.0722 * lin(p[j + 2]); Z[i] = 0.2126 * lin(q[j]) + 0.7152 * lin(q[j + 1]) + 0.0722 * lin(q[j + 2]); }
      const light = t.ink !== "dark", tone = [...Y].sort((s, u) => (light ? u - s : s - u))[Math.max(1, (Y.length * 0.012) | 0)];
      const on = Y.map((v, i) => (Math.abs(v - Z[i]) > 0.004 && Math.abs(Math.sqrt(v) - Math.sqrt(tone)) < 0.13 ? 1 : 0)), n = Math.round(10 * k), R = Math.max(1, Math.round(1.5 * k));
      const lows = [], icon = t.what.startsWith("icon"); // an icon's edge goes with it, so it is taken from the first picture
      for (let cy = 0; cy < h; cy += n) for (let cx = 0; cx < w; cx += n) {
        let ink = 0, inks = 0, ring = 0, rings = 0;
        for (let yy = cy; yy < Math.min(h, cy + n); yy++) for (let xx = cx; xx < Math.min(w, cx + n); xx++) {
          const i = yy * w + xx; if (on[i]) { ink += Y[i]; inks++; continue; }
          let near = 0; for (let dy = -R; dy <= R && !near; dy++) for (let dx = -R; dx <= R; dx++) if (on[(yy + dy) * w + xx + dx] && xx + dx >= 0 && xx + dx < w) { near = 1; break; }
          if (near) { ring += icon ? Y[i] : Z[i]; rings++; }
        }
        if (inks < 4 * k || rings < 4 * k) continue;
        const u = ink / inks, v = ring / rings; lows.push((Math.max(u, v) + 0.05) / (Math.min(u, v) + 0.05));
      }
      return { ...t, low: lows.length ? Math.min(...lows) : 99 };
    }).filter((t) => t.low < 99);
  }, { a, b, items, wide: p.viewportSize().width });
  return { n: found.length, low: Math.min(99, ...found.map((f) => f.low)), under: found.filter((f) => f.low < least), list: found };
}
