// SET-54: Change Username in Settings › Users, on a computer and a phone: nothing moves, Enter and the tick save, Esc and
// leaving the field do not, a taken name keeps it open.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/username-check.mjs [folder for screenshots]
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const out = process.argv[2];
const srv = await startBackend("names", { AMETONE_AUTH: "", AMETONE_SETUP_CODE: "TEST2345" });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const post = async (url, body, token) => (await fetch(srv.base + url, { method: "POST", headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) })).json();
const made = await post("/auth/setup", { name: "Tester", password: "a-long-password", code: "TEST2345", app: true });
for (const n of ["anna", "bert"]) await post("/auth/users", { name: n, password: "a-long-password", role: "listener" }, made.token);
const browser = await chromium.launch();
let name = "anna";
for (const width of [1280, 390]) {
  const ctx = await newContext(browser, { viewport: { width, height: 844 }, serviceWorkers: "block", hasTouch: width < 500 });
  await ctx.addCookies([{ name: "ametone_session", value: made.token, url: srv.base }]);
  const p = await ctx.newPage();
  await p.goto(`${srv.base}/#/settings`);
  const more = () => p.getByRole("button", { name: `${name}: actions` });
  const field = p.getByRole("textbox", { name: /^Username of / });
  const open = async () => { await more().click(); await p.getByRole("menuitem", { name: "Change Username" }).click(); await field.waitFor(); await p.waitForTimeout(350); };
  await more().waitFor({ timeout: 9000 });
  await more().scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  // Where the row's parts are, and where the name's text begins, from the row's own corner.
  const places = () => p.evaluate((n) => {
    const row = document.querySelector(`[aria-label="${n}: actions"]`).parentElement, r = row.getBoundingClientRect(), input = row.querySelector("input");
    const parts = [row.querySelector('[aria-label^="Role of"]'), row.querySelector(`[aria-label="${n}: actions"]`), row.nextElementSibling].flatMap((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y - r.y, b.width, b.height]; });
    let x;
    if (input) { const c = getComputedStyle(input); x = input.getBoundingClientRect().x + parseFloat(c.borderLeftWidth) + parseFloat(c.paddingLeft); }
    else { const g = document.createRange(); g.selectNodeContents(row.querySelector(".break-words")); x = g.getBoundingClientRect().x; }
    const box = input && (input.closest("[data-username-field]") ?? input).getBoundingClientRect(), pic = row.querySelector("span > :first-child").getBoundingClientRect();
    return { parts: [r.height, ...parts], x, gap: box ? box.x - pic.right : null };
  }, name);
  const before = await places();
  await open();
  const during = await places();
  check(await field.evaluate((e) => document.activeElement === e && e.selectionEnd === e.value.length), `${width} px: the field is ready for typing, the name selected`);
  check(before.parts.every((v, i) => Math.abs(v - during.parts[i]) < 0.1), "  nothing else in the row moves", JSON.stringify([before.parts, during.parts]));
  check(Math.abs(before.x - during.x) < 1, "  and the name's text stays where it was", `${before.x} ${during.x}`);
  check(during.gap >= 0, "  the field does not touch the picture", during.gap);
  await field.fill("someone-with-a-long-username");
  if (out) await p.screenshot({ path: path.join(out, `username-${width}.png`) });
  await field.press("Escape");
  check(await field.count() === 0 && await more().count() === 1, "Esc keeps the old name");
  await open();
  await field.fill("other");
  await p.getByText("Add User", { exact: true }).click();
  check(await field.count() === 0 && await more().count() === 1, "a press elsewhere too");
  await open();
  await field.fill("Bert");
  await field.press("Enter");
  check(await p.getByText("That username is taken.").first().waitFor({ timeout: 4000 }).then(() => true, () => false) && await field.count() === 1, "a taken name says so and the field stays");
  const next = `anna-${width}`;
  await field.fill(next);
  if (width > 500) await field.press("Enter");
  else await p.getByRole("button", { name: "Save Username" }).tap();
  name = next;
  check(await more().waitFor({ timeout: 4000 }).then(() => true, () => false) && await field.count() === 0, width > 500 ? "Enter saves" : "the tick saves");
  check(!!(await post("/auth/login", { name, password: "a-long-password", app: true })).token, "  and the new name signs in");
  await ctx.close();
}
await browser.close();
finish(() => srv.stop());
