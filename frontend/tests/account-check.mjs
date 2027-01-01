// SET-38, SET-41, SET-59, SET-60: Settings › Account: who you are, your own username and password, the devices (this one first,
// four until Show All), Remove Account and Sign Out at the end; the only admin cannot go.
// Usage: AMETONE_PYTHON=<python> node frontend/tests/account-check.mjs [folder for screenshots]
import path from "node:path";
import { loadPlaywright, newContext, reporter, startBackend, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const out = process.argv[2];
const srv = await startBackend("account", { AMETONE_AUTH: "", AMETONE_SETUP_CODE: "TEST2345" });
process.on("uncaughtException", async (e) => { console.error(e); await srv.stop(); process.exit(1); });
const send = (url, body, token) => fetch(srv.base + url, { method: "POST", headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) });
const login = async (name, password, device) => (await (await send("/auth/login", { name, password, app: true, label: `Device ${device}`, device: `dev-${device}` })).json()).token;
const pw = "a-long-password";
const boss = (await (await send("/auth/setup", { name: "boss", password: pw, code: "TEST2345", app: true })).json()).token;
const browser = await chromium.launch();
const said = (p, text) => p.getByText(text).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
for (const width of [1280, 390]) {
  const was = `anna${width}`, now = `eva${width}`;
  await send("/auth/users", { name: was, password: pw, role: "listener" }, boss);
  for (const d of [1, 2, 3, 4, 5]) await login(was, pw, `${width}-${d}`);
  const ctx = await newContext(browser, { viewport: { width, height: 844 }, serviceWorkers: "block", hasTouch: width < 500 });
  const p = await ctx.newPage();
  await p.goto(srv.base);
  await p.getByLabel("Username").fill(was);
  await p.getByLabel("Password", { exact: true }).fill(pw);
  await p.getByLabel("Password", { exact: true }).press("Enter");
  await p.locator("[data-topbar]").waitFor({ timeout: 9000 });
  await p.goto(`${srv.base}/#/settings`);
  const card = p.locator("#settings-account"), rows = card.getByRole("button", { name: /^Sign out / });
  await card.getByText("Signed-In Devices").waitFor({ timeout: 9000 });
  const text = await card.innerText();
  check(text.includes(new URL(srv.base).host) && !/Signed in on this device/.test(text), `${width} px: the first line names the server`);
  check((await rows.count()) === 3 && /This device/.test(await card.locator("[class*=min-h-11]").first().innerText()), "this device first, then three more", await rows.count());
  await card.getByRole("button", { name: "Show All 6" }).click();
  check((await rows.count()) === 5, "Show All shows the rest", await rows.count());
  const query = p.getByRole("dialog");
  await rows.last().click();
  await query.waitFor();
  await p.waitForTimeout(400);
  const w = await query.evaluate((d) => { const r = d.getBoundingClientRect(), b = [...d.querySelectorAll("button")].map((x) => x.getBoundingClientRect()); return { left: r.left, width: r.width, same: b.length === 2 && Math.abs(b[0].width - b[1].width) < 1, whole: Math.abs(b[0].left - r.left - (r.right - b[1].right)) < 1, focus: document.activeElement.textContent, title: d.querySelector("h2").textContent }; });
  check(/^Sign out "Device .+"\?$/.test(w.title) && w.same && w.whole && w.width <= 384 && w.left >= 15.5 && w.focus === "Cancel", "the question names the device, its two buttons are equally wide, Cancel has the focus", JSON.stringify(w));
  await p.keyboard.press("Enter");
  check(await until(async () => (await query.count()) === 0) && (await rows.count()) === 5, "Enter signs nobody out");
  await p.route("**/auth/sessions/*", (r) => r.fulfill({ status: 500, body: "{}" }));
  await rows.last().click();
  await query.getByRole("button", { name: "Sign Out" }).click();
  check(await said(p, "Could not sign the device out") && (await rows.count()) === 5, "a sign-out that fails says so");
  await p.unroute("**/auth/sessions/*");
  if (out) { await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await card.screenshot({ path: path.join(out, `account-${width}.png`) }); }

  const field = card.getByRole("textbox", { name: "Username" }), tick = card.getByRole("button", { name: "Save Username" });
  check(await tick.isDisabled(), "nothing to save while the username is unchanged");
  await field.fill("somebody");
  await field.press("Escape");
  check((await field.inputValue()) === was, "Esc puts the username back");
  await field.fill("Boss");
  await field.press("Enter");
  check(await said(p, "That username is taken."), "a taken username says so");
  await field.fill(now);
  await tick.click();
  check(await until(async () => (await card.getByText(now, { exact: true }).count()) > 0, 5000) && !!(await login(now, pw, "x")), "the tick saves it, the first line follows and it signs in");

  await card.getByRole("button", { name: "Change", exact: true }).click();
  const box = p.getByRole("dialog", { name: "New Password" });
  await box.getByLabel("New Password", { exact: true }).fill("another-password");
  check(await box.getByRole("button", { name: "Save" }).isDisabled(), "a new password asks for the current one");
  await box.getByLabel("Current Password").fill("not-my-password");
  await box.getByRole("button", { name: "Save" }).click();
  check(await said(p, "The current password is wrong.") && await box.isVisible(), "a wrong one says so and the window stays");
  await p.waitForTimeout(400);
  await box.getByLabel("Current Password").fill(pw);
  if (out) await p.screenshot({ path: path.join(out, `own-password-${width}.png`) });
  await box.getByRole("button", { name: "Save" }).click();
  check(await box.waitFor({ state: "detached", timeout: 6000 }).then(() => true, () => false) && await until(async () => (await rows.count()) === 0, 5000), "the right one saves it, the other devices are signed out", await rows.count());

  const end = p.locator("[data-account-end]"), users = p.locator("#settings-account").getByText("Add User");
  check((await users.count()) === 0 && (await end.getByRole("button").allInnerTexts()).join() === "Remove Account,Sign Out", "Remove Account and Sign Out at the end");
  await end.getByRole("button", { name: "Remove Account" }).click();
  const ask = p.getByRole("dialog", { name: "Remove Account?" }), key = ask.getByLabel("Enter Password to Remove");
  await ask.getByText("Your playlists and stats go. All songs stay.").waitFor();
  check(await ask.getByRole("button", { name: "Remove" }).isDisabled(), "Remove waits for the password");
  if (out) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, `remove-${width}.png`) }); }
  await key.fill("not-my-password");
  await key.press("Enter");
  check(await said(p, "The password is wrong.") && await ask.isVisible(), "a wrong password removes nothing");
  await key.fill("another-password");
  await ask.getByRole("button", { name: "Remove" }).click();
  check(await p.getByRole("button", { name: "Sign In" }).waitFor({ timeout: 8000 }).then(() => true, () => false), "the right one leads to the sign-in page");
  if (out) await p.screenshot({ path: path.join(out, `removed-${width}.png`) });
  const people = (await (await fetch(`${srv.base}/auth/users`, { headers: { authorization: `Bearer ${boss}` } })).json()).users.map((u) => u.name);
  check(people.join() === "boss", "the account is gone", people);

  await ctx.addCookies([{ name: "ametone_session", value: boss, url: srv.base }]);
  await p.reload();
  await p.goto(`${srv.base}/#/settings`);
  await end.getByRole("button", { name: "Remove Account" }).click();
  check(await said(p, "You are the only admin. Make somebody else an admin first.") && (await key.count()) === 0, "the only admin is told what to do first");
  if (out) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, `only-admin-${width}.png`), fullPage: true }); }
  await ctx.close();
}
await browser.close();
finish(srv.stop);
