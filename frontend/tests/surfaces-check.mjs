// VIS-34 to VIS-37: Settings › Display › Surfaces. Over a bright picture small text reads at 4.5:1 on every glass, each
// surface draws one line, bent glass none, buttons go down and come back without passing their size, phones bend with Clear only, and text without a
// ground has its shadow whole.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/surfaces-check.mjs
import { execFileSync } from "node:child_process";
import path from "node:path";
import { loadPlaywright, newContext, reporter, sleep, startBackend, tone } from "./guard-lib.mjs";

const { chromium, firefox } = await loadPlaywright();
const { check, finish } = reporter();
const srv = await startBackend("surfaces");
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const mp3 = path.join(srv.dir, "a.mp3"), pic = path.join(srv.dir, "bright.png");
tone(mp3, 60, 220);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=0xf2f4f8:s=640x400", "-frames:v", "1", pic]);
await Promise.all(Array.from({ length: 14 }, (_, i) => srv.upload({ id: `sf${i}`, title: `Song ${String(i).padStart(2, "0")}`, audio: mp3 })));
const browser = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl", "--mute-audio", "--autoplay-policy=no-user-gesture-required"] });

/** Contrast of an element's text against the brightest tenth of what is behind it, its own shadow included. */
async function contrast(p, loc) {
  const k = await p.evaluate(() => devicePixelRatio);
  const colour = await loc.evaluate((e) => { const c = document.createElement("canvas").getContext("2d"); c.fillStyle = getComputedStyle(e, e.matches("input") ? "::placeholder" : null).color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); });
  const alpha = await loc.evaluate((e) => { let a = 1; for (let x = e; x; x = x.parentElement) a *= +getComputedStyle(x).opacity; return a; });
  const st = await p.addStyleTag({ content: "*, *::placeholder { -webkit-text-fill-color: transparent !important; caret-color: transparent !important; } svg { visibility: hidden !important; }" });
  await sleep(80);
  const b = await loc.boundingBox(), clip = { x: b.x, y: b.y, width: Math.min(b.width, 90), height: b.height };
  const png = (await p.screenshot({ animations: "disabled" })).toString("base64"); // whole: a cut-out one loses part of the glass
  await st.evaluate((e) => e.remove());
  return p.evaluate(async ([png, colour, alpha, clip, k]) => {
    const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode();
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(clip.width * k)); c.height = Math.max(1, Math.round(clip.height * k)); const g = c.getContext("2d"); g.drawImage(i, -Math.round(clip.x * k), -Math.round(clip.y * k));
    const d = g.getImageData(0, 0, c.width, c.height).data, f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), L = (r, a, q) => 0.2126 * f(r) + 0.7152 * f(a) + 0.0722 * f(q), all = [];
    for (let n = 0; n < d.length; n += 4) all.push([L(d[n], d[n + 1], d[n + 2]), n]);
    all.sort((a, q) => a[0] - q[0]);
    const [bg, n] = all[Math.floor(all.length * 0.9)], t = L(...[0, 1, 2].map((j) => colour[j] * alpha + d[n + j] * (1 - alpha)));
    return (Math.max(t, bg) + 0.05) / (Math.min(t, bg) + 0.05);
  }, [png, colour, alpha, clip, k]);
}

async function open(phone, engine = browser, extra = {}) {
  const ctx = await newContext(engine, phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: "block", bypassCSP: true, ...extra } : { viewport: { width: 1280, height: 800 }, serviceWorkers: "block", bypassCSP: true, ...extra });
  await ctx.addInitScript(() => { localStorage.setItem("ametone.shared", "off"); if (!localStorage.getItem("ametone.backdrop")) localStorage.setItem("ametone.backdrop", JSON.stringify({ look: "image", image: {} })); });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  await p.goto(`${srv.base}/#/settings`);
  await p.getByRole("radiogroup", { name: "Surfaces" }).waitFor();
  return { ctx, p };
}
const go = async (p) => { await p.goto(`${srv.base}/?n=${Math.random()}#/library/browse/artist/Tester`); await p.getByText("Song 05", { exact: true }).first().waitFor(); await p.locator("main [role=list] [data-row-main]").nth(2).click(); await sleep(1300); };
const look = (p) => p.evaluate(() => ({ glass: document.documentElement.dataset.glass ?? null, bent: document.querySelectorAll("[data-bend]").length }));

