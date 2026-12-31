// IMP-65, IMP-07, IMP-80, PHN-60: Import with nothing open. Search and Files share the page down to the island's place, in a
// browser, on a phone and in the Android app; Files folds to its title row; Choose Folder in the app; the greyed switch.
//   node frontend/tests/import-room-check.mjs <url of a running --demo server> <app build> [folder for screenshots]
import { loadPlaywright, newContext, reporter, serveDir, sleep } from "./guard-lib.mjs";
const [base, build, out] = process.argv.slice(2), { check, finish } = reporter(), { chromium } = await loadPlaywright();
const site = await serveDir(build), browser = await chromium.launch({ args: ["--mute-audio", "--disable-web-security"] });
const NAMES = ["Long Exposure", "Small Hours", "River Stones", "Half Light"];
const FILES = (n, path) => Array.from({ length: n }, (_, i) => ({ uri: `content://tree/${path}${i}`, rel: `CD${1 + (i % 2)}/${i}.mp3`, name: `${i}.mp3`, title: `${NAMES[i % 4]} ${i}`, artist: "Iris Malo", album: null, size: 3e6 + i, modified: 17e11, duration: 180, where: "Music/" }));

async function open(kind, view) {
  const app = kind === "app", phone = view.width < 900 || view.height < 500;
  const c = await newContext(browser, { viewport: view, serviceWorkers: "block", ...(phone ? { hasTouch: true, isMobile: true } : {}) });
  await c.addInitScript(([app, base, files]) => {
    localStorage["ametone.stories.seen"] = new Date().toLocaleDateString("en-CA"); localStorage["ametone.shared"] = "off";
    globalThis.calls = [];
    if (!app) return;
    localStorage["ametone.server"] = JSON.stringify({ base, token: "", mediaKey: "", addresses: [base] });
    globalThis.found = 0;
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      pickers: async () => ({ folder: true, open: true }), audioAccess: async () => ({ state: "granted" }), access: async () => ({ read: true, write: true }),
      listAudio: async () => ({ files: files.slice(0, found) }), pickAudio: async () => { calls.push("files"); return { files: [] }; },
      pickFolder: async () => { calls.push("folder"); return { uri: "content://tree/A", name: "Concerts", kept: true }; },
      scan: async ({ uri }) => { calls.push(`scan ${uri}`); return { files: globalThis.none ? [] : files.slice(0, 4) }; }, forget: async ({ uri }) => { calls.push(`forget ${uri}`); },
    } } };
  }, [app, base, FILES(40, "f")]);
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  let found = 0;
  await p.route("**/config", async (r) => { const a = await r.fetch(), j = await a.json(); j.sources = [{ id: "one", name: "First", hint: "Paste a link", search: true, home: "", music_only: false }]; await r.fulfill({ response: a, json: j }); });
  await p.route("**/source-search**", (r) => r.fulfill({ json: { results: Array.from({ length: found }, (_, i) => ({ video_id: `v${i}`, url: `https://one.example/${i}`, title: `${NAMES[i % 4]} ${i}`, author: "Iris Malo", duration: 180, thumbnail: "" })) } }));
  await p.goto(`${app ? site : base}/#/library/all`);
  await p.locator("[data-pick-index] [data-row-main]").first().waitFor();
  const at = () => p.evaluate(() => {
    const q = (s) => document.querySelector(`.import-page ${s}`), b = (e) => { const r = e?.getBoundingClientRect(); return r && [r.top, r.bottom].map((v) => Math.round(v * 10) / 10); };
    const isl = document.querySelector(".island"), drop = q("[aria-label='Choose files'], [aria-label^='Drop audio']");
    return { search: b(q("[data-import=search] > *")), files: b(q("[data-import=files] > *")), drop: b(drop), shown: !!drop?.checkVisibility({ visibilityProperty: true }), fold: q("")?.hasAttribute("data-fold") ?? document.querySelector(".import-page").hasAttribute("data-fold"),
      island: b(isl), scroll: document.documentElement.scrollHeight - innerHeight, h: innerHeight, list: q("[data-results]") && [q("[data-results]").clientHeight, q("[data-results]").scrollHeight], folder: b([...document.querySelectorAll(".import-page button")].find((x) => /Choose Folder/.test(x.textContent))), del: b(q("[data-delete-after]")) };
  });
  const field = p.getByRole("textbox", { name: app ? "Search this phone" : "Link or search terms" });
  const search = async (n) => { found = n; await p.evaluate((n) => { globalThis.found = n; }, n); await field.fill("night"); await field.press("Enter"); await sleep(900); };
  // Heights while it moves: one way only, no jump.
  const watch = () => p.evaluate(() => { const e = document.querySelector("[data-import=search]"), h = globalThis.heights = [e.offsetHeight]; const end = performance.now() + 1500; const f = () => { h.push(e.offsetHeight); if (performance.now() < end) requestAnimationFrame(f); }; f(); });
  const steps = () => p.evaluate(() => { const h = globalThis.heights.filter((v, i, a) => !i || v !== a[i - 1]); return { steps: h.length, turns: h.filter((v, i) => i > 1 && Math.sign(v - h[i - 1]) !== Math.sign(h[i - 1] - h[i - 2])).length }; });
  return { c, p, at, field, search, watch, steps, phone, go: async (h) => { await p.evaluate((h) => { location.hash = `#/${h}`; }, h); await sleep(700); }, shot: (n) => out && p.screenshot({ path: `${out}/room-${kind}-${view.width}-${n}.png` }) };
}

