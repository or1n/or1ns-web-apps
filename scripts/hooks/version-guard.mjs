// Pre-commit guard (installed into every repo by scripts/install-hooks.mjs): every commit carries a new version.
// A commit with staged changes must also stage a changed VERSION file (scripts/release.mjs does that for you), and a Chrome extension's
// manifest.json must carry the same version. Repos without a VERSION file are not checked. A merge is not checked.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const git = (...a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const fail = (why) => { console.error(`\nversion guard: ${why}\nUse: node scripts/release.mjs <folder> "message" --skip-check <files>  (it bumps VERSION, syncs an extension's manifest and commits)\n`); process.exit(1); };

try {
  const top = git("rev-parse", "--show-toplevel");
  if (!existsSync(top + "/VERSION")) process.exit(0);
  if (existsSync(git("rev-parse", "--git-path", "MERGE_HEAD"))) process.exit(0);
  const staged = git("diff", "--cached", "--name-only").split("\n").filter(Boolean);
  if (!staged.length) process.exit(0);
  const now = readFileSync(top + "/VERSION", "utf8").trim();
  let before = ""; try { before = git("show", "HEAD:VERSION").trim(); } catch { /* the first commit */ }
  if (!staged.includes("VERSION")) fail(`VERSION is not part of this commit (still ${now}).`);
  if (now === before) fail(`VERSION did not change (${now}): every commit gets a new version.`);
  if (existsSync(top + "/manifest.json")) {
    const m = JSON.parse(readFileSync(top + "/manifest.json", "utf8"));
    if (m.manifest_version && m.version !== now) fail(`manifest.json says ${m.version} but VERSION is ${now}: they must match.`);
  }
} catch (e) { if (e && e.status === undefined && !(e instanceof Error)) throw e; console.error("version guard could not run:", e?.message || e); process.exit(0); }