async function run(phone) {
  const name = phone ? "phone" : "computer", { ctx, p } = await open(phone);
  await p.locator("input[type=file][accept='image/*']").first().setInputFiles(pic);
  await sleep(1200);
  const clear = p.getByRole("radiogroup", { name: "Surfaces" }).getByRole("radio", { name: "Clear" });
  check(!(await clear.isDisabled()), `${name}: Clear is offered`);
  await p.getByRole("radiogroup", { name: "Surfaces" }).locator("label", { hasText: "Frosted" }).click();
  await sleep(400);
  const knobs = await p.evaluate(() => [...document.querySelectorAll("main button[role=switch]")].map((e) => [e.dataset.state, getComputedStyle(e).backgroundColor, getComputedStyle(e).backgroundImage]));
  const ons = new Set(knobs.filter((k) => k[0] === "checked").map(String)), offs = new Set(knobs.filter((k) => k[0] === "unchecked").map(String));
  check(ons.size === 1 && offs.size === 1 && ![...ons][0].includes("gradient") && [...ons][0].split(",")[1] !== [...offs][0].split(",")[1], `${name}: switches on glass: on is the accent, off a film`);
  const box = await p.evaluate(() => ["checked", "indeterminate", "unchecked"].map((state) => {
    const b = document.createElement("button"); b.setAttribute("role", "checkbox"); b.dataset.state = state;
    b.className = "bg-bg data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary"; document.querySelector("#app-main").append(b);
    const c = getComputedStyle(b).backgroundColor; b.remove(); return c;
  }));
  check(box[0] === box[1] && box[0] !== box[2] && !/0\.0/.test(box[0]), `${name}: a ticked and a half-ticked box keep the accent (${box[0]})`);
  for (const [label, style] of [["Solid", "solid"], ["Frosted", "frosted"], ["Tinted", "tint"], ["Clear", "clear"]]) {
    await p.goto(`${srv.base}/#/settings`);
    await p.getByRole("radiogroup", { name: "Surfaces" }).locator("label", { hasText: label }).click();
    await go(p);
    const at = await look(p), solid = style === "solid", tag = `${name}, ${label}`;
    check(at.glass === (solid ? null : style) && (solid || style === "frosted" || (phone && style === "tint") ? at.bent === 0 : at.bent >= 3), `${tag}: drawn as ${at.glass ?? "solid"}, ${at.bent} panes bent`);
    if (solid) {
      const s = await p.evaluate(() => { document.querySelectorAll("#app-main, #app-main [data-ink]").forEach((e) => { e.dataset.ink = "light"; }); const t = [...document.querySelectorAll("main [role=list] .truncate")].filter((e) => /Song|Tester/.test(e.textContent)), c = t.map((e) => getComputedStyle(e)); return { shadow: c.length > 10 && c.every((x) => x.textShadow !== "none"), room: c.every((x) => x.overflow === "clip" && parseFloat(x.overflowClipMargin) >= 8), cards: [...document.querySelectorAll("main .bg-secondary:not(span.overflow-hidden)")].every((e) => getComputedStyle(e).textShadow === "none") }; });
      check(s.shadow && s.room && s.cards, `${tag}: bare text has its shadow whole, text on a ground has none`);
      await p.evaluate(() => (document.getElementById("app-main").dataset.ink = "dark"));
      continue;
    }
    const places = {
      "list line": p.locator("[data-pane=header] [data-list-stats]"), "selected row": p.locator("main [role=list] [data-active] .truncate").last(),
      "search hint": p.locator("main input[type=search]:visible"), ...(phone ? { "the player": p.locator("[data-pane=island] .text-xs") } : { tab: p.getByRole("navigation", { name: "Main" }).getByText("Stats"), "the player": p.locator("[data-pane=player] .tabular-nums > span").first() }),
    };
    const got = [];
    for (const [w, l] of Object.entries(places)) got.push([w, await contrast(p, l.first())]);
    // Scrolled: white text and covers pass under the bar and the player.
    check(await p.evaluate(() => { const m = document.getElementById("app-main"), x = getComputedStyle(m); return x.overflowY !== "auto" || x.overflowX === "hidden"; }), "the page never slides sideways");
    await p.evaluate(() => (document.getElementById("app-main").scrollTop > -1 && getComputedStyle(document.getElementById("app-main")).overflowY === "auto" ? document.getElementById("app-main") : document.documentElement).scrollTo({ top: 260, behavior: "instant" }));
    await sleep(250);
    got.push(["over the list", await contrast(p, (phone ? p.locator("[data-pane=island] .text-xs") : p.getByRole("navigation", { name: "Main" }).getByText("Stats")).first())]);
    check(got.every(([, c]) => c >= 4.5), `${tag}: small text reads on a white picture (${got.map(([w, c]) => `${w} ${c.toFixed(1)}`).join(", ")})`);
    if (style === "tint") {
      // Tinted reaches the buttons: at every hue their text reads, at rest and pressed.
      await p.evaluate(() => { const m = document.getElementById("app-main"); (getComputedStyle(m).overflowY === "auto" ? m : document.documentElement).scrollTo({ top: 0, behavior: "instant" }); });
      await sleep(250);
      const sort = p.locator("main [aria-label^='Sort by']").first(), low = [];
      const hue0 = await p.evaluate(() => document.documentElement.style.getPropertyValue("--glass-hue"));
      for (let h = 0; h < 360; h += 30) {
        await p.evaluate((h) => document.documentElement.style.setProperty("--glass-hue", String(h)), h);
        const ground = await sort.evaluate((e) => { const box = e.closest("[data-toolbar]"); return getComputedStyle(box).backgroundColor + getComputedStyle(box, "::before").backgroundColor; });
        const at = [["button", await contrast(p, sort)], ["search hint", await contrast(p, p.locator("main input[type=search]:visible"))]];
        await sort.evaluate((e) => (e.dataset.pressed = ""));
        await sleep(300);
        at.push(["pressed", await contrast(p, sort)]);
        await sort.evaluate((e) => delete e.dataset.pressed);
        if (!phone) at.push(["sidebar tile", await contrast(p, p.locator('nav[aria-label="Library sources"] [data-row-main] span.bg-secondary').first())]);
        if (!ground.includes("oklch") || at.some(([, c]) => c < 4.5)) low.push(`${h}°: ${ground.includes("oklch") ? "" : "grey ground, "}${at.map(([w, c]) => `${w} ${c.toFixed(1)}`).join(", ")}`);
      }
      await p.evaluate((h) => document.documentElement.style.setProperty("--glass-hue", h), hue0);
      check(!low.length, `${tag}: buttons take the hue and read at every hue ${low.join("; ")}`);
    }
    const lines = await p.evaluate(() => [...document.querySelectorAll("[data-pane], main .bg-secondary, main [data-active]")].filter((e) => e.checkVisibility()).filter((e) => { const c = getComputedStyle(e), border = parseFloat(c.borderBottomWidth) > 0 && !/, 0\)$|\/ 0\)$|transparent/.test(c.borderBottomColor), ring = /inset [^,]*0px 0px 0px 1px|0px 0px 0px 1px[^,]*inset/.test(c.boxShadow); return border + ring > 1; }).map((e) => e.dataset.pane ?? e.className.slice(0, 40)));
    check(!lines.length, `${tag}: one line around every surface ${lines.join(", ")}`);
    if (at.bent) {
      const wrong = await p.evaluate(() => [...document.querySelectorAll("[data-bend]")].filter((e) => e.checkVisibility()).filter((e) => { const c = getComputedStyle(e), a = getComputedStyle(e, "::after"); return !["none", "normal"].includes(a.content) || c.boxShadow.includes("inset") || ["Top", "Right", "Bottom", "Left"].some((k) => parseFloat(c[`border${k}Width`]) > 0 && !/, 0\)$|\/ 0\)$|transparent/.test(c[`border${k}Color`])); }).map((e) => e.dataset.pane ?? e.className.slice(0, 40)));
      check(!wrong.length, `${tag}: bent glass draws no line ${wrong.join(", ")}`);
      const own = await p.evaluate(() => { const ids = [...document.querySelectorAll("[data-rim]")].map((e) => getComputedStyle(e).backdropFilter.match(/#(bend\d+)/)?.[1]); return { ids: ids.length, once: new Set(ids).size, there: ids.every((i) => i && document.getElementById(i)), bare: [...document.querySelectorAll("[data-bend]")].filter((e) => !e.querySelector("[data-rim]")).length }; });
      check(own.ids >= 3 && own.once === own.ids && own.there && !own.bare, `${tag}: each surface bends along its edge, each strip with a filter of its own ${JSON.stringify(own)}`);
      check(await p.evaluate(() => [...document.querySelectorAll(".island-light")].every((e) => /, 0\)$|\/ 0\)$|transparent/.test(getComputedStyle(e).borderTopColor))), `${tag}: the island's light draws no line of its own`);
    }
    // The cards: the list header's tint and blur, and everything on them reads.
    const tint = await p.evaluate(() => getComputedStyle(document.querySelector("[data-pane=header]"), "::before").backgroundColor);
    await p.goto(`${srv.base}/#/settings`);
    const row = p.getByRole("radiogroup", { name: "Surfaces" });
    await row.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await sleep(300);
    const card = await row.evaluate((e) => { const c = e.closest(".bg-surface"), b = getComputedStyle(c, "::before"); return { tint: b.backgroundColor, blur: b.backdropFilter, own: getComputedStyle(c).backdropFilter, wide: document.scrollingElement.scrollWidth - innerWidth }; });
    check(card.tint === tint && /blur\([1-9]/.test(card.blur) && card.own === "none" && card.wide <= 0, `${tag}: a card has the list header's tint and blur ${JSON.stringify(card)}`);
    const on = [["a description", p.getByText("How bars, menus and buttons look")], ["a choice", row.getByText("Solid")], ["the chosen one", row.getByText(label)]], read = [];
    for (const [w, l] of on) read.push([w, await contrast(p, l.first())]);
    const sound = p.getByRole("switch", { name: "Background Sound" });
    if ((await sound.getAttribute("data-state")) !== "checked") await sound.evaluate((e) => e.click());
    await sleep(400);
    const chosen = p.locator(".bg-surface:has(> [data-choice][data-state=checked]) .text-muted").last();
    await chosen.evaluate((e) => e.scrollIntoView({ block: "center" }));
    read.push(["a chosen card", await contrast(p, chosen)]);
    check(read.every(([, c]) => c >= 4.5), `${tag}: text on the cards reads on a white picture (${read.map(([w, c]) => `${w} ${c.toFixed(1)}`).join(", ")})`);
  }
  await ctx.close();
}
async function others() {
  const { ctx, p } = await open(false, browser, { reducedMotion: "reduce" });
  await p.evaluate(() => localStorage.setItem("ametone.surface", JSON.stringify({ surface: "frosted", dark: 1 })));
  await go(p);
  const s = await p.evaluate(() => { const b = document.querySelector("main button.bg-secondary"); b.dataset.pressed = ""; const c = getComputedStyle(b); return { scale: c.scale, dark: +getComputedStyle(document.documentElement).getPropertyValue("--glass-page") }; });
  check(s.scale === "none" && s.dark > 0.95, `reduced motion: buttons do not move. Glass Darkness at 100 %: ${s.dark}`);
  await ctx.close();
  // Nothing behind the page and a small window, so a machine without a graphics card keeps up with the movement.
  const t = await open(false, browser);
  await t.p.setViewportSize({ width: 900, height: 420 });
  await t.p.evaluate(() => { localStorage.setItem("ametone.surface", JSON.stringify({ surface: "frosted", dark: 0 })); localStorage.setItem("ametone.backdrop", JSON.stringify({ look: "none" })); localStorage.setItem("ametone.rain", "off"); });
  await go(t.p);
  // A quick tap shows the whole way down, and the way back never passes the full size.
  const btn = t.p.locator("main button.bg-secondary:not([aria-haspopup], [aria-expanded], [data-toolbar] *):visible").first(); // one that opens no list (VIS-40) and is no part of the toolbar, which keep their size
  await btn.scrollIntoViewIfNeeded();
  const press = () => btn.evaluate((e) => new Promise((ok) => {
    const seen = [], t0 = performance.now(), fire = (t) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, button: 0, pointerId: 5 }));
    let held = 0, ms = "";
    const gone = new MutationObserver(() => { if (e.dataset.pressed === undefined) held = performance.now() - t0; else ms = getComputedStyle(e).transitionDuration; });
    gone.observe(e, { attributes: true, attributeFilter: ["data-pressed"] });
    const tick = () => { seen.push([performance.now() - t0, parseFloat(getComputedStyle(e).scale) || 1]); if (performance.now() - t0 < 600) requestAnimationFrame(tick); else ok({ seen, held, ms }); };
    fire("pointerdown"); setTimeout(() => fire("pointerup"), 15); requestAnimationFrame(tick);
  }));
  const lowest = (q) => Math.min(...q.seen.map((x) => x[1]));
  // A slow frame can miss a whole press: up to three, until one was seen.
  let path = await press();
  for (let n = 0; n < 2 && lowest(path) === 1; n++) { await sleep(300); path = await press(); }
  const low = lowest(path);
  check(low < 0.99 && path.held >= 98 && path.ms.startsWith("0.08s") && Math.max(...path.seen.map((x) => x[1])) <= 1 && path.seen.at(-1)[1] === 1, `a tap of 15 ms is held down ${Math.round(path.held)} ms, the way down takes ${path.ms.split(",")[0]}, and back never passes its size`);
  const row = t.p.locator("main [role=list] [data-row-main]").nth(3);
  await row.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); // a menu closes when the page scrolls
  await sleep(400);
  await row.click({ button: "right" });
  await sleep(400);
  const menu = await t.p.getByRole("menu").evaluate((e) => { const c = getComputedStyle(e); return { blur: c.backdropFilter, bg: c.backgroundColor }; });
  check(/blur/.test(menu.blur) && /0\.8|0\.7/.test(menu.bg), `a menu is glass too (${menu.bg})`);
  await t.ctx.close();
  const f = await firefox.launch();
  const q = await open(false, f);
  check(await q.p.getByRole("radiogroup", { name: "Surfaces" }).getByRole("radio", { name: "Clear" }).isDisabled(), "Firefox: Clear is greyed");
  await q.p.evaluate(() => localStorage.setItem("ametone.surface", JSON.stringify({ surface: "clear", dark: 0 })));
  await go(q.p);
  check((await look(q.p)).glass === "frosted", "Firefox: a saved Clear is drawn as Frosted");
  await f.close();
}
// Tinted glass has the hue of Display › Colour, at once when another is chosen.
async function tinted() {
  const t = await open(false);
  await t.p.evaluate(() => localStorage.setItem("ametone.surface", JSON.stringify({ surface: "tint", dark: 0 })));
  await t.p.reload();
  const colour = t.p.getByRole("radiogroup", { name: /Colour/ });
  const hues = () => t.p.evaluate(() => { const c = getComputedStyle(document.documentElement), n = (v) => Number(v.match(/([\d.]+)\)?$/)[1]); return [n(c.getPropertyValue("--glass-hue").trim()), n(c.getPropertyValue("--color-primary").trim())]; });
  const seen = [];
  for (const name of ["Blue", "RGB", "Custom"]) {
    await colour.locator("label", { hasText: name }).click();
    await sleep(400);
    seen.push(await hues());
  }
  check(seen.every(([glass, accent]) => Math.abs(glass - accent) < 2) && Math.abs(seen[0][0] - seen[1][0]) > 0.1, `Tinted: the glass has the chosen colour (${seen.map((h) => h.map(Math.round).join("/")).join(", ")})`);
  // The page's ground has a little of it, also where a moving background paints it; your own picture keeps the theme's.
  const ground = async (look, surface) => {
    await t.p.evaluate(([look, surface]) => {
      localStorage.setItem("ametone.surface", JSON.stringify({ surface, dark: 0 }));
      localStorage.setItem("ametone.backdrop", JSON.stringify({ look, accent: "custom", accentHue: 20 }));
      localStorage.setItem("ametone.rain", "off");
    }, [look, surface]);
    await go(t.p);
    const png = (await t.p.screenshot({ clip: { x: 2, y: 420, width: 8, height: 8 } })).toString("base64");
    return t.p.evaluate(async (png) => {
      const i = new Image(); i.src = `data:image/png;base64,${png}`; await i.decode();
      const g = document.createElement("canvas").getContext("2d"); g.drawImage(i, 0, 0);
      const [r, , b] = g.getImageData(4, 4, 1, 1).data;
      return { red: r - b, own: document.documentElement.style.getPropertyValue("--color-bg") };
    }, png);
  };
  const [none, bars, frosted, picture] = [await ground("none", "tint"), await ground("bars", "tint"), await ground("bars", "frosted"), await ground("image", "tint")];
  check(none.red > 6 && bars.red > 6 && frosted.red < 0, `Tinted: the page takes a little of the colour, with and without a moving background (${none.red}, ${bars.red}, Frosted ${frosted.red})`);
  // What was the theme's grey: a row under the pointer, an entry of the Settings menu under it, a mix's play mark.
  await ground("none", "tint");
  const row = t.p.locator("main [role=list] [data-pick-index]").nth(6);
  await row.hover();
  await sleep(300);
  const paint = (l) => l.evaluate((e) => { const all = [e, ...e.querySelectorAll("*")].map((x) => getComputedStyle(x)).map((c) => `${c.backgroundColor} ${c.backgroundImage}`); return all.filter((c) => /oklch\([\d.]+ 0\.0[2-9]\d* 20[ )]/.test(c)).length; });
  const parts = { "a row": await paint(row) };
  await t.p.goto(`${srv.base}/#/settings`);
  await t.p.locator("aside [data-current]").waitFor();
  const entry = t.p.locator("aside nav a, aside nav button").nth(3);
  await entry.hover();
  await sleep(300);
  parts["the menu"] = await paint(entry);
  parts["a mix"] = await paint(t.p.locator("[data-mix-mark]").first());
  check(Object.values(parts).every(Boolean), `Tinted: rows, the Settings menu and the mixes have the colour ${JSON.stringify(parts)}`);
  check(!picture.own, "Tinted over your own picture: the page's ground stays");
  await t.ctx.close();
  // No line around the full-screen player; the fields keep theirs.
  for (const phone of [true, false]) {
    const q = await open(phone);
    await go(q.p);
    await q.p.getByRole("button", { name: "Open Player" }).first().click();
    const sheet = q.p.locator("[role=dialog][data-player]");
    await sheet.waitFor();
    check((await sheet.evaluate((e) => getComputedStyle(e).borderWidth)) === "0px", `${phone ? "phone" : "computer"}: no line around the full-screen player`);
    if (phone) check((await q.p.locator("#app-main input[type=search]:visible").first().evaluate((e) => getComputedStyle(e).borderTopWidth)) === "1px", "  a field keeps its own");
    await q.ctx.close();
  }
}
// A pane draws its glass on a layer: a filter of its own would hide the page from it.
async function layers() {
  const t = await open(false);
  for (const surface of ["frosted", "clear", "tint"]) {
    await t.p.evaluate((surface) => localStorage.setItem("ametone.surface", JSON.stringify({ surface, dark: 0 })), surface);
    await go(t.p, "library/all");
    await t.p.locator("main [role=list] [data-row-main]").first().click();
    await t.p.locator("[data-pane=player]").waitFor();
    await sleep(500);
    const panes = await t.p.evaluate(() => [...document.querySelectorAll("[data-pane]")].map((e) => ({
      name: e.dataset.pane, own: getComputedStyle(e).backdropFilter, strips: e.querySelectorAll(":scope > [data-rim]").length, layer: getComputedStyle(e, "::before").backdropFilter,
    })));
    check(panes.length > 1 && panes.every((q) => q.own === "none" && /^blur\([^)]+\) saturate/.test(q.layer)), `${surface}: every pane blurs the page on its layer alone`);
    check(panes.filter((q) => q.name !== "queue").every((q) => (q.strips > 0) === (surface !== "frosted")), `${surface}: ${surface === "frosted" ? "nothing bends" : "every pane bends along its edge"}`);
  }
  await t.ctx.close();
}
// Menus, sheets and windows have the panes' glass on a layer of their own, which stays while they scroll, and no line.
async function floats(phone) {
  const t = await open(phone), name = phone ? "phone" : "computer";
  for (const surface of phone ? ["clear"] : ["clear", "tint"]) {
    await t.p.evaluate((surface) => localStorage.setItem("ametone.surface", JSON.stringify({ surface, dark: 0 })), surface);
    await go(t.p);
    const read = () => t.p.evaluate(() => [...document.querySelectorAll('[role=menu], [role=dialog]')].filter((e) => e.checkVisibility()).map((e) => {
      const l = e.querySelector("[data-float-glass]"), a = e.getBoundingClientRect(), b = l?.getBoundingClientRect(), s = getComputedStyle(e);
      return { fits: !!b && [b.x - a.x, b.y - a.y, b.width - a.width, b.height - a.height].every((v) => Math.abs(v) < 1), lines: [parseFloat(s.borderTopWidth) > 0, s.boxShadow.includes("inset"), !!l && !["none", "normal"].includes(getComputedStyle(l, "::after").content)].filter(Boolean).length,
        blur: l && getComputedStyle(l, "::before").backdropFilter.match(/blur\(([^)]+)\)/)?.[1], own: s.backdropFilter, ground: s.backgroundColor, bends: !!l?.querySelector("[data-rim]") };
    }));
    const want = surface === "clear" ? "2px" : "5px", good = (all) => all.length > 0 && all.every((q) => q.fits && q.lines === 0 && q.blur === want && q.own === "none" && q.ground === "rgba(0, 0, 0, 0)" && q.bends);
    await t.p.locator("main [role=list] button[aria-haspopup]").nth(1).click();
    await sleep(700);
    let got = await read();
    check(good(got), `${name}, ${surface}: the track menu is the panes' glass without a line`, JSON.stringify(got));
    await t.p.getByText("Share", { exact: true }).last().click();
    await sleep(700);
    const size = t.p.viewportSize();
    await t.p.setViewportSize({ width: size.width, height: 300 });
    await sleep(300);
    const moved = await t.p.evaluate(() => { const e = [...document.querySelectorAll("[role=dialog]")].find((x) => x.checkVisibility()); const s = [e, ...e.querySelectorAll("*")].find((x) => x.scrollHeight > x.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(x).overflowY)); if (s) s.scrollTop = 80; return s?.scrollTop ?? 0; });
    await sleep(300);
    got = await read();
    check(moved > 0 && good(got), `${name}, ${surface}: a window's glass stays while it scrolls (${moved} px)`, JSON.stringify(got));
    await t.p.setViewportSize(size);
    await t.p.keyboard.press("Escape");
    await sleep(500);
    await t.p.goto(`${srv.base}/#/settings`);
    await t.p.getByRole("radiogroup", { name: "Surfaces" }).locator("label", { hasText: "Frosted" }).click();
    await sleep(400);
    check(await t.p.evaluate(() => !document.querySelector("[data-float], [data-float-glass], [data-bend]")), `${name}, ${surface}: Frosted takes it all away`);
  }
  await t.ctx.close();
}
await Promise.all([run(false), run(true)]);
await Promise.all([floats(false), floats(true)]);
await layers();
await tinted();
await others();
await browser.close();
finish(srv.stop);
