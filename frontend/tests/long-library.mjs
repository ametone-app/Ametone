// A server with one track and a page that is told it has many (made up), for the guards of long lists.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { newContext, startBackend } from "./guard-lib.mjs";

export async function longLibrary(browser, label, { phone = false, n = 1500 } = {}) {
  const N = n;
  const srv = await startBackend(label, { AMETONE_NO_PLUGIN_UPDATE: "1" });
  const mp3 = path.join(srv.dir, "a.mp3"), jpg = path.join(srv.dir, "a.jpg");
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "anullsrc", "-t", "60", mp3]);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=s=300x300", "-frames:v", "1", jpg]);
  await srv.upload({ id: "v0", title: "One", audio: mp3 });
  const one = (await srv.items())[0], pic = fs.readFileSync(jpg), sound = fs.readFileSync(mp3);
  const GENRES = ["Folk", "Rock", "Jazz", "Pop", "House", "Ambient", "Rap", "Soul", "Metal", "Blues", "Country", "Techno", "Trance", "Funk", "Disco", "Punk", "Latin", "Reggae", "Opera", "Choir"];
  const tracks = Array.from({ length: N }, (_, i) => ({ ...one, id: i + 1, track_id: `v${i}`, source_id: `v${i}`, title: `Song ${i}`, artists: [`Artist ${i % Math.round(N / 4)}`], albums: [`Album ${i % Math.round(N / 5)}`], album: `Album ${i % Math.round(N / 5)}`, genres: [GENRES[i % 20]], year: String(1970 + (i % 50)), favorite: i % 3 === 0, cover_hash: "a".repeat(30) + String(i % 200).padStart(4, "0") }));

  const ctx = await newContext(browser, { viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("ametone.stories.seen", new Date().toLocaleDateString("en-CA")));
  const p = await ctx.newPage();
  await p.route(/\/library(\?|$)/, (r) => r.fulfill({ json: { items: tracks, rev: "x.1" } }));
  // The made-up tracks are not on the server: it would refuse the heart, and the page would put it back.
  await p.route(/\/library\/\d+\/favorite/, (r) => r.fulfill({ json: { ...tracks[Number(r.request().url().match(/library\/(\d+)/)[1]) - 1], ...r.request().postDataJSON() } }));
  await p.route(/\/covers\//, (r) => r.fulfill({ body: pic, contentType: "image/jpeg", headers: { "cache-control": "max-age=9999" } }));
  await p.route(/\/library\/\d+\/audio/, (r) => r.fulfill({ body: sound, contentType: "audio/mpeg" }));
  return { srv, ctx, p, tracks };
}
