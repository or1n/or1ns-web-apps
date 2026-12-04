// One command to save everything: node scripts/sync.mjs "message"   (add --check to only test, --no-push to only commit)
// For every linked repo: syntax-check the changed JS files, run its tests (if it has any), refuse to commit private data,
// commit what changed, push, then move this umbrella repo's pointers and push that too. Only changed files are looked at.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith("--"))), msg = args.filter((a) => !a.startsWith("--")).join(" ") || "Update";
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" }).trim();
const paths = [...readFileSync(join(ROOT, ".gitmodules"), "utf8").matchAll(/path = (.+)/g)].map((m) => m[1].trim());
const PRIVATE = /(^|\/)(profiles(\/|\.json$)|research\/captures|[^/]*\.(db|db-wal|db-shm|sqlite|env|pem|key))|cookie|token\.json|secrets?\./i;
let bad = 0;
for (const p of [...paths, "."]) {
  const cwd = join(ROOT, p);
  const changed = git(cwd, "status", "--porcelain").split("\n").filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, "")).filter((f) => p !== "." || !paths.some((s) => f === s || f === s + "/"));
  if (!changed.length) continue;
  let repoBad = 0; const before = bad;
  const leak = changed.filter((f) => PRIVATE.test(f)); if (leak.length) { console.error(`✖ ${p}: private-looking files, not committed: ${leak.join(", ")}`); bad++; continue; }
  for (const f of changed.filter((f) => /[.](mjs|js)$/.test(f) && existsSync(join(cwd, f)))) { const r = spawnSync("node", ["--check", f], { cwd, encoding: "utf8" }); if (r.status) { console.error(`✖ ${p}/${f}: ${r.stderr.split("\n")[0]}`); bad++; } }
  const tests = ["tests", "node"].map((d) => join(cwd, d)).filter(existsSync);
  const pkg = existsSync(join(cwd, "package.json")) && /"test"/.test(readFileSync(join(cwd, "package.json"), "utf8"));
  if (pkg) { const r = spawnSync("npm", ["test", "--silent"], { cwd, encoding: "utf8", shell: true }); if (r.status) { console.error(`✖ ${p}: tests failed\n${(r.stdout + r.stderr).split("\n").slice(-8).join("\n")}`); bad++; } }
  repoBad = bad - before; if (repoBad) continue;
  console.log(`✔ ${p}: ${changed.length} changed file(s) checked`);
  if (flags.has("--check") || repoBad) continue;
  git(cwd, "add", "-A"); git(cwd, "commit", "-q", "-m", `${msg}\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`);
  if (!flags.has("--no-push")) git(cwd, "push", "-q", "origin", "HEAD");
}
console.log(bad ? `${bad} problem(s): fix them, nothing with problems was committed.` : "All saved.");
process.exit(bad ? 1 : 0);
