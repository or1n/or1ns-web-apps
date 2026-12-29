// One command to see what works and what broke, without reading the code:   node scripts/doctor.mjs   (add --fast to skip the tests)
// Checks: syntax of every script, every test file, the servers and their key endpoints, where user data lives, security settings.
import { readdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { suiteOrigin, suitePort } from "../shared/node/suites.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const fast = process.argv.includes("--fast");
const rows = []; const add = (area, name, ok, note = "") => rows.push({ area, name, ok, note });
const SKIP = /node_modules|[\\/]\.git[\\/]|[\\/]dist[\\/]|[\\/]bin[\\/]|[\\/]obj[\\/]|[\\/]data[\\/]/;
function walk(d, out = []) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (SKIP.test(p + (e.isDirectory() ? "/" : ""))) continue; if (e.isDirectory()) walk(p, out); else out.push(p); } return out; }

// 1) syntax
const files = walk(ROOT).filter((f) => /\.(mjs|js)$/.test(f) && !/[\\/]chrome-extensions[\\/].*[\\/]vendor/.test(f));
let bad = 0;
for (const f of files) { const r = spawnSync("node", ["--check", f], { encoding: "utf8" }); if (r.status) { bad++; add("syntax", relative(ROOT, f), false, (r.stderr || "").split("\n").find((l) => /Error/.test(l)) || "syntax error"); } }
add("syntax", `${files.length} scripts`, bad === 0, bad ? `${bad} with errors` : "");
try { const b = JSON.parse(readFileSync(join(ROOT, "scripts", "check-baseline.json"), "utf8")); add("size", "runtime files over 400 lines (C7 ratchet, check.mjs)", true, `${b.longFiles ?? "?"} allowed; goal 0`); } catch { add("size", "runtime files over 400 lines", null, "baseline unreadable"); }

// 2) tests
if (!fast) {
  const tests = files.filter((f) => /\.test\.(mjs|js)$/.test(f));
  for (const t of tests) { const r = spawnSync("node", [t], { encoding: "utf8", cwd: dirname(t), timeout: 120000 }); add("tests", relative(ROOT, t), r.status === 0, r.status ? (r.stderr || r.stdout || "").trim().split("\n").slice(-1)[0].slice(0, 120) : ""); }
}

// 3) servers and endpoints
const get = async (url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(4000) }); return { ok: r.ok, status: r.status, json: await r.json().catch(() => null) }; } catch (e) { return { ok: false, status: 0, error: e.message }; } };
const SERVERS = [["hub", "msclassic", "/health"], ["hub ready", "msclassic", "/ready"], ["nx (in hub)", "msclassic", "/nx-portfolio/"], ["personal suite", "personal", "/__health"], ["monoframe", "monoframe", "/__health"]];
const up = new Set();
for (const [n, suite, p] of SERVERS) { const r = await get(suiteOrigin(suite) + p); if (r.status) up.add(suite); add("servers", `${n} :${suitePort(suite)}`, r.status ? r.status < 500 && (p !== "/ready" || r.ok) : null, r.status ? "" : "not running (start it from its tray)"); }
const HUB = suiteOrigin("msclassic");
{ // B10: the slowest SQL query shapes the hub has seen since it started (over 100 ms); shown, never a failure
  const r = up.has("msclassic") ? await get(HUB + "/ready") : null, sq = r?.json?.slow_queries;
  add("performance", "slowest SQL query", sq ? true : null, !sq ? "hub not running or not on this PC" : sq.top.length ? `${sq.top[0].max_ms} ms: ${sq.top[0].shape.slice(0, 80)} (${sq.slow} slow of ${sq.queries})` : `none over ${sq.threshold_ms} ms (${sq.queries} queries)`);
}
for (const [p, check] of /** @type {[string, ((j: any) => unknown) | null][]} */ ([["/api/inflation", (j) => j && j.best && j.forecast], ["/api/market-calibration", (j) => j && j.priors], ["/api/scan-plan?scope=scrolls", (j) => j && j.total > 0], ["/api/crate-queue", (j) => j && j.crates?.length], ["/api/storage", (j) => j && j.local], ["/robots.txt", null]])) {
  const r = p === "/robots.txt" ? { ok: (await fetch(HUB + p).then((x) => x.text(), () => "")).includes("Disallow"), json: 1 } : await get(HUB + p);
  add("hub endpoints", p, up.has("msclassic") ? !!(r.ok && (!check || check(r.json))) : null, !up.has("msclassic") ? "hub not running: cannot tell" : r.ok ? "" : "no answer");
}

