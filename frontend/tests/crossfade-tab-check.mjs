// PLY-41 in a browser: songs fade into each other in a tab that really is out of sight (another tab is in front), heard from
// a recording of what the browser plays. Needs PulseAudio or PipeWire (an own silent output) and a virtual screen.
// Usage: AMETONE_PYTHON=<python> [BROWSER=firefox] [CHANGES=6] [KEEP=<file for the recording>] [AMETONE_UI_DIR=<build>] xvfb-run -a node frontend/tests/crossfade-tab-check.mjs
// (about 12 s a change; CHANGES=40 goes past the 5 minutes after which Chromium slows a tab's timers down)
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { desktopEnv, loadPlaywright, reporter, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const ff = process.env.BROWSER === "firefox", CHANGES = Number(process.env.CHANGES ?? 6), LONG = 14, FADE = 2, RATE = 8000;
const { chromium, firefox } = await loadPlaywright(), { check, finish } = reporter();
const exe = process.env.BROWSER_PATH ?? (ff ? firefox : chromium).executablePath();
const name = `ametone_guard_${process.pid}`, sink = execFileSync("pactl", ["load-module", "module-null-sink", `sink_name=${name}`]).toString().trim();
const srv = await startBackend("fadetab"), home = fs.mkdtempSync(path.join(os.tmpdir(), "ametone-tab-")), wav = path.join(home, "heard.raw");
const real = process.env.XDG_RUNTIME_DIR, env = desktopEnv({ PULSE_SINK: name, PULSE_SERVER: `unix:${real}/pulse/native`, MOZ_ENABLE_WAYLAND: "0", GDK_BACKEND: "x11" });
let app, rec, ws;

/** One call at a time over the browser's own socket; no Playwright, which makes every tab believe it is in front. */
async function connect(url) {
  ws = new WebSocket(url);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error(`no connection to ${url}`)); });
  const waiting = new Map();
  let n = 0;
  ws.onmessage = (m) => { const d = JSON.parse(m.data), w = waiting.get(d.id); if (w) { waiting.delete(d.id); d.error ? w[1](new Error(JSON.stringify(d.error).slice(0, 200) + (d.message ?? ""))) : w[0](d.result); } };
  return (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })); });
}

/** {open, front, run}: a tab, another one before it, and code run in the first. */
async function start() {
  const port = 20000 + (process.pid % 20000);
  if (ff) {
    fs.writeFileSync(path.join(home, "user.js"), Object.entries({ "media.autoplay.default": 0, "media.autoplay.blocking_policy": 0, "browser.shell.checkDefaultBrowser": false, "datareporting.policy.dataSubmissionEnabled": false,
      "browser.aboutwelcome.enabled": false, "app.update.enabled": false, "remote.active-protocols": 1 }).map(([k, v]) => `user_pref("${k}", ${JSON.stringify(v)});`).join("\n"));
    app = spawn(exe, ["--no-remote", "--profile", home, `--remote-debugging-port=${port}`, "about:blank"], { env, stdio: "ignore" });
    let call;
    if (!(await until(async () => { try { call = await connect(`ws://127.0.0.1:${port}/session`); return true; } catch { return false; } }, 20000, 400))) throw new Error("Firefox did not start");
    await call("session.new", { capabilities: {} });
    const tab = (await call("browsingContext.getTree")).contexts[0].context;
    return {
      init: (code) => call("script.addPreloadScript", { functionDeclaration: `() => { ${code} }` }),
      open: (url) => call("browsingContext.navigate", { context: tab, url, wait: "complete" }),
      cover: () => call("browsingContext.create", { type: "tab", background: false }),
      run: async (code) => { const r = await call("script.evaluate", { expression: `JSON.stringify(${code})`, target: { context: tab }, awaitPromise: false, userActivation: true }); if (r.type === "exception") throw new Error(r.exceptionDetails.text); return r.result.value === undefined ? undefined : JSON.parse(r.result.value); },
    };
  }
  app = spawn(exe, [`--user-data-dir=${home}/profile`, `--remote-debugging-port=${port}`, "--no-first-run", "--no-default-browser-check", "--autoplay-policy=no-user-gesture-required", "--no-sandbox", "about:blank"], { env, stdio: "ignore" });
  let v;
  if (!(await until(async () => { try { v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); return true; } catch { return false; } }, 20000, 400))) throw new Error("Chromium did not start");
  const call = await connect(v.webSocketDebuggerUrl);
  const { targetInfos } = await call("Target.getTargets"), { sessionId } = await call("Target.attachToTarget", { targetId: targetInfos.find((t) => t.type === "page").targetId, flatten: true });
  await call("Page.enable", {}, sessionId);
  return {
    init: (source) => call("Page.addScriptToEvaluateOnNewDocument", { source }, sessionId),
    open: (url) => call("Page.navigate", { url }, sessionId),
    cover: () => call("Target.createTarget", { url: "about:blank" }),
    run: async (code) => { const r = await call("Runtime.evaluate", { expression: `JSON.stringify(${code})`, userGesture: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "page error"); return r.result.value === undefined ? undefined : JSON.parse(r.result.value); },
  };
}

