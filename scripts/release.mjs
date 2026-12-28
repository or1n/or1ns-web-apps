#!/usr/bin/env node
// One step for every change: raise the version, refresh the cache tags, commit and push.
//
//   node scripts/release.mjs <app folder> "what changed" [--minor|--major] [--no-push] [--skip-check] [files...]
// - Runs every test, the type check and lint first; a failure stops the release.
//
// - VERSION in that folder goes up (patch by default).
// - Every local "?v=…" in its HTML files becomes ?v=<new version>, so browsers fetch the new code.
// - A Chrome extension folder (manifest.json with manifest_version) gets the same version in its manifest.
// - Commits only the files you name, or, with none named, the tracked files that changed (never untracked files), plus VERSION.
// - Pushes unless --no-push. History is never rewritten.
// - After a push every version also becomes a GitHub release (needs the gh tool). A folder with MWatch/publish.ps1 is
//   built and attached to its release as the app download, then installed on this PC.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, relative, dirname } from "node:path";
import { execFileSync } from "node:child_process";

export function nextVersion(v, kind = "patch") {
  const [a, b, c] = String(v || "0.0.0").trim().split(".").map((n) => parseInt(n, 10) || 0);
  return kind === "major" ? `${a + 1}.0.0` : kind === "minor" ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
}
/** Local script and style tags only: "x.mjs?v=3" becomes "x.mjs?v=1.2.4"; links to other sites are left alone. */
export function retag(html, v) {
  return html.replace(/((?:src|href)=["'](?!https?:|\/\/)[^"'?]+)\?v=[\w.-]+/g, `$1?v=${v}`);
}


/** "owner/name" of a GitHub remote address, or null. */
export function repoFromUrl(url) {
  const m = /^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+)\/([\w.-]+?)(?:\.git)?$/.exec(String(url).trim());
  return m ? `${m[1]}/${m[2]}` : null;
}

// true only for a full, passing check (data/logs/last-check.json) less than one hour old
export function recentPassFile(file, now = Date.now()) { try { const s = JSON.parse(readFileSync(file, "utf8")); return s.ok === true && now - Date.parse(s.at) < 3600e3; } catch { return false; } }

import { pathToFileURL } from "node:url";
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

function main() {
const args = process.argv.slice(2);
const flag = (f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const level = flag("--major") ? "major" : flag("--minor") ? "minor" : "patch";
const push = !flag("--no-push");
// --skip-check only skips a re-run: it needs a full, passing check from the last hour (data/logs/last-check.json)
const recentPass = recentPassFile(join(import.meta.dirname, "..", "data", "logs", "last-check.json"));
const skipCheck = flag("--skip-check") && (recentPass || (console.warn("no passing check in the last hour: running it now"), false));
const [dirArg, message, ...files] = args;
if (!dirArg || !message) { console.error('usage: node scripts/release.mjs <folder> "message" [--minor|--major] [--no-push] [files...]'); process.exit(2); }

const dir = resolve(dirArg);
// every release is checked first: tests, types and lint (scripts/check.mjs). A failure stops the release.
if (!skipCheck) {
  try { execFileSync(process.execPath, [join(import.meta.dirname, "check.mjs")], { stdio: "inherit" }); }
  catch { console.error("release stopped: the check failed (fix it, or pass --skip-check for an emergency)"); process.exit(1); }
} else {
  // even an emergency release never ships a key or token
  try { execFileSync(process.execPath, [join(import.meta.dirname, "secret-scan.mjs")], { stdio: "inherit" }); }
  catch { console.error("release stopped: a secret was found (move it to an environment variable)"); process.exit(1); }
}
process.env.RELEASE_CHECKED = "1";   // the pre-commit hook (.githooks) then skips the full check it would repeat
const git = (...a) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" }).trim();
// every named file must belong to this folder's repo; checked before anything is changed
{
  const top = resolve(git("rev-parse", "--show-toplevel")).toLowerCase();
  const outside = files.filter((f) => { try { return resolve(execFileSync("git", ["-C", dirname(resolve(f)), "rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim()).toLowerCase() !== top; } catch { return true; } });
  if (outside.length) { console.error(`release stopped: not in the repo of ${dirArg}: ${outside.join(", ")} (release those from their own folder)`); process.exit(1); }
}

const vf = join(dir, "VERSION");
const mf0 = join(dir, "manifest.json");
const manifestVersion = existsSync(mf0) ? JSON.parse(readFileSync(mf0, "utf8")).version : null;   // an extension without VERSION starts from its manifest
const old = existsSync(vf) ? readFileSync(vf, "utf8").trim() : manifestVersion || "0.0.0";
const v = nextVersion(old, level);
writeFileSync(vf, v + "\n");
const touched = [vf];

for (const f of readdirSync(dir)) {
  const p = join(dir, f);
  if (f.endsWith(".html") && statSync(p).isFile()) { const s = readFileSync(p, "utf8"), t = retag(s, v); if (t !== s) { writeFileSync(p, t); touched.push(p); } }
}
const mf = join(dir, "manifest.json");
if (existsSync(mf)) {
  const m = JSON.parse(readFileSync(mf, "utf8"));
  if (m.manifest_version) { m.version = v; writeFileSync(mf, JSON.stringify(m, null, 2) + "\n"); touched.push(mf); }
}

if (files.length) git("add", "--", ...files.map((f) => resolve(f)), ...touched);   // named files are relative to where you run it
else { git("add", "-u", "--", dir); git("add", "--", ...touched); }
git("commit", "-q", "-m", message);
console.log(`${relative(process.cwd(), dir) || "."}: ${old} -> ${v}  ${git("log", "--oneline", "-1")}`);
if (!push) return;
try { execFileSync("git", ["-C", dir, "push", "-q"], { stdio: "inherit" }); } catch { console.error("push failed: commit is kept locally"); process.exitCode = 1; return; }
// only a folder that is the top of its own GitHub repo gets releases
const repo = resolve(git("rev-parse", "--show-toplevel")).toLowerCase() === dir.toLowerCase() ? repoFromUrl(git("remote", "get-url", "origin")) : null;
if (!repo) return;
const assets = [], publish = join(dir, "MWatch", "publish.ps1");
try {
  if (existsSync(publish)) {
    const zip = join(mkdtempSync(join(tmpdir(), "release-")), `MWatch-${v}-win-x64.zip`);
    execFileSync("pwsh", ["-NoProfile", "-File", publish, "-BuildOnly", "-Package", zip], { stdio: "inherit" });
    assets.push(zip);
  }
  execFileSync("gh", ["release", "create", `v${v}`, "--repo", repo, "--title", `v${v}`, "--notes", message, "--target", git("rev-parse", "HEAD"), ...assets], { stdio: "inherit" });
} catch { console.error("GitHub release failed: the version is committed and pushed"); process.exitCode = 1; return; }
// installing on this PC comes after the release, so a copy that cannot be replaced never blocks it
if (existsSync(publish)) { try { execFileSync("pwsh", ["-NoProfile", "-File", publish], { stdio: "inherit" }); } catch { console.error("released, but not installed on this PC: the installed app updates itself on its next launch"); process.exitCode = 1; } }
}
