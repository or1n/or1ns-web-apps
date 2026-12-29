#!/usr/bin/env node
// Every check in one command, read-only (npm run check / npm test). release.mjs runs it before it versions, tags and pushes:
//   1. all *.test.mjs files in every app and in shared (node:test)
//   2. type check (tsc, JSDoc + checkJs). Existing type errors are counted in scripts/check-baseline.json;
//      the check fails when the count goes UP, so new mistakes are caught while old ones are fixed bit by bit.
//      Lower counts are written back, so the bar only moves one way.
//   3. Biome lint: errors fail, warnings are counted against the baseline like type errors.
//   4. Raw HTML writes (innerHTML and friends) are counted the same way.
//   5. The C# apps build and their tests run, when a .NET SDK is present.
// Output goes to data/logs/check-<time>.log; the screen shows the summary.
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, statSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["node_modules", "data", "bin", "obj", "dist", "vendor", ".git"]);
/** C7: runtime files (.mjs .js .css .cs) over 400 lines; tests, generated files, vendored code, offline tools, data and the archive are not counted. */
function longFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || name === "archive" || name === "tools" || name === "tests" || name === "fixtures" || name === "docs") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) longFiles(p, out);
    else if (/[.](mjs|js|css|cs)$/.test(name) && !/[.](test|min|generated)[.]/.test(name) && !/generated/.test(name) && readFileSync(p, "utf8").split("\n").length > 401) out.push(relative(ROOT, p));
  }
  return out;
}
const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
const quick = flags.includes("--quick");      // --quick leaves out the browser gates (look, accessibility, speed: about two minutes)
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));   // "tests", "types", "lint" or "dotnet" to run one part
const run = (part) => !only.length || only.includes(part);
const BASE = join(ROOT, "scripts", "check-baseline.json");
const base = (() => { try { return JSON.parse(readFileSync(BASE, "utf8")); } catch { return {}; } })();
mkdirSync(join(ROOT, "data", "logs"), { recursive: true });
// one check at a time: a lock file with pid and start time (stale after 15 min or when that process is gone); a second run waits
{
  const LOCK = join(ROOT, "data", "logs", "check.lock");
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  let said = "";
  for (;;) {
    try { writeFileSync(LOCK, JSON.stringify({ pid: process.pid, at: Date.now() }), { flag: "wx" }); break; } catch { /* held */ }
    let held = null; try { held = JSON.parse(readFileSync(LOCK, "utf8")); } catch { /* being written */ }
    if (!held || !alive(held.pid) || Date.now() - held.at > 15 * 60e3) { try { if (held) rmSync(LOCK, { force: true }); } catch { /* raced */ } continue; }
    if (said !== String(held.pid)) { said = String(held.pid); console.log(`waiting for another check (pid ${held.pid})`); }
    await new Promise((r) => setTimeout(r, 3000));
  }
  const drop = () => { try { if (JSON.parse(readFileSync(LOCK, "utf8")).pid === process.pid) rmSync(LOCK, { force: true }); } catch { /* gone */ } };
  process.on("exit", drop); process.on("SIGINT", () => { drop(); process.exit(130); });
}
const LOG = join(ROOT, "data", "logs", `check-${new Date().toISOString().replace(/[:.]/g, "-")}.log`);
let log = "", failed = false;
const say = (s) => { console.log(s); log += s + "\n"; };

function tests(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (SKIP.has(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) tests(p, out); else if (n.endsWith(".test.mjs")) out.push(p);
  }
  return out;
}
const bin = (n) => join(ROOT, "node_modules", ".bin", process.platform === "win32" ? `${n}.cmd` : n);

if (run("tests")) {
  const files = tests(ROOT);
  const r = spawnSync(process.execPath, ["--test", ...files], { cwd: ROOT, encoding: "utf8" });
  log += r.stdout + r.stderr;
  const pass = /ℹ pass (\d+)/.exec(r.stdout)?.[1], fail = /ℹ fail (\d+)/.exec(r.stdout)?.[1];
  say(`tests: ${files.length} files, ${pass ?? "?"} passed, ${fail ?? "?"} failed`);
  if (r.status !== 0) { failed = true; say((r.stdout.match(/^.*(not ok|Error|assert).*$/gm) || []).slice(0, 20).join("\n")); }
}

