// Import into the phone's own library: Save without a Music Folder asks for one (IMP-96), "the same file" is told by its bytes
// (IMP-97), Delete After Import never takes a Music Folder file (IMP-07), and http outside the home is warned about (SRV-48).
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/phone-import-check.mjs <dir>
import { loadPlaywright, reporter, serveDir, sleep } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright(), { check, finish } = reporter();
const site = await serveDir(process.argv[2]), browser = await chromium.launch({ args: ["--mute-audio"] });
const TREE = "content://docs/tree/primary%3AMusic", OWN = `${TREE}/document/primary%3AMusic%2F1.mp3`, SIZE = 2_500_000;
// What each address holds: B differs from A in one byte only.
const body = (uri) => { const b = Buffer.alloc(SIZE, 7); if (uri.includes("other")) b[1_700_000] = 8; return b; };

async function open({ picks, folder = true, choose = true, more = {} }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route("**/phone-file/**", (r) => {
    const all = body(decodeURIComponent(r.request().url())), m = /bytes=(\d+)-(\d+)/.exec(r.request().headers().range ?? "");
    return m ? r.fulfill({ status: 206, body: all.subarray(+m[1], +m[2] + 1) }) : r.fulfill({ status: 200, body: all });
  });
  await ctx.addInitScript(([TREE, OWN, SIZE, picks, choose, more]) => {
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    localStorage.setItem("ametone.shared", "off");
    localStorage.setItem("ametone.import.deleteAfter", "1");
    const F = (uri, title) => ({ rel: "1.mp3", name: "1.mp3", uri, title, artist: "Tester", album: "", size: SIZE, modified: 17e11, duration: 100 });
    globalThis.calls = [];
    globalThis.Capacitor = { convertFileSrc: (u) => `${location.origin}/phone-file/${encodeURIComponent(u)}`, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      pickers: async () => ({ folder: true, open: true }), audioAccess: async () => { await new Promise((r) => setTimeout(r, 80)); return { state: more.allowed ? "granted" : "denied" }; }, listAudio: async () => ({ files: [] }),
      pickFolder: async () => { calls.push("folder"); return globalThis.choosing ?? choose ? { uri: TREE, name: "Music", kept: true } : {}; },
      access: async () => ({ read: true, write: true }), forget: async () => {}, scan: async () => ({ files: [F(OWN, "Library Song")] }),
      pickAudio: async () => ({ files: picks.map((u, i) => ({ ...F(u, `Picked ${i + 1}`) })) }),
      copyInto: async (a) => { const n = calls.push(`copy ${a.from}`); return { ...F(`${TREE}/document/primary%3AMusic%2Fnew${n}.mp3`, a.tags?.title ?? "x"), rel: `new${n}.mp3`, name: `new${n}.mp3` }; },
      deleteFiles: async (a) => { calls.push({ delete: a.uris, keepIn: a.keepIn }); const kept = more.kept ?? []; return { uris: a.uris.filter((u) => !kept.includes(u)), kept, gone: [], failed: [], cancelled: false }; },
    } } };
  }, [TREE, OWN, SIZE, picks, choose, more]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  await p.goto(`${site}/#/settings`);
  await sleep(700);
  const around = p.getByRole("button", { name: "Look Around First" });
  if (await around.count()) { await around.click(); await sleep(400); }
  if (folder) {
    await p.evaluate(() => { location.hash = "#/settings"; });
    await p.getByRole("button", { name: "Choose Folder" }).first().click();
    await p.locator(".going").getByText("1 Track Found", { exact: true }).waitFor();
  }
  await p.evaluate(() => { location.hash = "#/import"; });
  await p.getByRole("button", { name: "Choose Files" }).click();
  await sleep(600);
  return { p, calls: () => p.evaluate(() => calls), said: async (t) => p.locator(".going").getByText(t).first().waitFor().then(() => true, () => false), close: () => ctx.close() };
}
const save = (p) => p.locator("[data-save]").first().click();
const again = (p) => p.getByRole("button", { name: "Save Again" });
const deleted = (all) => all.filter((c) => c.delete).flatMap((c) => c.delete);
const COPY = "content://downloads/copy", OTHER = "content://downloads/other";

// Allowed before: Android answers a moment after Import opens, and the ask for access is not shown meanwhile, however often it is opened.
{
  const a = await open({ picks: [], more: { allowed: true } });
  const seen = await a.p.evaluate(async () => {
    let seen = 0, field = 0, open = 0;
    for (let i = 0; i < 6; i++) for (const [hash, ms] of [["#/library", 120], ["#/import", 260]]) {
      location.hash = hash;
      for (const end = performance.now() + ms; performance.now() < end;) {
        await new Promise((r) => requestAnimationFrame(r));
        const text = [...document.querySelectorAll("button")].some((b) => /Allow Access/.test(b.textContent) && b.checkVisibility());
        if (text) seen++;
        if (hash === "#/import") { open++; if (document.querySelector("[aria-label='Search this phone']")?.checkVisibility()) field++; }
      }
    }
    return { seen, field, open };
  });
  check(!seen.seen && seen.field > 20, `Import opened quickly again and again never shows Allow Access where it is allowed (${JSON.stringify(seen)})`);
  await a.close();
}

