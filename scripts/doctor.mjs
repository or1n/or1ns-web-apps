// One command to see what works and what broke, without reading the code:   node scripts/doctor.mjs   (add --fast to skip the tests)
// Checks: syntax of every script, every test file, the servers and their key endpoints, where user data lives, security settings.
import { readdirSync, statSync, existsSync, readFileSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";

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

// 2) tests
if (!fast) {
  const tests = files.filter((f) => /\.test\.(mjs|js)$/.test(f));
  for (const t of tests) { const r = spawnSync("node", [t], { encoding: "utf8", cwd: dirname(t), timeout: 120000 }); add("tests", relative(ROOT, t), r.status === 0, r.status ? (r.stderr || r.stdout || "").trim().split("\n").slice(-1)[0].slice(0, 120) : ""); }
}

// 3) servers and endpoints
const get = async (url) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(4000) }); return { ok: r.ok, status: r.status, json: await r.json().catch(() => null) }; } catch (e) { return { ok: false, status: 0, error: e.message }; } };
const SERVERS = [["hub", 8770, "/health"], ["potions (in hub)", 8770, "/potions/"], ["nx (in hub)", 8770, "/nx-portfolio/"], ["personal suite", 8780, "/__health"], ["monoframe", 8790, "/__health"]];
for (const [n, port, p] of SERVERS) { const r = await get(`http://127.0.0.1:${port}${p}`); add("servers", `${n} :${port}`, r.status > 0 && r.status < 500, r.status ? "" : "not running (start it from its tray)"); }
const HUB = "http://127.0.0.1:8770";
for (const [p, check] of /** @type {[string, ((j: any) => unknown) | null][]} */ ([["/api/inflation", (j) => j && j.best && j.forecast], ["/api/market-calibration", (j) => j && j.priors], ["/api/scan-plan?scope=scrolls", (j) => j && j.total > 0], ["/api/crate-queue", (j) => j && j.crates?.length], ["/api/storage", (j) => j && j.local], ["/robots.txt", null]])) {
  const r = p === "/robots.txt" ? { ok: (await fetch(HUB + p).then((x) => x.text(), () => "")).includes("Disallow"), json: 1 } : await get(HUB + p);
  add("hub endpoints", p, !!(r.ok && (!check || check(r.json))), r.ok ? "" : "no answer");
}

// 4) data and settings
const dataRoot = process.env.MSC_DATA_ROOT || join(ROOT, "..", "userdata");   // where your data lives (shared/storage.json can change it)
const local = process.env.LOCALAPPDATA || join(homedir(), ".local", "share");
for (const [suite, app] of [["MSClassicSuite", "hub-user"], ["MSClassicSuite", "nx-portfolio"], ["PersonalSuite", "planner"], ["PersonalSuite", "resume"], ["PersonalSuite", "invoices"], ["PersonalSuite", "splitter"]]) add("user data", `${suite}/${app}`, existsSync(join(dataRoot, suite, app)), "in the user data folder");
try { const sec = JSON.parse(readFileSync(join(ROOT, "shared", "security.json"), "utf8")); add("security", "shared/security.json", sec.enabled !== false, sec.enabled === false ? "guard is OFF" : "guard on"); } catch { add("security", "shared/security.json", false, "missing or unreadable"); }
add("trays", "WinUI tray installed", existsSync(join(local, "Programs", "MSClassicTray", "MSClassicTray.exe")), "run shared/tray/publish.ps1");

// report
const pad = (s, n) => String(s).padEnd(n);
let area = "";
for (const r of rows) { if (r.area !== area) { area = r.area; console.log("\n" + area.toUpperCase()); } console.log(`  ${r.ok ? "ok  " : "FAIL"} ${pad(r.name, 58)} ${r.note}`); }
const fails = rows.filter((r) => !r.ok).length;
console.log(`\n${fails ? fails + " problem(s). Each FAIL names the file or server: read only that part (see MAP.md)." : "Everything checks out."}`);
process.exit(fails ? 1 : 0);