function ratchet(name, count) {
  const was = base[name];
  if (was == null || count < was) { base[name] = count; say(`${name}: ${count}${was == null ? " (first count)" : ` (down from ${was})`}`); }
  else if (count > was) { failed = true; say(`${name}: ${count}, up from ${was} — fix the new ones (see the log)`); }
  else say(`${name}: ${count} (unchanged)`);
}

if (run("types")) {
  const r = spawnSync(bin("tsc"), ["-p", "jsconfig.json"], { cwd: ROOT, encoding: "utf8", shell: process.platform === "win32" });
  log += r.stdout + r.stderr;
  ratchet("typeErrors", (r.stdout.match(/error TS\d+/g) || []).length);
  // everything else: personal, monoframe and every MSClassic app (browser code and tools). Its count may only go down; move files into jsconfig.json when they reach 0.
  const w = spawnSync(bin("tsc"), ["-p", "jsconfig.wide.json"], { cwd: ROOT, encoding: "utf8", shell: process.platform === "win32" });
  log += w.stdout + w.stderr;
  ratchet("wideTypeErrors", (w.stdout.match(/error TS\d+/g) || []).length);
}

if (run("lint")) {
  const r = spawnSync(bin("biome"), ["lint", "--max-diagnostics=500", "shared", "msclassic/apps", "scripts"], { cwd: ROOT, encoding: "utf8", shell: process.platform === "win32" });
  const out = r.stdout + r.stderr; log += out;
  const errors = Number(/Found (\d+) errors?/.exec(out)?.[1] || 0), warnings = Number(/Found (\d+) warnings?/.exec(out)?.[1] || 0);
  if (errors) { failed = true; say(`lint: ${errors} errors (must be 0)`); }
  ratchet("lintWarnings", warnings);
}