// The library's own file, picked and saved again: a second copy, and the first is never handed over to be deleted.
let s = await open({ picks: [OWN] });
await save(s.p);
await again(s.p).click();
check(await s.said("Saved to your Music Folder"), "a file of the library saved again makes a copy");
await sleep(500);
check(!deleted(await s.calls()).length, "and nothing is deleted with Delete After Import on", JSON.stringify(await s.calls()));
await s.close();

// The same bytes from elsewhere: called the same file; its original goes, with the folder named that must stay whole.
s = await open({ picks: [COPY] });
await save(s.p);
check(await again(s.p).waitFor().then(() => true, () => false), "the same name, size and bytes: the same file");
await again(s.p).click();
await s.said("Saved to your Music Folder");
await sleep(500);
let d = (await s.calls()).find((c) => c.delete);
check(d?.delete.join() === COPY && d.keepIn === TREE, "an original outside goes, and Android is told which folder to keep", JSON.stringify(d));
await s.close();

// One byte differs: another song, no question.
s = await open({ picks: [OTHER] });
await save(s.p);
check(await s.said("Saved to your Music Folder") && !(await again(s.p).count()), "the same name and size with other bytes is another song: saved without a question");
await s.close();

// Several at once: only the true copy is marked; one that Android keeps is not counted as failed.
s = await open({ picks: [COPY, OTHER], more: { kept: [OTHER] } });
check((await s.p.getByText("Already in Library").count()) === 1, "in the list only the true copy is Already in Library", await s.p.getByText("Already in Library").count());
await s.p.getByRole("button", { name: /^Add/ }).last().click();
await s.said("Imported 1 file");
await sleep(700);
check(deleted(await s.calls()).join() === OTHER && !(await s.p.getByText(/not deleted|Deleted/).count()), "a file Android keeps because it lies in the folder is no failure", JSON.stringify(await s.calls()));
await s.close();

// No Music Folder.
s = await open({ picks: [COPY], folder: false, choose: false });
const title = s.p.getByRole("textbox", { name: "Title", exact: true });
await title.fill("My Own Title");
await save(s.p);
const ask = s.p.getByRole("alertdialog").or(s.p.getByRole("dialog")).filter({ hasText: "Choose a Music Folder" });
await ask.waitFor();
check(/Your song is saved there\./.test(await ask.innerText()), "without a Music Folder, Save asks for one");
await ask.getByRole("button", { name: "Not Now" }).click();
await sleep(400);
check((await title.inputValue()) === "My Own Title" && !(await s.calls()).length, "Not Now saves nothing and keeps what was typed");
await save(s.p);
await ask.getByRole("button", { name: "Choose Folder" }).click();
await sleep(500);
check((await title.inputValue()) === "My Own Title" && (await s.calls()).join() === "folder", "Android's picker left without a choice: the same");
await s.p.evaluate(() => { globalThis.choosing = true; });
await save(s.p);
await ask.getByRole("button", { name: "Choose Folder" }).click();
check(await again(s.p).waitFor().then(() => true, () => false), "a folder chosen that holds this very file: said before a second copy");
await again(s.p).click();
check(await s.said("Saved to your Music Folder"), "and the song is saved by itself");
await s.close();
s = await open({ picks: [COPY, OTHER], folder: false });
await s.p.getByRole("button", { name: /^Add/ }).last().click();
check(await s.p.getByText("Your songs are saved there.").waitFor().then(() => true, () => false), "several files ask once too");
await s.p.getByRole("button", { name: "Choose Folder" }).last().click();
await sleep(1200);
check((await s.calls()).filter((c) => String(c).startsWith("copy")).length === 2, "and both go in", JSON.stringify(await s.calls()));

// The address of a server.
await s.p.evaluate(() => { location.hash = "#/settings"; });
await s.p.getByRole("button", { name: "Connect", exact: true }).first().click();
const field = s.p.getByRole("textbox", { name: "Server Address" }), warn = s.p.getByText("Use https to protect your password");
const typed = async (t) => { await field.fill(t); await sleep(750); return [await warn.count(), (await s.p.getByText(/^Uses /).allInnerTexts()).join()]; };
for (const [t, warned, uses] of [["203.0.113.7:8000", 0, "Uses https://203.0.113.7:8000"], ["http://203.0.113.7:8000", 1, ""], ["http://music.example.com", 1, ""], ["https://music.example.com", 0, ""],
  ["192.168.1.5:8000", 0, "Uses http://192.168.1.5:8000"], ["http://192.168.1.5:8000", 0, ""], ["http://100.100.4.5", 0, ""], ["172.32.0.1", 0, "Uses https://172.32.0.1"], ["http://192.1", 0, ""], ["http://nas.local:8000", 0, ""],
  ["[fd12::1]:8000", 0, "Uses http://[fd12::1]:8000"], ["[2001:db8::1]", 0, "Uses https://[2001:db8::1]"], ["nas", 0, "Uses http://nas"]]) {
  const got = await typed(t);
  check(got[0] === warned && got[1] === uses, `${t}: ${warned ? "warned" : uses || "nothing said"}`, got.join(" | "));
}
await s.close();
await browser.close();
finish();
