#!/usr/bin/env node
// Copies the browser libraries the apps use from node_modules into shared/vendor, so the apps load them from the hub
// (no build step, no CDN, works offline, allowed by the strict script policy).
// Update a library:  npm i -D lit-html@latest  then  node scripts/vendor-update.mjs  then release shared.
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LIBS = {
  "lit-html": ["lit-html.js", "directive.js", "directive-helpers.js", "async-directive.js",
    "directives/repeat.js", "directives/class-map.js", "directives/style-map.js", "directives/live.js", "directives/ref.js", "directives/async-append.js", "directives/async-replace.js", "directives/private-async-helpers.js", "LICENSE"],   // unsafe-html is left out on purpose: no raw HTML,
};
const notes = [];
for (const [lib, files] of Object.entries(LIBS)) {
  const from = join(ROOT, "node_modules", lib), to = join(ROOT, "shared", "vendor", lib);
  const version = JSON.parse(readFileSync(join(from, "package.json"), "utf8")).version;
  rmSync(to, { recursive: true, force: true });
  for (const f of files) {
    mkdirSync(join(to, f, ".."), { recursive: true }); cpSync(join(from, f), join(to, f));
    const types = f.replace(/\.js$/, ".d.ts");   // the type file next to it, so the type check reads types instead of minified code
    if (types !== f && existsSync(join(from, types))) cpSync(join(from, types), join(to, types));
  }
  writeFileSync(join(to, "VERSION"), version + "\n");
  notes.push(`${lib} ${version}: ${files.length} files`);
}
console.log(notes.join("\n"));
