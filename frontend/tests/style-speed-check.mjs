// VIS-50, VIS-51: what a style rule may not do, read from the style files: watch the whole page with :has(), or move
// anything but place (transform) and opacity. A small part that must do it says why on its line: /* costly: <why> */
// Usage: node frontend/tests/style-speed-check.mjs
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "styles"), wrong = [];
const RULES = [
  [/(?:^|[\s,(])(?::root|html|body)(?:\[[^\]]*\])*:has\(/, "looks at the whole page from its root: set an attribute on the root in code"],
  [/(?:^|[\s>+~,]):has\(/, "every part of the page is asked: name the part before :has(), best with its own data- mark"],
  [/transition(?:-property)?:[^;}]*\b(?:all|width|height|top|left|right|bottom|margin|padding|filter|box-shadow|font-size)\b/, "moves more than place (transform) and opacity"],
];
for (const name of readdirSync(dir).filter((f) => f.endsWith(".css"))) {
  // A rule may run over several lines: each declaration or selector is judged as one, comments out.
  const text = readFileSync(join(dir, name), "utf8");
  for (const m of text.matchAll(/(?:\/\*[\s\S]*?\*\/|[^{};/]|\/(?!\*))+[{};]?/g)) {
    const bare = m[0].replace(/\/\*[\s\S]*?\*\//g, " ");
    const end = text.indexOf("\n", m.index + m[0].length), line = text.slice(m.index, end < 0 ? undefined : end);
    if (/\/\* costly: \S/.test(line)) continue;
    const why = RULES.find(([r]) => r.test(bare.replace(/\s+/g, " ")));
    if (why) wrong.push(`${name}:${text.slice(0, m.index + m[0].search(/\S/)).split("\n").length}  ${why[1]}\n    ${bare.trim().replace(/\s+/g, " ").slice(0, 140)}`);
  }
}
if (wrong.length) {
  console.error(`${wrong.join("\n")}\n${wrong.length} slow style rules (docs/spec/visual-language.md VIS-50, VIS-51)`);
  process.exit(1);
}
console.log("style speed: fine");