// raw HTML writes (innerHTML, outerHTML, insertAdjacentHTML, document.write) are where injection bugs live.
// New code draws with /shared/js/view.mjs (lit-html); this count may only go down.
if (run("html")) {
  const files = [];
  const walk = (d) => { for (const n of readdirSync(d)) { if (SKIP.has(n)) continue; const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(m?js)$/.test(n) && !n.endsWith(".test.mjs")) files.push(p); } };
  for (const d of ["shared", "msclassic", "apps", "personal", "monoframe", "mono-backoffice"]) { try { walk(join(ROOT, d)); } catch { /* not here */ } }
  let n = 0;
  for (const f of files) n += (readFileSync(f, "utf8").match(/\.(inner|outer)HTML\s*\+?=(?!=)|insertAdjacentHTML\(|document\.write\(/g) || []).length;
  ratchet("rawHtmlWrites", n);
  // A11: SELECT * sends whole rows (B3 replaces them with declared fields); hard-coded loopback hosts break the move to one NAS address (B1)
  let star = 0, hosts = 0;
  for (const f of files) {
    const s = readFileSync(f, "utf8");
    star += (s.match(/SELECT\s+(\w+\.)?\*/gi) || []).length;
    // comment lines and log text don't reach a browser, so they don't count
    const code = s.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && !/console\.(log|warn|error)\(/.test(l)).join("\n");
    hosts += (code.match(/https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/g) || []).length;
  }
  ratchet("selectStar", star);
  // G-7: SQL built with ${} in hub and personal server code (placeholders and schema helpers are allow-listed in scripts/lib/sql-interp.mjs); only goes down
  ratchet("sqlInterpolations", (await import("./lib/sql-interp.mjs")).countTree(ROOT));
  ratchet("hostUrls", hosts);
}


// MapleStory look: colours come from shared/design/tokens/maple.tokens.json (generated outputs must be current), and raw hex colours
// in the MSClassic apps' own CSS may only go down (use var(--ms-*) or the old aliases instead).
if (run("tokens")) {
  const t = spawnSync(process.execPath, [join(ROOT, "scripts", "build-tokens.mjs"), "--check"], { cwd: ROOT, encoding: "utf8" });
  say(t.status === 0 ? "tokens: generated outputs current" : "tokens: " + (t.stderr || "").trim().split("\n").slice(-2).join(" "));
  if (t.status !== 0) failed = true;
  let raw = 0;
  const css = (d) => { try { for (const n of readdirSync(d)) { if (SKIP.has(n)) continue; const p = join(d, n); if (statSync(p).isDirectory()) css(p); else if (n.endsWith(".css")) raw += (readFileSync(p, "utf8").replace(/\/\*[^]*?\*\//g, "").replace(/var\(--[\w-]+,\s*#[0-9a-fA-F]{3,8}\)/g, "").match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).length; } } catch { /* none */ } };
  const apps = join(ROOT, "msclassic", "apps");
  try { for (const a of readdirSync(apps)) css(join(apps, a)); } catch { /* none */ }
  ratchet("rawColors", raw);
}

// B7: the page policy has no style-src 'unsafe-inline', so a style="..." attribute, a <style> element or setAttribute("style") in served code
// would be blocked in the browser. Use classes, sty() (shared/js/view.mjs) or adoptCss() (shared/js/css-sheet.mjs). Count may only go down (0).
// Not counted: the Chrome extension (its own pages, not served under the suite policy), tests, fixtures and comment lines.
if (run("html")) {
  let n = 0; const hits = [];
  const walk = (d) => { for (const name of readdirSync(d)) { if (SKIP.has(name) || name === "chrome-extensions" || name === "fixtures") continue; const p = join(d, name); if (statSync(p).isDirectory()) walk(p); else if (/\.(html|m?js)$/.test(name) && !/\.test\.m?js$/.test(name)) {
    readFileSync(p, "utf8").split("\n").forEach((l, i) => { if (/^\s*(\/\/|\*|\/\*)/.test(l)) return; const m = l.match(/\sstyle\s*=\s*["'$\\{]|<style[\s>]|setAttribute\(\s*["']style["']/g); if (m) { n += m.length; hits.push(`${p}:${i + 1}`); } });
  } } };
  for (const d of ["shared", "msclassic", "apps", "personal", "monoframe", "mono-backoffice"]) { try { walk(join(ROOT, d)); } catch { /* not here */ } }
  log += hits.length ? "inline styles:\n" + hits.join("\n") + "\n" : "";
  ratchet("inlineStyles", n);
}

// C7: no runtime file (.mjs .js .css .cs) over 400 lines. Not counted: tests, generated, vendored, tools, data, archive. Count may only go down.
if (run("html")) {
  const n = longFiles(ROOT).length;
  ratchet("longFiles", n);
}

// M15: front-end parts live in shared/ (shared/components-web-apps-shared.md). Component-like classes (button, card, grid, table, tab, picker, still, stat row...) defined in an app's own CSS
// are counted; the count may only go down. Offenders are listed in data/logs/app-css-offenders.txt (a report, not a failure) so they can be moved into the library.
if (run("html")) {
  const css = await import("./lib/app-css.mjs");
  const found = css.scanTree(ROOT);
  writeFileSync(join(ROOT, "data", "logs", "app-css-offenders.txt"), css.report(found));
  ratchet("appCssComponents", found.count);
}

// keys, tokens and private keys must never reach git (scripts/secret-scan.mjs)
if (run("secrets")) {
  const { scanTree } = await import("./secret-scan.mjs");
  const found = scanTree(ROOT);
  if (found.length) { failed = true; say(`secrets: ${found.length} found — move them to environment variables:\n${found.slice(0, 20).map((f) => `  ${f.file}:${f.line} ${f.rule}`).join("\n")}`); }
  else say("secrets: none");
}

// schematics (shared/diagrams-web-apps-shared.md): every SVG under a diagrams folder is linted (text that overflows a box, lines through boxes, overlapping boxes or text are errors),
// and every <name>.diagram.json must match its <name>.svg (the spec is the source; rebuild with node scripts/diagram-build.mjs)
if (run("diagrams")) {
  const { lintSvg, listSvgs } = await import("./diagram-lint.mjs"), { buildSvg, listSpecs } = await import("./diagram-build.mjs");
  let files = 0, errs = 0, stale = 0; const lines = [];
  for (const f of listSvgs(ROOT)) { files++; const r = lintSvg(readFileSync(f, "utf8")); errs += r.errors.length; for (const e of r.errors.slice(0, 3)) lines.push(`  ${relative(ROOT, f)}: ${e.rule}: ${e.msg}`); }
  for (const s of listSpecs(ROOT)) { let ok = false; try { ok = buildSvg(JSON.parse(readFileSync(s, "utf8"))) === readFileSync(s.replace(/[.]diagram[.]json$/, ".svg"), "utf8"); } catch { /* missing or unreadable: stale */ } if (!ok) { stale++; lines.push(`  ${relative(ROOT, s)}: the SVG is out of date: run node scripts/diagram-build.mjs`); } }
  if (errs || stale) { failed = true; say(`diagrams: ${errs} error(s), ${stale} out of date\n${lines.slice(0, 20).join("\n")}`); }
  else say(`diagrams: ${files} files, no errors`);
}

// the C# apps (scripts/dotnet-check.mjs): MWatch and the trays build, the MWatch tests run. Skipped, and said so, without a .NET SDK or with --quick.
if (run("dotnet") && !(quick && !only.includes("dotnet"))) {
  const r = (await import("./dotnet-check.mjs")).checkDotnet({ root: ROOT });
  log += r.log;
  for (const l of r.lines) say(l);
  if (r.failed) failed = true;
} else say(`dotnet: not run (${quick ? "--quick" : "part not selected"})`);

// the extension in a real browser (scripts/e2e-extension.mjs): runs in every full check with the installed Chrome (Stable, Beta, Dev, Edge) or the browser E2E_BROWSER names; it
// loads the extension through the DevTools command Extensions.loadUnpacked. Without a browser it is skipped and says so; it never fails a run for that.
if (run("extension")) {
  const r = spawnSync(process.execPath, [join(ROOT, "scripts", "e2e-extension.mjs")], { cwd: ROOT, encoding: "utf8" });
  const tail = String(r.stdout || "").trim().split("\n").slice(-12).join("\n");
  if (r.status === 0) say("extension: browser test passed");
  else if (r.status === 2) say("extension: browser test skipped (no Chrome that loads extensions; set E2E_BROWSER)");
  else { failed = true; say(`extension: browser test FAILED\n${tail}`); }
} else say("extension: browser test not run (only part of a full check)");

// C6 browser gates (scripts/browser-gates.mjs): screenshots in dark mode with the menu on the left, axe-core accessibility counts and speed
// budgets for every page of every app, on a throwaway copy with empty data. Uses the installed Chrome / Edge by itself; skipped (and said so) without one
// or with --quick. Update the baselines after an intended change:  node scripts/browser-gates.mjs --update
if (only.includes("browser") || (!only.length && !quick)) {
  const r = spawnSync(process.execPath, [join(ROOT, "scripts", "browser-gates.mjs")], { cwd: ROOT, encoding: "utf8", timeout: 600000 });
  const out = String(r.stdout || "").trim().split("\n");
  log += out.join("\n") + "\n";
  if (r.status === 0) say(`browser gates: ${out.at(-1)}`);
  else if (r.status === 2) say("browser gates: skipped (no Chrome or Edge found; set E2E_BROWSER)");
  else { failed = true; say(`browser gates: FAILED\n${out.filter((l) => /^FAIL|^browser gates/.test(l)).slice(0, 25).join("\n")}\n(full list in the log)`); }
} else say(`browser gates: not run (${quick ? "--quick" : "part not selected"})`);

writeFileSync(BASE, JSON.stringify(base, null, 2) + "\n");
writeFileSync(LOG, log);
// a stamp release.mjs reads: a full, passing check in the last hour lets --skip-check through (A8, A10)
if (!only.length && !quick) writeFileSync(join(ROOT, "data", "logs", "last-check.json"), JSON.stringify({ ok: !failed, at: new Date().toISOString(), node: process.version }) + "\n");
say(`${failed ? "FAILED" : "ok"} — full output: ${relative(process.cwd(), LOG)}`);
process.exit(failed ? 1 : 0);
