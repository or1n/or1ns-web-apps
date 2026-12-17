// Installs the version guard (scripts/hooks/version-guard.mjs) as the pre-commit hook of this repo and of every repo inside it
// (sub-modules, the Personal apps, tools). Run it once after a fresh clone: node scripts/install-hooks.mjs
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync, existsSync, chmodSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUARD = join(ROOT, "scripts", "hooks", "version-guard.mjs").split("\\").join("/");
const SKIP = new Set(["node_modules", "data", ".git", "dist", "research"]);
const repos = [];
(function walk(dir, depth) {
  if (existsSync(join(dir, ".git"))) repos.push(dir);
  if (depth >= 5) return;
  let names = []; try { names = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const n of names) if (n.isDirectory() && !SKIP.has(n.name)) walk(join(dir, n.name), depth + 1);
})(ROOT, 0);

let n = 0;
for (const dir of repos) {
  try {
    const hooks = resolve(dir, execFileSync("git", ["rev-parse", "--git-path", "hooks"], { cwd: dir, encoding: "utf8" }).trim());
    mkdirSync(hooks, { recursive: true });
    const file = join(hooks, "pre-commit");
    writeFileSync(file, `#!/bin/sh\n# installed by web-apps/scripts/install-hooks.mjs: every commit carries a new version\nexec node "${GUARD}"\n`);
    try { chmodSync(file, 0o755); } catch { /* windows */ }
    n++; console.log("hook installed:", dir.slice(ROOT.length + 1) || ".");
  } catch (e) { console.warn("skipped", dir, e.message); }
}
console.log(`${n} repo(s) guarded`);