/** Loudness of the two notes every 20 ms: each song is one note, so a fade is one going and the other coming. */
function listen(samples, notes) {
  const step = RATE / 50, out = [];
  for (let i = 0; i + step * 2 <= samples.length; i += step) {
    const level = notes.map((hz) => { let a = 0, b = 0; for (let k = 0; k < step * 2; k++) { const w = (2 * Math.PI * hz * (i + k)) / RATE; a += samples[i + k] * Math.cos(w); b += samples[i + k] * Math.sin(w); } return Math.hypot(a, b) / step; });
    out.push(level);
  }
  return out;
}

const NOTES = [400, 700];
try {
  NOTES.forEach((hz, i) => tone(path.join(srv.dir, `note${i}.mp3`), LONG, hz)); // a second apart, so that the list (newest first) takes the notes in turn
  for (let i = 0; i < CHANGES + 3; i++, await sleep(1050)) await srv.upload({ id: `tab${i}`, title: `Song ${i}`, audio: path.join(srv.dir, `note${i % 2}.mp3`) });
  const b = await start();
  await b.init(`try { localStorage.setItem("ametone.shared", "off"); localStorage.setItem("ametone.crossfade", "${FADE}"); localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")); } catch {}`);
  await b.open(`${srv.base}/#/library/all`);
  const ready = await until(() => b.run(`!!document.querySelector("[data-pick-index] [data-row-main]")`).catch(() => false), 20000, 300);
  check(ready, "the page opens");
  await b.run(`void ["pointerdown", "pointerup", "click"].forEach((t) => document.querySelector("[data-pick-index] [data-row-main]").dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true })))`);
  const on = () => b.run(`ametoneCrossfadeReport().elements.filter((e) => !e.paused && e.src)`);
  check(await until(async () => (await on())[0]?.time > 0.3, 10000), "a song plays");
  await b.cover();
  check(await until(() => b.run(`document.visibilityState === "hidden"`), 5000), "another tab is in front: the page is out of sight");
  rec = spawn("parec", ["-d", `${name}.monitor`, "--format=s16le", `--rate=${RATE}`, "--channels=1", "--latency-msec=50"], { env: { ...env, PULSE_SINK: "" }, stdio: ["ignore", fs.openSync(wav, "w"), "ignore"] });
  await sleep((CHANGES * (LONG - FADE) + 6) * 1000);
  check(await b.run(`document.visibilityState === "hidden"`), "and it stayed so");
  rec.kill();
  if (process.env.KEEP) fs.copyFileSync(wav, process.env.KEEP);
  const raw = fs.readFileSync(wav), heard = listen(new Int16Array(raw.buffer, raw.byteOffset, raw.length >> 1), NOTES);
  const loud = heard.map((l) => Math.max(...l)).sort((a, b) => a - b), full = loud[loud.length >> 1], at = heard.map((l) => l.map((v) => v / full));
  // A change: one note gives way to the other. Both are heard from its start to its end.
  const changes = [];
  let now = null, begun = 0;
  for (let i = 1; i < at.length; i++) {
    const [x, y] = at[i], who = x > 0.95 && y < 0.05 ? 0 : y > 0.95 && x < 0.05 ? 1 : null;
    if (who !== null) { if (now !== null && who !== now) changes.push({ s: (i - begun) / 50, low: Math.min(...at.slice(begun, i).map(([p, q]) => Math.hypot(p, q))) }); now = who; begun = i; }
  }
  const quiet = at.flatMap(([x, y], i) => (Math.hypot(x, y) < 0.5 ? [i / 50] : [])), silent = quiet.length / 50;
  console.log(`      ${changes.map((c) => `${c.s.toFixed(1)} s, ${Math.round(c.low * 100)}%`).join(" · ")}`);
  check(changes.length >= CHANGES - 1, `${changes.length} changes heard`);
  check(changes.length && changes.every((c) => c.s > FADE * 0.6 && c.s < FADE * 1.4), "each song fades into the next one over the chosen time");
  check(changes.length && changes.every((c) => c.low > 0.8), "at even loudness");
  check(silent < 0.1, `no gap (${silent.toFixed(2)} s quiet in all${quiet.length ? `, from ${quiet[0].toFixed(1)} to ${quiet.at(-1).toFixed(1)} of ${(at.length / 50).toFixed(1)} s` : ""})`);
} catch (e) {
  check(false, String(e).slice(0, 400));
}
await finish(async () => { rec?.kill(); ws?.close(); app?.kill(); await sleep(800); execFileSync("pactl", ["unload-module", sink]); await srv.stop(); fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); });