for (const [kind, view] of [["web", { width: 1280, height: 800 }], ["web", { width: 390, height: 844 }], ["app", { width: 390, height: 844 }], ["app", { width: 360, height: 640 }]]) {
  const s = await open(kind, view), tag = `${kind} ${view.width}`, gap = s.phone ? 8 : 16, isl = s.phone ? 56 : 68, end = view.height - 2 * gap - isl;
  await s.go("import");
  const a = await s.at();
  check(Math.abs(a.files[1] - end) <= 1 && !a.fold && a.shown && a.scroll <= 0, `${tag}: Files ends one gap above the island's place, without an island (${JSON.stringify(a)})`);
  check(a.folder[0] > a.files[0] && a.folder[1] < a.drop[0], `${tag}: Choose Folder is in the title's row`);
  await s.shot("empty");
  await s.go("library/all");
  await s.p.locator("[data-pick-index] [data-row-main]:visible").first()[s.phone ? "tap" : "click"]();
  await sleep(700);
  await s.go("import");
  const b = await s.at();
  check(JSON.stringify([a.search, a.files]) === JSON.stringify([b.search, b.files]) && Math.abs(b.island[0] - b.files[1] - gap) <= 1, `${tag}: music starting moves nothing (${b.files}, island ${b.island})`);
  await s.shot("playing");
  const tall = view.height > 700;
  await s.watch(); await s.search(2);
  const two = await s.at(), m = await s.steps();
  check(two.files[1] === a.files[1] && two.search[1] > a.search[1] + 60 && two.list[0] === two.list[1] && two.fold === !tall, `${tag}: two results share the page (${JSON.stringify(two)})`);
  check(m.steps > 6 && !m.turns, `${tag}: in one movement (${JSON.stringify(m)})`);
  await s.shot("few");
  await s.watch(); await s.search(30);
  const many = await s.at(), m2 = await s.steps();
  check(many.fold && !many.shown && many.files[1] === a.files[1] && many.list[1] > many.list[0] + 200 && many.files[1] - many.files[0] < 80 && many.scroll <= 0 && Math.abs(many.files[0] - many.search[1] - 16) <= 1, `${tag}: with many Files is its title row, and the results scroll (${JSON.stringify(many)})`);
  check(!tall || (m2.steps > 6 && !m2.turns), `${tag}: that too in one movement (${JSON.stringify(m2)})`);
  await s.shot("many");
  const press = s.p.locator("[data-fold-press]"), box = await press.boundingBox();
  if (kind === "app") { await s.p.touchscreen.tap(box.x + 40, box.y + box.height / 2); await sleep(200); check((await s.p.evaluate(() => calls)).includes("files"), `${tag}: a tap on the folded row opens the file picker`); }
  else { const chooser = s.p.waitForEvent("filechooser", { timeout: 3000 }).catch(() => null); await sleep(150); await s.p.mouse.click(box.x + 40, box.y + box.height / 2); check(!!(await chooser), `${tag}: a press on the folded row opens the file picker`); }
  await s.watch(); await s.p.getByRole("button", { name: "Clear Search" }).filter({ visible: true }).click();
  await sleep(700);
  const back = await s.at(), m3 = await s.steps();
  check(JSON.stringify([back.search, back.files, back.shown]) === JSON.stringify([a.search, a.files, true]) && m3.steps > 6 && !m3.turns, `${tag}: Clear brings Files back (${JSON.stringify({ ...back, m3 })})`);
  await s.search(0);
  const none = await s.at();
  check(!none.fold === tall || none.shown, `${tag}: no results says so, Files stays (${JSON.stringify(none)})`);
  await s.shot("none");
  await s.p.getByRole("button", { name: "Clear Search" }).filter({ visible: true }).click();
  await sleep(600);
  const sw = s.p.getByRole("switch", { name: "Delete After Import" }), off = await sw.isDisabled();
  check(off === (kind === "web"), `${tag}: Delete After Import is ${kind === "web" ? "greyed" : "there to use"}`);
  await s.p.locator("[data-delete-after] [data-info]").click();
  await sleep(500);
  const says = await s.p.locator("[data-info-text]").innerText();
  check(/Deletes the original/.test(says) && /browser/.test(says) === (kind === "web"), `${tag}: its hint says why (${says})`);
  await s.shot("hint");
  await s.p.keyboard.press("Escape");
  if (kind === "app") {
    await s.p.getByRole("button", { name: "Choose Folder" }).click();
    await s.p.getByText("Import 4 Files").waitFor();
    const calls = await s.p.evaluate(() => globalThis.calls), text = await s.p.getByRole("dialog").innerText();
    check(calls.slice(-3).join() === "folder,scan content://tree/A,forget content://tree/A" && /Concerts\/CD1/.test(text) && /Review Later/.test(text), `${tag}: a folder comes with its subfolders, asks like several files, and its permission is given back (${calls})`);
    await s.shot("folder");
    await s.p.getByRole("button", { name: "Cancel" }).click();
    await s.p.evaluate(() => { globalThis.none = true; });
    await s.p.getByRole("button", { name: "Choose Folder" }).click();
    check(await s.p.locator(".going").getByText("No music in this folder").waitFor().then(() => true, () => false), `${tag}: an empty folder says so`);
  }
  // On its side: Files is its title row, everything can be reached.
  if (s.phone) {
    await s.p.setViewportSize({ width: view.height, height: view.width });
    await sleep(600);
    const side = await s.at();
    check(side.fold && side.files[1] - side.files[0] > 40 && side.files[0] >= side.search[1], `${tag}: on its side Files folds (${JSON.stringify(side)})`);
    await s.shot("side");
    await s.search(30);
    const more = await s.at();
    check(more.list[0] > 100 && more.files[0] >= more.search[1], `${tag}: on its side the results keep their room (${JSON.stringify(more)})`);
  }
  await s.c.close();
}
await browser.close();
finish(() => undefined);
