// Installs the version guard (scripts/hooks/version-guard.mjs) as the pre-commit hook of this repo and of every repo inside it
// (sub-modules, the Personal apps, tools). Run it once after a fresh clone: node scripts/install-hooks.mjs
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, existsSync, chmodSync, mkdirSync } from "node:fs";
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

/** Adds the secret guard to a hook, keeping what is already in it. */
function addSecretGuard(file, args, isRoot) {
  const have = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (!have.includes("secret-guard.mjs")) {
    const script = isRoot ? '"$(git rev-parse --show-toplevel)/scripts/hooks/secret-guard.mjs"' : `"${ROOT.split("\\").join("/")}/scripts/hooks/secret-guard.mjs"`;
    const line = `# no secrets leave this machine (scripts/install-hooks.mjs)\nnode ${script} ${args} || exit 1\n`;
    writeFileSync(file, have ? have.replace(/^(#![^\n]*\n)/, (m) => m + line) : `#!/bin/sh\n${line}`);
  }
  try { chmodSync(file, 0o755); } catch { /* windows */ }
}

let n = 0;
for (const dir of repos) {
  try {
    const hooks = resolve(dir, execFileSync("git", ["rev-parse", "--git-path", "hooks"], { cwd: dir, encoding: "utf8" }).trim());
    mkdirSync(hooks, { recursive: true });
    const file = join(hooks, "pre-commit"), isRoot = resolve(dir) === ROOT;
    // never replace a hook that is already there (the root repo's .githooks/pre-commit runs the secret scan and the check): add the guard to it
    const line = isRoot ? 'node "$(git rev-parse --show-toplevel)/scripts/hooks/version-guard.mjs" || exit 1' : `node "${GUARD}" || exit 1`;
    const have = existsSync(file) ? readFileSync(file, "utf8") : "";
    if (!have.includes("version-guard.mjs")) {
    const body = have ? have.replace(/^(#![^\n]*\n)/, "$1# every commit carries a new version (scripts/install-hooks.mjs)\n" + line.replace(/\$/g, "$$") + "\n") : `#!/bin/sh\n# installed by web-apps/scripts/install-hooks.mjs: every commit carries a new version\n${line}\n`;
    writeFileSync(file, body);
    }
    addSecretGuard(file, "commit", isRoot);
    addSecretGuard(join(hooks, "commit-msg"), 'message "$1"', isRoot);
    addSecretGuard(join(hooks, "pre-push"), 'push "$1"', isRoot);
    n++; console.log("guarded:", dir.slice(ROOT.length + 1) || ".");
  } catch (e) { console.warn("skipped", dir, e.message); }
}
console.log(`${n} repo(s) guarded`);
