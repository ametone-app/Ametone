// SEC-38: in the Android app the sign-in, extra headers and sign-ins to be ended are in the encrypted store, not in the page's
// storage: moved there once, found again, forgotten, and kept the old way when the Keystore refuses.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/phone-kept-check.mjs <dir>
import { loadPlaywright, reporter, serveDir, sleep } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const site = await serveDir(process.argv[2]);
const browser = await chromium.launch();
const link = JSON.stringify({ base: "http://127.0.0.1:9", token: "secret-token", mediaKey: "secret-key", addresses: ["http://127.0.0.1:9"], serverId: "x" });
const headers = JSON.stringify({ "http://127.0.0.1:9": { "X-Key": "secret-header" } });
for (const refuse of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((refuse) => {
    // The store of the app, here in sessionStorage so that it lasts over a reload.
    globalThis.ametoneKeptPass = "pass";
    globalThis.AmetoneKept = {
      get: (p, n) => { if (p !== "pass") throw new Error("no pass"); return sessionStorage.getItem(`kept.${n}`); },
      set: (p, n, t) => { if (p !== "pass" || refuse) return false; if (t) sessionStorage.setItem(`kept.${n}`, t); else sessionStorage.removeItem(`kept.${n}`); return true; },
    };
    globalThis.Capacitor = { convertFileSrc: (u) => u, isNativePlatform: () => true, Plugins: { AmetoneHeaders: { set: async (o) => { (globalThis.given ??= []).push(o); } }, AmetoneLibrary: { access: async () => ({}), pickers: async () => ({ folder: true, open: true, save: true, get: true }), scan: async () => ({ files: [] }) } } };
  }, refuse);
  const p = await ctx.newPage();
  await p.goto(`${site}/#/library`);
  await p.evaluate(([l, h]) => { sessionStorage.clear(); localStorage.setItem("ametone.server", l); localStorage.setItem("ametone.extraHeaders", h); }, [link, headers]);
  const state = () => p.evaluate(() => [JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), JSON.stringify(globalThis.given ?? [])]);
  for (const round of ["first", "next"]) {
    await p.reload();
    await sleep(1200);
    const [page, store, given] = await state();
    const [has, not] = refuse ? [page, store] : [store, page];
    check(["secret-token", "secret-key", "secret-header"].every((w) => has.includes(w) && !not.includes(w)), `${refuse ? "the Keystore refuses: the page keeps them" : "they are in the encrypted store and nowhere else"} (${round} start)`);
    check(given.includes("secret-header"), "  and the app's requests have the headers");
  }
  await ctx.close();
}
await browser.close();
finish();
