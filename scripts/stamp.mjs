// Writes the file list and a version made from the files' contents into sw.js,
// so phones fetch a new copy exactly when something changed.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const skip = new Set(["sw.js", "_headers", "robots.txt", "fonts/LICENSE.txt"]);

export function stamped() {
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => `${f.parentPath}/${f.name}`.replace(/\/+/g, "/").slice(root.length))
    .filter((f) => !skip.has(f))
    .sort();
  const hash = createHash("sha256");
  for (const file of files) hash.update(file).update("\0").update(readFileSync(root + file));
  const list = files.map((f) => (f === "index.html" ? "./" : f));
  return readFileSync(`${root}sw.js`, "utf8")
    .replace(/^const VERSION = .*$/m, `const VERSION = "${hash.digest("hex").slice(0, 12)}";`)
    .replace(/^const FILES = .*$/m, `const FILES = ${JSON.stringify(list)};`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(`${root}sw.js`, stamped());
