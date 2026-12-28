#!/usr/bin/env node
// Stops keys, tokens, private keys and data files before they leave this machine. Installed in every repo by scripts/install-hooks.mjs:
//   node secret-guard.mjs commit          (pre-commit: what is staged)
//   node secret-guard.mjs message <file>  (commit-msg: no assistant attribution)
//   node secret-guard.mjs push <remote>   (pre-push: every commit about to be sent; git gives the refs on stdin)
// A line can be let through on purpose with the comment  secret-scan:allow. Matched text is never printed.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { scanText, riskyFile } from "../secret-scan.mjs";

const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1 << 29 });
const DIFF = ["-p", "--unified=0", "--no-color", "--no-textconv", "--no-ext-diff"];
const exempt = (file) => /\.test\.mjs$|(^|\/)secret-(scan|guard)[^/]*$/.test(file);

// The one public business page (owner rule): words marked "#homepage" in the list may appear in these files of that repo, nowhere else.
const HOMEPAGE_REPO = /[/:]or1n\/or1ns-web-monoframe(\.git)?$/;
const HOMEPAGE_FILES = new Set(["index.html", "js/content.mjs", "js/site.mjs"]);
const isHomepage = (cwd) => { try { return HOMEPAGE_REPO.test(git(cwd, "remote", "get-url", "origin").trim()); } catch { return false; } };

/** Findings in the added lines of a patch: ["file: rule"]. homepage = the patch is from the homepage repo. */
export function scanPatch(patch, words = privateWords(), homepage = false) {
  const out = new Set(); let file = "";
  for (const line of patch.split("\n")) {
    if (line.startsWith("diff --git ")) file = line.slice(line.lastIndexOf(" b/") + 3);
    else if (line.startsWith("+") && !line.startsWith("+++ ") && !exempt(file)) {
      for (const f of scanText(line.slice(1))) out.add(`${file}: ${f.rule}`);
      const banned = homepage && HOMEPAGE_FILES.has(file) ? words.filter((w) => !w.homepage) : words;
      if (hasPrivate(line.slice(1), banned)) out.add(`${file}: a private name`);
    }
  }
  return [...out];
}

const ASSISTANT = /anthropic\.com|^co-authored-by:.*\bclaude\b|generated with.*\bclaude\b/im;   // secret-scan:allow
/** The words that must never be published (a name, an old address): one pattern a line, kept outside every repo. */
export function privateWords(file = join(homedir(), ".git-private-words")) {
  try {
    return readFileSync(file, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
      .map((l) => Object.assign(new RegExp(l.replace(/\s+#homepage$/, ""), "i"), { homepage: /\s#homepage$/.test(l) }));
  } catch { return []; }
}
const PRIVATE = privateWords();
const hasPrivate = (text, words) => words.some((re) => re.test(text));
/** Why this commit message must not be used, or nothing. */
export function checkMessage(text, words = PRIVATE) {
  const body = text.replace(/^#.*$/gm, "");
  return [...(ASSISTANT.test(body) ? ["the message credits an assistant: take that line out"] : []), ...(hasPrivate(body, words) ? ["the message holds a private name"] : [])];
}
/** Why the author git would record must not be used, or nothing. */
export const checkAuthor = (ident, words = PRIVATE) => (/anthropic\.com/i.test(ident) || hasPrivate(ident, words) ? ["the author name or email is private or an assistant's: set git config user.email to the account's GitHub noreply address"] : []);

/** What is wrong with the staged changes of the repo in cwd. */
export function checkStaged(cwd) {
  const names = git(cwd, "diff", "--cached", "--name-only", "--diff-filter=AMR").split("\n").filter(Boolean);
  return [...names.filter(riskyFile).map((f) => `${f}: this kind of file is never committed`), ...scanPatch(git(cwd, "diff", "--cached", ...DIFF), PRIVATE, isHomepage(cwd))];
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
    for (const f of scanPatch(git(cwd, "log", ...range, ...DIFF, "--format="), PRIVATE, isHomepage(cwd))) out.add(f);
  }
  return [...out];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [mode, remote] = process.argv.slice(2);
  const found = mode === "push" ? checkPush(process.cwd(), readFileSync(0, "utf8"), remote)
    : mode === "message" ? checkMessage(readFileSync(remote, "utf8"))
    : [...checkAuthor(git(process.cwd(), "var", "GIT_AUTHOR_IDENT")), ...checkStaged(process.cwd())];
  if (found.length) {
    console.error(`${mode === "push" ? "push" : "commit"} stopped\n  ${found.slice(0, 20).join("\n  ")}\nA secret belongs in an environment variable; if it was ever pushed, revoke it.`);
    process.exit(1);
  }
}