// 4) data and settings
const dataRoot = process.env.MSC_DATA_ROOT || join(ROOT, "..", "userdata");   // where your data lives (shared/storage.json can change it)
const local = process.env.LOCALAPPDATA || join(homedir(), ".local", "share");
for (const [suite, app] of [["MSClassicSuite", "hub-user"], ["MSClassicSuite", "nx-portfolio"], ["PersonalSuite", "planner"], ["PersonalSuite", "resume"], ["PersonalSuite", "invoices"], ["PersonalSuite", "splitter"]]) add("user data", `${suite}/${app}`, existsSync(join(dataRoot, suite, app)), "in the user data folder");
try { const sec = JSON.parse(readFileSync(join(ROOT, "shared", "security.json"), "utf8")); add("security", "shared/security.json", sec.enabled !== false, sec.enabled === false ? "guard is OFF" : "guard on"); } catch { add("security", "shared/security.json", false, "missing or unreadable"); }
add("trays", "WinUI tray installed", existsSync(join(local, "Programs", "MSClassicTray", "MSClassicTray.exe")), "run shared/tray/publish.ps1");

// 5) backups (B5): a restore check that passed less than 7 days ago
{
  const { restoreProof } = await import("../msclassic/apps/hub/lib/backup.mjs");
  const p = restoreProof(join(ROOT, "msclassic", "apps", "hub", "data", "logs", "restore-check.json"));
  add("backups", "restore proven in the last 7 days", p.ok, p.days == null ? "no restore check recorded yet (the hub makes one after its first snapshot)" : p.passed ? `${p.days} days old` : "the last restore check FAILED");
}

// 6) response sizes (B3): every budgeted hub route stays under its byte budget (shared/route-budgets.json)
{
  const budgets = JSON.parse(readFileSync(join(ROOT, "shared", "route-budgets.json"), "utf8"));
  for (const [p, max] of Object.entries(budgets)) {
    if (p.startsWith("_")) continue;
    if (!up.has("msclassic")) { add("response size", p, null, "hub not running: cannot tell"); continue; }
    try { const r = await fetch(HUB + p, { signal: AbortSignal.timeout(15000) }); const n = (await r.arrayBuffer()).byteLength; add("response size", p, r.ok && n <= max, `${n} of ${max} bytes`); }
    catch (e) { add("response size", p, false, String(e?.message || e)); }
  }
}

// report
// each check gets a stable id (area-name) and a status: ok, fail, or unknown (could not tell, e.g. a server is off)
const status = (r) => r.ok === null ? "unknown" : r.ok ? "ok" : "fail";
const idOf = (r) => `${r.area}:${r.name}`.toLowerCase().replace(/[^a-z0-9:./-]+/g, "-");
const fails = rows.filter((r) => r.ok === false).length;
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ t: new Date().toISOString(), fails, unknown: rows.filter((r) => r.ok === null).length, checks: rows.map((r) => ({ id: idOf(r), area: r.area, name: r.name, status: status(r), note: r.note })) }, null, 2));
  process.exit(fails ? 1 : 0);
}
const pad = (s, n) => String(s).padEnd(n);
let area = "";
for (const r of rows) { if (r.area !== area) { area = r.area; console.log("\n" + area.toUpperCase()); } console.log(`  ${({ ok: "ok  ", fail: "FAIL", unknown: "??  " })[status(r)]} ${pad(r.name, 58)} ${r.note}`); }
console.log(`\n${fails ? fails + " problem(s). Each FAIL names the file or server: read only that part (see map-web-apps.md)." : "Everything checks out."}`);
process.exit(fails ? 1 : 0);
