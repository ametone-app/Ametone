// What is already stored on devices is named with one small hash: these names stay as they are, or offline copies, a phone's
// library and a day's order are lost. Usage: node frontend/tests/stored-names-check.mjs (part of `npm run validate`)
import { readFileSync } from "node:fs";
import { fnv1a, mixed, shortHash } from "../src/util/hash.ts";

const wrong = [], same = (what, is, was) => { if (is !== was) wrong.push(`${what}: ${is}, it was ${was}`); };
const utf8 = (s) => new TextEncoder().encode(s);
same("an offline copy", `k${shortHash("abc123__1f2e3d4c")}_${shortHash("2026-12-01T10:00:00")}`, "k13koziv_1rsimq4");
same("a name with other letters", shortHash("Música 🎵"), "1nvzbkd");
same("an empty one", shortHash(""), "ztntfp");
same("a phone folder", shortHash("content://com.android.externalstorage.documents/tree/primary%3AMusic").padStart(7, "0"), "18mdpse");
same("a day's order", mixed(fnv1a(utf8("2026-12-01:abc123"))), 1058130338);
// The service worker has its own copy of it, since it cannot import.
const own = /function fnv\(s\) \{[\s\S]*?\n\}/.exec(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"))?.[0];
const fnv = new Function(`${own}; return fnv;`)();
for (const s of ["", "abc123__1f2e3d4c", "Música 🎵"]) same(`sw.js, "${s}"`, fnv(s), shortHash(s));

if (wrong.length) { console.error(`stored-names-check:\n  ${wrong.join("\n  ")}`); process.exit(1); }
console.log("stored-names-check: names on devices stay the same");
