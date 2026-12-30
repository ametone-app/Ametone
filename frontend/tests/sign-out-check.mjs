// SEC-06: signing out while the server does not answer. A page with a sign-in of its own (the app, the web client) is signed
// out at once and the server ends the session when it answers, never another server at that address; a browser, whose
// cookie only the server can end, says that it is still signed in.
// Usage: VITE_CLIENT=1 npx vite build --outDir <dir> --emptyOutDir; AMETONE_PYTHON=<python> node frontend/tests/sign-out-check.mjs <dir> [screenshot folder]
import path from "node:path";
import { faultyProxy, loadPlaywright, newContext, reporter, serveDir, sleep, startBackend, until } from "./guard-lib.mjs";

const [dir, shots] = process.argv.slice(2);
if (!dir) { console.error("usage: node sign-out-check.mjs <client build>"); process.exit(2); }
const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const SITE = await serveDir(dir), srv = await startBackend("signout", { AMETONE_AUTH: "", AMETONE_SETUP_CODE: "TEST2345" });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const post = async (url, body, headers = {}) => (await fetch(srv.base + url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) })).json();
await post("/auth/setup", { name: "Tester", password: "a-long-password", code: "TEST2345" });
const id = (await (await fetch(`${srv.base}/config`)).json()).server_id;
const alive = async (t) => (await fetch(`${srv.base}/library`, { headers: { authorization: `Bearer ${t}` } })).status === 200;
const browser = await chromium.launch();
const text = (p) => p.evaluate(() => document.body.innerText);

/** The web client, signed in as an app through a way that can fail. */
async function client(left) {
  const net = await faultyProxy(srv.base), s = await post("/auth/login", { name: "Tester", password: "a-long-password", app: true });
  const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
  await ctx.addInitScript(({ link, left }) => {
    if (sessionStorage.getItem("made")) return;
    sessionStorage.setItem("made", "1");
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    if (left) localStorage.setItem("ametone.left", JSON.stringify(left));
    else localStorage.setItem("ametone.server", JSON.stringify(link));
  }, { link: { base: net.base, token: s.token, mediaKey: s.media_key, addresses: [net.base], serverId: id }, left: left && [{ token: s.token, addresses: [net.base], serverId: left, at: Date.now() }] });
  const p = await ctx.newPage(), asked = [];
  p.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  p.on("request", (r) => { if (r.url().includes("/auth/logout")) asked.push(r.url()); });
  await p.goto(`${SITE}/#/settings`);
  return { p, ctx, token: s.token, asked, away: () => { net.fault = () => "cut"; net.cut(); }, back: () => { net.fault = () => 0; } };
}
const kept = (p) => p.evaluate(() => [JSON.parse(localStorage.getItem("ametone.server") ?? "{}").token, localStorage.getItem("ametone.left")]);
const out = (p) => p.getByRole("button", { name: "Sign Out", exact: true }).first();

let c = await client();
await out(c.p).click();
check(await until(async () => !(await alive(c.token)), 6000), "the server answers: Sign Out ends the session");
check((await kept(c.p)).every((x) => !x) && !(await text(c.p)).includes("The server is told"), "  nothing is kept and nothing more is said");
await c.ctx.close();

c = await client();
await out(c.p).waitFor();
c.away();
await out(c.p).click();
check(await until(async () => /Signed out here\s+The server is told as soon as it answers\./.test(await text(c.p)), 15000), "the server is away: signed out here, and it says what follows");
check(await until(async () => (await c.p.getByLabel("Password").count()) > 0 && !(await out(c.p).count()), 3000), "  the sign-in page is there");
check(!(await kept(c.p))[0] && (await alive(c.token)), "  the page forgot the sign-in, the session is still there");
if (shots) await c.p.screenshot({ path: path.join(shots, "signed-out-away.png") });
c.back();
check(await until(async () => !(await alive(c.token)) && !(await kept(c.p))[1], 20000), "  the server answers again: the session ends by itself");
await c.ctx.close();

c = await client();
await out(c.p).waitFor();
c.away();
await out(c.p).click();
await until(async () => !!(await kept(c.p))[1], 8000);
await c.p.reload();
c.back();
check(await until(async () => !(await alive(c.token)), 20000), "also when the page was started again in between");
await c.ctx.close();

c = await client("another-server");
await sleep(5000);
check(!c.asked.length && (await alive(c.token)), "another server at that address is not told, nor given the sign-in");
await c.ctx.close();

const ctx = await newContext(browser, { viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), p = await ctx.newPage();
await p.goto(`${srv.base}/`);
await p.evaluate(() => fetch("/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Tester", password: "a-long-password" }) }));
await p.goto(`${srv.base}/#/settings`);
await p.reload();
await out(p).waitFor();
await p.route("**/auth/logout", (r) => r.abort());
await out(p).click();
check(await until(async () => /Could not sign out\s+This browser is still signed in\./.test(await text(p)), 10000), "a browser, no answer: it says that it is still signed in");
check(await out(p).isVisible(), "  and it is", (await text(p)).slice(-500));
if (shots) await p.screenshot({ path: path.join(shots, "browser-still-in.png") });
await p.unroute("**/auth/logout");
await out(p).click();
check(await until(async () => !(await out(p).isVisible()), 6000), "  the next press works", (await text(p)).slice(-300));
await browser.close();
finish(() => srv.stop());
