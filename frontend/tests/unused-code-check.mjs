// No code without a user: a file nothing imports, a name exported and mentioned nowhere else, a function of the server
// nobody calls. Usage: node frontend/tests/unused-code-check.mjs (part of `npm run validate`)
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (dir, ext) => readdirSync(path.join(repo, dir), { recursive: true }).filter((f) => ext.test(f) && !f.includes("__pycache__"))
  .map((f) => ({ file: path.join(dir, f), text: readFileSync(path.join(repo, dir, f), "utf8") }));
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const count = (texts) => { const n = new Map(); for (const t of texts) for (const w of t.match(/[\w$]+/g) ?? []) n.set(w, (n.get(w) ?? 0) + 1); return n; };
const wrong = [];

// The page. Started by itself: main.tsx and the workers.
const src = read("frontend/src", /\.tsx?$/).map((f) => ({ ...f, text: bare(f.text) })), words = count(src.map((f) => f.text));
const imports = src.flatMap(({ file, text }) => [...text.matchAll(/(?:from|import|URL)\s*\(?\s*"([^"?]+)/g)].map(([, to]) =>
  (to.startsWith("@/") ? path.join("frontend/src", to.slice(2)) : path.join(path.dirname(file), to)).replace(/\.tsx?$/, "")));
const used = new Set(imports);
for (const { file, text } of src) {
  const name = file.replace(/\.tsx?$/, "");
  if (!/main$|\.d$/.test(name) && !used.has(name) && !used.has(name.replace(/\/index$/, ""))) wrong.push(`${file}: no file imports it`);
  for (const [, x] of text.matchAll(/^export (?:async )?(?:const|let|function\*?|class|interface|type|enum) ([\w$]+)/gm)) if (words.get(x) === 1) wrong.push(`${file}: ${x} is exported and never used`);
  // A name passed on (`export { x } from`) is used only where another file asks this one for it.
  for (const [, list] of text.matchAll(/^export (?:type )?\{([^}]*)\}/gm)) for (const part of list.split(",").map((s) => s.trim()).filter(Boolean)) {
    const x = part.replace(/^type /, "").split(" as ").at(-1).trim(), from = new Set([name, name.replace(/\/index$/, "")]);
    const asked = src.some((o) => o.file !== file && [...o.text.matchAll(/(?:import|export)\s+(?:type )?(?:[\w$]+\s*,\s*)?(\{[^}]*\}|\*[^"]*?)\s*from\s*"([^"]+)"/g)].some(([, names, to]) =>
      from.has((to.startsWith("@/") ? path.join("frontend/src", to.slice(2)) : path.join(path.dirname(o.file), to)).replace(/\.tsx?$/, "")) && (names[0] === "*" || new RegExp(`\\b${x}\\b`).test(names))));
    if (!asked) wrong.push(`${file}: ${x} is passed on and never asked for`);
  }
}

// The server. A function under a decorator (a route, a middleware) is called by the framework.
const py = read("backend/ametone", /\.py$/), called = count(py.map((f) => f.text.replace(/^\s*#.*$/gm, "")));
for (const { file, text } of py) for (const [, before, x] of text.matchAll(/(^.*\n)?^(?:async )?def (\w+)/gm)) if (!/^[@)]/.test(before ?? "") && called.get(x) === 1) wrong.push(`${file}: ${x}() is never called`);

if (wrong.length) { console.error(`unused-code-check: ${wrong.length} without a user\n  ${wrong.join("\n  ")}`); process.exit(1); }
console.log(`unused-code-check: ${src.length + py.length} files, everything has a user`);
