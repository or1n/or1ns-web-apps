#!/usr/bin/env node
// Stops keys, tokens, private keys and data files before they leave this machine. Installed in every repo by scripts/install-hooks.mjs:
//   node secret-guard.mjs commit          (pre-commit: what is staged)
//   node secret-guard.mjs push <remote>   (pre-push: every commit about to be sent; git gives the refs on stdin)
// A line can be let through on purpose with the comment  secret-scan:allow. Matched text is never printed.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { scanText, riskyFile } from "../secret-scan.mjs";

const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1 << 29 });
const DIFF = ["-p", "--unified=0", "--no-color", "--no-textconv", "--no-ext-diff"];
const exempt = (file) => /\.test\.mjs$|(^|\/)secret-(scan|guard)[^/]*$/.test(file);

/** Findings in the added lines of a patch: ["file: rule"]. */
export function scanPatch(patch) {
  const out = new Set(); let file = "";
  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) file = line.slice(line.lastIndexOf(" b/") + 3);
    else if (line.startsWith("+") && !line.startsWith("+++ ") && !exempt(file)) for (const f of scanText(line.slice(1))) out.add(`${file}: ${f.rule}`);
  }
  return [...out];
}

/** What is wrong with the staged changes of the repo in cwd. */
export function checkStaged(cwd) {
  const names = git(cwd, "diff", "--cached", "--name-only", "--diff-filter=AMR").split("\n").filter(Boolean);
  return [...names.filter(riskyFile).map((f) => `${f}: this kind of file is never committed`), ...scanPatch(git(cwd, "diff", "--cached", ...DIFF))];
}

/** What is wrong with the commits a push would send. refs = the pre-push input lines. */
export function checkPush(cwd, refs, remote) {
  const out = new Set();
  for (const line of refs.split("\n").filter(Boolean)) {
    const [, local, , sent] = line.split(" ");
    if (/^0+$/.test(local)) continue;   // deleting a branch sends nothing
    let range = [local, "--not", `--remotes=${remote || "origin"}`];
    if (!/^0+$/.test(sent)) try { git(cwd, "cat-file", "-e", `${sent}^{commit}`); range = [`${sent}..${local}`]; } catch { /* the remote's commit is not here */ }
    for (const f of git(cwd, "log", ...range, "--name-only", "--diff-filter=AMR", "--format=").split("\n").filter(riskyFile)) out.add(`${f}: this kind of file is never committed`);
    for (const f of scanPatch(git(cwd, "log", ...range, ...DIFF, "--format="))) out.add(f);
  }
  return [...out];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [mode, remote] = process.argv.slice(2);
  const found = mode === "push" ? checkPush(process.cwd(), readFileSync(0, "utf8"), remote) : checkStaged(process.cwd());
  if (found.length) {
    console.error(`${mode === "push" ? "push" : "commit"} stopped: possible secrets\n  ${found.slice(0, 20).join("\n  ")}\nMove the value to an environment variable. If it was ever pushed, revoke it.`);
    process.exit(1);
  }
}
