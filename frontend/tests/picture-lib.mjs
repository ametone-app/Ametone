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

/** Every text and icon in view on the page itself with its colour, then a picture without them: the lowest contrast of each
 *  over all points of its box. Returns those under `least`, the lowest of all, and how many were measured. */
export async function contrast(p, tool, least = 4.5) {
  const items = await p.evaluate(() => {
    const out = [], cv = document.createElement("canvas"); cv.width = cv.height = 1;
    const g = cv.getContext("2d", { willReadFrequently: true });
    const rgb = (css) => { g.clearRect(0, 0, 1, 1); g.fillStyle = css; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
    const main = document.getElementById("app-main"), walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const s0 = getComputedStyle;
    const add = (el, rects, what) => {
      let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
      if (o < 0.99 || el.closest("[data-away], :disabled, [aria-disabled=true], [data-disabled], .sr-only") || (el.clientWidth === 1 && s0(el).position === "absolute")) return;
      const s = getComputedStyle(el); if (s.visibility !== "visible") return;
      if (el.closest(".study-picture")) return; // its own scene
      const own = el.closest("[data-ink]"), cut = [];
      for (let e = el.parentElement; e && e !== main; e = e.parentElement) if (getComputedStyle(e).overflowX !== "visible") { const b = e.getBoundingClientRect(), f = e.className.includes?.("edge-fade") ? 40 : 0; cut.push([b.left, b.top, b.right - f, b.bottom]); }
      for (const r of rects) {
        const x = Math.max(0, r.left, ...cut.map((c) => c[0])), y = Math.max(0, r.top, ...cut.map((c) => c[1])), x2 = Math.min(innerWidth, r.right, ...cut.map((c) => c[2])), y2 = Math.min(innerHeight, r.bottom, ...cut.map((c) => c[3]));
        if (x2 - x < 3 || y2 - y < 5) continue;
        const top = document.elementFromPoint((x + x2) / 2, (y + y2) / 2); // covered by a bar, or cut by a scrolling row
        if (!top || !(el.contains(top) || top.contains(el))) continue;
        out.push({ what, x, y, w: x2 - x, h: y2 - y, c: rgb(s.color), ink: own?.dataset.ink ?? "" });
      }
    };
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === 3) { if (n.data.trim()) { const r = document.createRange(); r.selectNodeContents(n); add(n.parentElement, r.getClientRects(), n.data.trim().slice(0, 30)); } }
      else if (n.tagName === "svg") add(n, [n.getBoundingClientRect()], `icon ${n.getAttribute("class")?.match(/lucide-[a-z-]+/)?.[0] ?? ""} of ${(n.closest("button, a, [data-row-main]")?.getAttribute("aria-label") ?? n.parentElement?.textContent ?? "").slice(0, 24)}`);
    }
    return out;
  });
  const hide = await p.addStyleTag({ content: "*{transition:none!important} #app-main *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important} #app-main svg{visibility:hidden!important}" });
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await sleep(p.viewportSize().width > 1500 ? 500 : 120); // a large window is drawn slowly without a graphics chip
  const shot = (await p.screenshot()).toString("base64");
  await hide.evaluate((e) => e.remove());
  const found = await tool.evaluate(async ({ shot, items, wide }) => {
    const i = new Image(); i.src = "data:image/png;base64," + shot; await i.decode();
    const c = document.createElement("canvas"); c.width = i.width; c.height = i.height;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(i, 0, 0);
    const k = i.width / wide, lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), Y = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return items.map((t) => {
      const w = Math.max(1, Math.floor(t.w * k)), h = Math.max(1, Math.floor(t.h * k)), d = g.getImageData(Math.ceil(t.x * k), Math.ceil(t.y * k), w, h).data, ink = Y(t.c[0], t.c[1], t.c[2]);
      let low = 99; for (let j = 0; j < d.length; j += 4) { const y = Y(d[j], d[j + 1], d[j + 2]), r = (Math.max(y, ink) + 0.05) / (Math.min(y, ink) + 0.05); if (r < low) low = r; }
      return { ...t, low };
    });
  }, { shot, items, wide: p.viewportSize().width });
  return { n: found.length, low: Math.min(99, ...found.map((f) => f.low)), bad: found.filter((f) => f.low < least).map((f) => `${f.low.toFixed(2)} "${f.what}" ${f.ink} at ${Math.round(f.x)},${Math.round(f.y)}`) };
}
