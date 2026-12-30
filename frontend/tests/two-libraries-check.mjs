// PHN-52, PHN-53, PHN-09: the phone's library beside a server's. The phone's file plays for a server's song only when it is
// surely the same; notes belong to one server and end with the song; what the server has counts there, the rest here;
// an upload takes no playlists or Favorites along. A stand-in replaces the Android plugin.
// Usage: VITE_APP=1 npx vite build --outDir <dir> --emptyOutDir; node frontend/tests/two-libraries-check.mjs <dir>
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadPlaywright, reporter, serveDir, sleep, startBackend, tone, until } from "./guard-lib.mjs";

const { chromium } = await loadPlaywright();
const { check, finish } = reporter();
const site = await serveDir(process.argv[2]);
const [A, B] = await Promise.all([startBackend("two-a"), startBackend("two-b")]);
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const at = (n) => path.join(A.dir, n);
try {
  // Same: one encode with other details on the phone. Other: another recording of the same title and length. Only: phone only.
  tone(at("same.mp3"), 100, 440);
  tone(at("other-server.mp3"), 100, 500);
  tone(at("other.mp3"), 100, 700);
  tone(at("only.mp3"), 100, 900);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", at("same.mp3"), "-c", "copy", "-metadata", `title=Same`, "-metadata", `comment=${"x".repeat(3000)}`, at("same-phone.mp3")]);
  const disk = { "same.mp3": at("same-phone.mp3"), "other.mp3": at("other.mp3"), "only.mp3": at("only.mp3") };
  for (const s of [A, B]) await s.upload({ id: "srcsame", title: "Same", audio: at("same.mp3") });
  await A.upload({ id: "srcother", title: "Other", audio: at("other-server.mp3") });
  const rows = Object.fromEntries((await A.items()).map((t) => [t.title, t]));

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route("**/_phone/*", (r) => {
    const all = fs.readFileSync(disk[decodeURIComponent(r.request().url().split("/_phone/")[1]).split("/").pop()]);
    const m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range ?? "");
    if (!m) return r.fulfill({ body: all, contentType: "audio/mpeg" });
    const from = Number(m[1]), to = m[2] ? Number(m[2]) : all.length - 1;
    return r.fulfill({ status: 206, body: all.subarray(from, to + 1), headers: { "content-type": "audio/mpeg", "content-range": `bytes ${from}-${to}/${all.length}`, "accept-ranges": "bytes" } });
  });
  const scan = Object.entries(disk).map(([name, f], i) => ({ uri: `content://f/${name}`, rel: name, name, title: { "same.mp3": "Same", "other.mp3": "Other", "only.mp3": "Only" }[name], artist: "Tester", album: "", size: fs.statSync(f).size, modified: 1_700_000_000_000 + i, duration: 100 }));
  await ctx.addInitScript(([files, here]) => {
    if (!location.href.startsWith("http")) return;
    localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA"));
    localStorage.setItem("ametone.shared", "off");
    globalThis.srcs = [];
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    Object.defineProperty(HTMLMediaElement.prototype, "src", { ...d, set(v) { if (this.tagName === "AUDIO") globalThis.srcs.push(String(v)); d.set.call(this, v); } });
    globalThis.Capacitor = { convertFileSrc: (u) => `${here}/_phone/${encodeURIComponent(u)}`, isNativePlatform: () => true, Plugins: { AmetoneLibrary: {
      pickFolder: async () => ({ uri: "content://f", name: "Music", kept: true }), access: async () => ({ read: true, write: true }), forget: async () => {}, scan: async () => ({ files }),
    } } };
  }, [scan, site]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  const doc = (change) => p.evaluate((code) => new Promise((ok) => {
    const r = indexedDB.open("ametone-phone");
    r.onsuccess = () => {
      const tx = r.result.transaction("kv", code ? "readwrite" : "readonly"), s = tx.objectStore("kv");
      let d;
      s.get("doc").onsuccess = (e) => { d = e.target.result; if (code) { new Function("d", code)(d); s.put(d, "doc"); } };
      tx.oncomplete = () => { r.result.close(); ok(d); };
    };
  }), change);
  const open = async (hash, wait = 1200) => { await p.goto("about:blank"); await p.goto(`${site}/#/${hash}`); await sleep(wait); };
  const use = (base) => p.evaluate((b) => localStorage.setItem("ametone.server", JSON.stringify({ base: b, token: "", mediaKey: "", addresses: [b] })), base);
  const song = (d, title) => d.tracks.find((t) => t.tags.title === title);
  const notes = (d) => Object.values(d.copies ?? {});
  /** What plays after a press on the row: "phone", "server", or "". */
  const plays = async (title) => {
    await p.evaluate(() => { globalThis.srcs = []; });
    await p.getByText(title, { exact: true }).first().click();
    await until(() => p.evaluate(() => globalThis.srcs.some((s) => /_phone|\/audio/.test(s))), 4000);
    const s = (await p.evaluate(() => globalThis.srcs)).filter((x) => /_phone|\/audio/.test(x)).pop() ?? "";
    return s.includes("_phone") ? "phone" : s ? "server" : "";
  };

  await open("settings");
  await p.getByRole("button", { name: "Choose Folder" }).first().click();
  await until(async () => (await doc())?.tracks?.length === 3);
  await sleep(500);
  await open("settings");
  // As an older version left it: both noted by title, without a server. Only is a Favorite in a phone playlist.
  let d = await doc(`const by = Object.fromEntries(d.tracks.map((t) => [t.tags.title, t])); delete d.folders[0].ask; for (const t of d.tracks) t.resolved = true; by.Only.favorite = true; by.Only.play_count = 5;
    d.links = { ${rows.Same.track_id}: { phone: by.Same.track_id, size: by.Same.size, updated_at: "x" }, ${rows.Other.track_id}: { phone: by.Other.track_id, size: by.Other.size, updated_at: "x" } };
    d.playlists = [{ id: "p1", name: "Phone List", kind: "manual", filters: [], sort: {}, position: 0, count: 1, has_cover: false, track_ids: [by.Only.track_id] }];`);
  await use(A.base);
  await open("library/all", 1500);
  check(await until(async () => notes(await doc()).some((c) => c[rows.Same.track_id]?.sure), 10000), "the same audio with other details is recognised");
  await sleep(500);
  d = await doc();
  check(!notes(d)[0][rows.Other.track_id]?.sure && !!notes(d)[0][rows.Other.track_id]?.not, "another recording with the same title and length is not");
  check(await plays("Same") === "phone", "the phone's file plays for the same song");
  check(await plays("Other") === "server", "and never for the other recording");

  // Details changed on the server: still the same. New audio there: the server's plays.
  await A.api("PATCH", `/library/${rows.Same.id}`, { album: "Elsewhere" });
  await open("library/all", 2500);
  check(await plays("Same") === "phone", "details changed on the server: still the phone's file");

  // Counting, from the Music Folder's list.
  const folder = await p.evaluate(() => { let h = 0x811c9dc5; for (const c of "content://f") h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return (h >>> 0).toString(36).padStart(7, "0"); });
  const go = `library/folder/${folder}`;
  await open(go, 2500);
  const listen = async (title) => {
    await p.getByText(title, { exact: true }).first().click();
    await until(() => p.evaluate(() => globalThis.srcs.length > 0), 4000);
  };
  await p.getByRole("button", { name: /^Favorite Same/ }).first().click();
  check(await until(async () => (await A.items()).find((t) => t.title === "Same").favorite, 5000), "a heart in the Music Folder on a song the server has is the account's");
  check(!song(await doc(), "Same").favorite, "and not the phone's");
  await p.getByRole("button", { name: /^Unfavorite Only/ }).first().click();
  await until(async () => !song(await doc(), "Only").favorite, 4000);
  check(!song(await doc(), "Only").favorite && !(await A.items()).some((t) => t.title === "Only"), "a heart on a phone song is the phone's");
  await listen("Same");
  await sleep(34000); // a play counts after 30 s at most
  await listen("Only");
  await sleep(34000);
  await p.goto("about:blank");
  await open("settings");
  const s = (await A.items()).find((t) => t.title === "Same");
  d = await doc();
  check(s.play_count === 1 && s.listened >= 25 && !song(d, "Same").play_count && !d.stats.tracks[song(d, "Same").track_id], `the server's song counts on the server, plays and time (${s.play_count}, ${s.listened} s)`);
  check(song(d, "Only").play_count === 6 && d.stats.tracks[song(d, "Only").track_id]?.s >= 25, `the phone's song on the phone (${song(d, "Only").play_count}, ${d.stats.tracks[song(d, "Only").track_id]?.s} s)`);

  // Upload: the song alone crosses.
  await doc(`d.tracks.find((t) => t.tags.title === "Only").favorite = true;`);
  await open(go, 2500);
  // Cut off half way first: nothing is noted, the song stays as it is.
  const cut = (r) => r.abort("connectionreset");
  await ctx.route("**/library/import", cut);
  await p.getByRole("button", { name: "More actions for Only" }).click();
  await p.getByText("Upload to Server", { exact: true }).last().click();
  await sleep(2500);
  check(!notes(await doc()).some((c) => Object.values(c).some((x) => x.phone === song(d, "Only").track_id)), "an upload that was cut off leaves no note");
  await ctx.unroute("**/library/import", cut);
  await open(go, 2500);
  await p.getByRole("button", { name: "More actions for Only" }).click();
  await p.getByText("Upload to Server", { exact: true }).last().click();
  check(await until(async () => (await A.items()).some((t) => t.title === "only"), 10000), "a phone song is uploaded");
  await sleep(2500);
  const up = (await A.items()).find((t) => t.title === "only");
  check(!up.favorite && !(await A.api("GET", "/playlists")).items.length, "without its Favorite and playlists");
  check(song(await doc(), "Only").favorite && (await doc()).playlists[0].track_ids.length === 1, "which stay on the phone");

  // Gone on the server: the note ends, the song can be uploaded again. Another server has notes of its own.
  await A.api("DELETE", `/library/${up.id}`);
  await doc(`for (const c of Object.values(d.copies)) for (const x of Object.values(c)) x.at = 1;`);
  await open(go, 3000);
  check(!Object.values(notes(await doc())[0]).some((x) => x.phone === song(d, "Only").track_id), "deleted on the server: no longer noted as there");
  await use(B.base);
  await open("library/all", 3000);
  d = await doc();
  check(Object.keys(d.copies).length === 2 && notes(d).every((c) => c[rows.Same.track_id]?.sure) && notes(d).filter((c) => c[rows.Other.track_id]).length === 1, "another server has notes of its own, the first one's stay");

  // Another audio under the same song on the server.
  await B.api("DELETE", `/library/${(await B.items())[0].id}`);
  await B.api("POST", "/library/trash/empty");
  await B.upload({ id: "srcsame", title: "Same", audio: at("other-server.mp3") });
  await open("library/all", 3000);
  check(await plays("Same") === "server", "new audio on the server: that one plays");
  await B.stop();
  await open("library/all", 6000);
  check(await plays("Same") === "phone", "that server away: the phone's file, also after new audio there");
  check(errors.length === 0, `no page errors ${errors.join(" ").slice(0, 200)}`);
} catch (e) {
  check(false, String(e).slice(0, 700));
} finally {
  await browser.close();
  await Promise.all([A.stop(), B.stop()]);
}
finish();
