// SET-54 to SET-56 (an admin sets another picture and password): Rename in Settings › Users, on a computer and a phone: nothing moves, Enter and the tick save, Esc and
// leaving the field do not, a taken name keeps it open.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/username-check.mjs [folder for screenshots]
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const out = process.argv[2];
const srv = await startBackend("names", { AMETONE_AUTH: "", AMETONE_SETUP_CODE: "TEST2345" });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const post = async (url, body, token) => (await fetch(srv.base + url, { method: "POST", headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) })).json();
const made = await post("/auth/setup", { name: "Tester", password: "a-long-password", code: "TEST2345", app: true });
for (const n of ["anna", "bert"]) await post("/auth/users", { name: n, password: "a-long-password", role: "listener" }, made.token);
const browser = await chromium.launch();
let name = "anna", password = "a-long-password";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
for (const width of [1280, 390]) {
  const ctx = await newContext(browser, { viewport: { width, height: 844 }, serviceWorkers: "block", hasTouch: width < 500 });
  await ctx.addCookies([{ name: "ametone_session", value: made.token, url: srv.base }]);
  const p = await ctx.newPage();
  await p.goto(`${srv.base}/#/settings`);
  const more = () => p.getByRole("button", { name: `${name}: actions` });
  const field = p.getByRole("textbox", { name: /^Username of / });
  const open = async () => { await more().click(); await p.getByRole("menuitem", { name: "Rename" }).click(); await field.waitFor(); await p.waitForTimeout(350); };
  await more().waitFor({ timeout: 9000 });
  await more().scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  // Where the row's parts are, and where the name's text begins, from the row's own corner.
  const places = () => p.evaluate((n) => {
    const row = document.querySelector(`[aria-label="${n}: actions"]`).parentElement, r = row.getBoundingClientRect(), input = row.querySelector("input:not([type=file])");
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
  else await p.locator("[data-username-field]").getByRole("button", { name: "Save Username" }).tap();
  name = next;
  check(await more().waitFor({ timeout: 4000 }).then(() => true, () => false) && await field.count() === 0, width > 500 ? "Enter saves" : "the tick saves");
  check(!!(await post("/auth/login", { name, password: password, app: true })).token, "  and the new name signs in");
  // New Password: the app's own window
  await more().click();
  await p.getByRole("menuitem", { name: "New Password" }).click();
  const box = p.getByRole("dialog", { name: "New Password" }), word = box.getByLabel("Password", { exact: true });
  await box.waitFor();
  await p.waitForTimeout(400);
  check(await word.evaluate((e) => document.activeElement === e) && await box.getByRole("button", { name: "Save" }).isDisabled(), "New Password opens the app's window, ready for typing");
  password = `changed-${width}`;
  await word.fill(password);
  if (out) await p.screenshot({ path: path.join(out, `password-${width}.png`) });
  await word.press("Enter");
  await box.waitFor({ state: "detached" });
  check(!!(await post("/auth/login", { name, password, app: true })).token, "  Enter saves it, and it signs in");
  // The picture
  const file = p.getByLabel(`Picture file for ${name}`), pic = () => p.evaluate((n) => document.querySelector(`[aria-label="${n}: actions"]`).parentElement.querySelector("img")?.src ?? "", name);
  const face = p.getByRole("button", { name: `Change the Picture of ${name}` }), items = async () => (await p.getByRole("menuitem").allTextContents()).map((x) => x.trim());
  await face.click();
  check((await items()).join() === "Upload", `the pencil on the picture opens its menu, without one only Upload (${await items()})`);
  if (out) await p.screenshot({ path: path.join(out, `person-menu-${width}.png`) });
  await p.keyboard.press("Escape");
  await file.setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PNG });
  check(await until(async () => /\/users\/.+\/picture\?v=/.test(await pic()), 5000), "  a chosen picture shows in the row at once");
  await face.click();
  check((await items()).join() === "Upload,Adjust,Remove", `  it can be adjusted (${await items()})`);
  await p.getByRole("menuitem", { name: "Remove" }).click();
  await p.getByRole("dialog").getByRole("button", { name: "Remove" }).click();
  check(await until(async () => (await pic()) === "", 5000), "  and removed");
  await ctx.close();
}
const put = (id, token) => fetch(`${srv.base}/auth/users/${id}/picture`, { method: "PUT", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ cover_base64: PNG.toString("base64") }) }).then((r) => r.status);
const bert = await post("/auth/login", { name: "bert", password: "a-long-password", app: true });
check((await put(made.user.id, bert.token)) === 403 && (await put("nobody", made.token)) === 404, "only an admin may, and only for an account that exists");
await browser.close();
finish(() => srv.stop());
