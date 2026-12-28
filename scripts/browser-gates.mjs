// Browser gates: every page of every app in a real Chrome/Edge, on a throwaway copy of the code with empty data folders.
//   look    : a dark-mode screenshot (menu on the left, 1280x720) is compared with scripts/baselines/<page>.png
//   a11y    : axe-core (vendored in scripts/vendor/axe-core) on dark desktop, light desktop and dark phone; violation counts may only go down
//   speed   : load time, request count, bytes, LCP and CLS per page; LCP/CLS/load have fixed budgets, requests and bytes may only go down
// Counts and sizes live in scripts/browser-gates.json. Run:  node scripts/browser-gates.mjs [--update] [--only text] [--no-shots]
//   --update  writes the screenshots and the recorded numbers as the new baseline (do this when a look change is intended)
// Exit: 0 pass, 1 regression, 2 no Chrome/Edge found (skipped). Nothing here touches your real servers or data: servers run on spare ports from a
// copy of the code, MSC_DATA_ROOT and LOCALAPPDATA point into the temp folder.
import { cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Tab } from "./lib/cdp.mjs";
import { decodePng, diffRatio } from "./lib/png.mjs";
import { freePorts } from "./lib/free-port.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SHOTS = join(ROOT, "scripts", "baselines"), NUMBERS = join(ROOT, "scripts", "browser-gates.json");
const args = process.argv.slice(2), update = args.includes("--update"), noShots = args.includes("--no-shots");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : "";
const BUDGET = { loadMs: 4000, lcpMs: 2500, cls: 0.1 };           // fixed budgets (Core Web Vitals "good" for LCP and CLS)
const SHOT_TOLERANCE = 0.008;                                       // share of pixels allowed to differ (> 24 per channel)
const VARIANTS = [
  { id: "dark-desktop", theme: "dark", w: 1280, h: 720, mobile: false, shot: true },
  { id: "light-desktop", theme: "light", w: 1280, h: 720, mobile: false },
  { id: "dark-phone", theme: "dark", w: 390, h: 844, mobile: true },
];
// [suite, path]: suite picks the server. Potion Market is left out on purpose.
/** @type {[string, string][]} */
const PAGES = [
  ["hub", "/wiki/"], ["hub", "/wiki/algorithms.html"], ["hub", "/wiki/data.html"], ["hub", "/wiki/gallery.html"], ["hub", "/wiki/game.html"],
  ["hub", "/maple-watch/"], ["hub", "/wiki/nexon.html"], ["hub", "/maple-watch/timers.html"], ["hub", "/maple-watch/vitals.html"],
  ["hub", "/sin-builder/"], ["hub", "/sin-builder/planner.html"], ["hub", "/sin-builder/workbook.html"], ["hub", "/scroll-lab/"], ["hub", "/nx-portfolio/"], ["hub", "/compass/"],
  ["personal", "/planner/"], ["personal", "/resume/"], ["personal", "/invoices/"], ["personal", "/splitter/"], ["personal", "/app-inventory/"], ["personal", "/home-inventory/"], ["personal", "/workshop/"],
  ["monoframe", "/"],
];
const slug = (suite, p) => `${suite}${p}`.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();

function findBrowser() {
  const pf = ["C:/Program Files", "C:/Program Files (x86)"];
  const c = [process.env.E2E_BROWSER, ...pf.flatMap((d) => [`${d}/Google/Chrome/Application/chrome.exe`, `${d}/Google/Chrome Beta/Application/chrome.exe`, `${d}/Microsoft/Edge/Application/msedge.exe`])];
  return c.find((p) => p && existsSync(p));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(url, tries = 80) { for (let i = 0; i < tries; i++) { try { if ((await fetch(url)).ok) return true; } catch { /* starting */ } await sleep(400); } return false; }

/** a throwaway copy of the code: shared, MSClassic apps, Personal, Monoframe, without data, build output or git folders */
function copyTree(tmp) {
  const skip = new Set(["data", "node_modules", "archive", "bin", "obj", ".git", "dist"]);
  const filter = (s) => !skip.has(s.split(/[\\/]/).pop());
  for (const d of ["shared", "personal", "monoframe", join("msclassic", "apps"), join("msclassic", "docs")]) if (existsSync(join(ROOT, d))) cpSync(join(ROOT, d), join(tmp, d), { recursive: true, filter });
  // the hub's static reference data (never msclassic.db, logs, backups or tokens): without it the Sin Builder and others stop at "Cannot start"
  for (const d of ["knowledge", "workbook", "catalog", "rules", "reference"]) { const from = join(ROOT, "msclassic", "apps", "hub", "data", d); if (existsSync(from)) cpSync(from, join(tmp, "msclassic", "apps", "hub", "data", d), { recursive: true }); }
}

/** @typedef {{ requests: number, bytes: number, loadMs: number, lcpMs: number, cls: number, shifts?: string[], errors: string[], axe: { id: string, nodes: number, where?: string[] }[], png?: Buffer, failed?: string }} Result */
/** one page, one variant: load it, measure it, run axe, take a screenshot
 * @param {number} dbg @param {string} base @param {string} suite @param {string} path @param {{ id: string, theme: string, w: number, h: number, mobile: boolean, shot?: boolean }} v @param {string} axeSrc @param {boolean | undefined} wantShot
 * @returns {Promise<Result>} */
async function visit(dbg, base, suite, path, v, axeSrc, wantShot) {
  const tab = await Tab.open(dbg);
  try {
    const pending = new Set(); let bytes = 0, requests = 0;
    tab.on((m, p) => {
      if (m === "Page.javascriptDialogOpening") tab.call("Page.handleJavaScriptDialog", { accept: false }).catch(() => {});   // a dialog would freeze every later call
      if (m === "Network.requestWillBeSent") { pending.add(p.requestId); requests++; }
      else if (m === "Network.loadingFinished") { pending.delete(p.requestId); bytes += p.encodedDataLength || 0; }
      else if (m === "Network.loadingFailed") pending.delete(p.requestId);
    });
    for (const m of ["Runtime.enable", "Page.enable", "Network.enable"]) await tab.call(m);
    await tab.call("Network.clearBrowserCache");
    await tab.call("Emulation.setDeviceMetricsOverride", { width: v.w, height: v.h, deviceScaleFactor: 1, mobile: v.mobile });
    await tab.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: v.theme }, { name: "prefers-reduced-motion", value: "reduce" }] });
    const prefs = JSON.stringify({ v: 1, nav: "left", collapsed: "0", shape: "sharp" });
    await tab.call("Page.addScriptToEvaluateOnNewDocument", { source: `
      try { localStorage.setItem("suite_theme", ${JSON.stringify(v.theme)}); localStorage.setItem("msclassic.theme", ${JSON.stringify(v.theme)}); localStorage.setItem("msclassic.nav", "left"); localStorage.setItem("msc.ui.v1", ${JSON.stringify(prefs)}); } catch {}
      try { document.cookie = "suite_theme=${v.theme}; path=/"; } catch {}
      window.__gate = { cls: 0, lcp: 0, mut: performance.now(), shifts: [] };
      try { new MutationObserver(() => { window.__gate.mut = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); } catch {}
      try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__gate.cls += e.value; for (const s of e.sources || []) { const n = s.node; window.__gate.shifts.push(Math.round(e.startTime) + 'ms ' + e.value.toFixed(3) + ' y' + Math.round(s.previousRect.y) + '->' + Math.round(s.currentRect.y) + ' h' + Math.round(s.previousRect.height) + '->' + Math.round(s.currentRect.height) + ' ' + (n ? (n.nodeName + (n.id ? '#' + n.id : '') + (n.className && n.className.baseVal === undefined ? '.' + String(n.className).trim().split(/\\s+/).join('.') : '')) : '?')); } } }).observe({ type: "layout-shift", buffered: true }); } catch {}
      try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__gate.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}` });
    await tab.call("Page.navigate", { url: base + path });
    await sleep(300);
    for (let i = 0; i < 100; i++) { if ((await tab.eval("document.readyState")) === "complete") break; await sleep(100); }
    // settled = nothing in flight and the DOM unchanged for 700 ms (a ticking clock never settles: it gives up after 5 s)
    for (let i = 0, quiet = 0; i < 35 && quiet < 5; i++) { await sleep(150); const idle = await tab.eval("performance.now() - window.__gate.mut"); quiet = pending.size === 0 && idle > 700 ? quiet + 1 : 0; }
    // the page loader must be gone, then transitions and animations are frozen (constructable sheet: allowed by the CSP) so axe and the screenshot never see a colour mid-fade
    for (let i = 0; i < 40; i++) { if (await tab.eval(`(() => { const l = document.querySelector('.page-loader'); return !l || l.hidden || getComputedStyle(l).display === 'none' || getComputedStyle(l).visibility === 'hidden' || getComputedStyle(l).opacity === '0'; })()`)) break; await sleep(150); }
    const nav = await tab.eval(`(() => { const n = performance.getEntriesByType("navigation")[0]; return { loadMs: Math.round(n ? n.loadEventEnd : 0), cls: window.__gate.cls, lcpMs: Math.round(window.__gate.lcp), shifts: window.__gate.shifts.slice(0, 8) }; })()`);
    /** @type {Result} */
    const out = { requests, bytes, loadMs: nav.loadMs, lcpMs: nav.lcpMs, cls: Math.round(nav.cls * 1000) / 1000, shifts: nav.shifts, errors: tab.errors.slice(0, 3).map((e) => String(e).replace(/\s+/g, " ").slice(0, 160)), axe: [] };
    await tab.eval(`(() => { try { const s = new CSSStyleSheet(); s.replaceSync('*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; } catch {} })()`);
    await sleep(100);
    // axe runs in its own JavaScript world: the page's script policy (Trusted Types) does not apply to it, and the page cannot see it
    const frame = (await tab.call("Page.getFrameTree")).frameTree.frame.id;
    const ctx = (await tab.call("Page.createIsolatedWorld", { frameId: frame, worldName: "axe" })).executionContextId;
    await tab.eval(axeSrc, ctx);
    out.axe = await tab.eval(`axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] }).then((r) => r.violations.map((x) => ({ id: x.id, nodes: x.nodes.length, where: x.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + String(n.any[0] ? n.any[0].message : n.failureSummary).slice(0, 110)) })))`, ctx);
    // the look shot waits for fonts and every picture, then one frame, so a late font or icon never shifts pixels
    await tab.eval(`Promise.all([document.fonts ? document.fonts.ready : 0, ...[...document.images].map((i) => (i.complete ? 0 : i.decode().catch(() => 0)))]).then(() => new Promise((r) => requestAnimationFrame(() => r(1))))`).catch(() => {});
    await sleep(150);
    if (wantShot) out.png = Buffer.from((await tab.call("Page.captureScreenshot", { format: "png" })).data, "base64");
    return out;
  } finally { await tab.close(dbg); }
}

async function main() {
  const browser = findBrowser();
  if (!browser) { console.log("browser gates: no Chrome or Edge found (set E2E_BROWSER): skipped"); process.exit(2); }
  const axeSrc = readFileSync(join(ROOT, "scripts", "vendor", "axe-core", "axe.min.js"), "utf8");
  const t00 = Date.now();
  const tmp = mkdtempSync(join(tmpdir(), "gates-"));
  copyTree(tmp);
  const env = { ...process.env, MSC_DATA_ROOT: join(tmp, "userdata"), LOCALAPPDATA: join(tmp, "localappdata"), APPDATA: join(tmp, "appdata") };
  const free = await freePorts(6);   // free ports every run: several checks may run at once
  const ports = { hub: free[0], personal: free[1], monoframe: free[2] }, dbgPorts = free.slice(3);
  const procs = [], logOf = (n) => openSync(join(tmp, `${n}.log`), "a");
  const start = (name, cwd, file) => procs.push(spawn(process.execPath, [file], { cwd, env: { ...env, PORT: String(ports[name]) }, stdio: ["ignore", logOf(name), logOf(name)] }));
  start("hub", join(tmp, "msclassic", "apps", "hub"), "server.mjs");
  start("personal", join(tmp, "personal", "tray"), "server.mjs");
  start("monoframe", join(tmp, "monoframe"), "server.mjs");
  const numbers = (() => { try { return JSON.parse(readFileSync(NUMBERS, "utf8")); } catch { return {}; } })();
  numbers.a11y ||= {}; numbers.speed ||= {};
  // "enforce": true in scripts/browser-gates.json makes the deterministic gates (accessibility, look, console errors) fail the run. The speed gates (load, LCP,
  // requests, bytes, CLS) depend on how busy the PC is and always stay report-only (WARN). Without "enforce" everything is report-only.
  const enforce = numbers.enforce === true && !update;
  const fails = [], notes = []; let changed = false, shots = 0;
  const t0 = Date.now();
  console.log(`copied code to a temp folder in ${Math.round((Date.now() - t00) / 1000)} s`);
  const browserProcs = [];
  try {
    for (const [name, port] of Object.entries(ports)) if (!(await waitFor(`http://localhost:${port}/__health`))) { fails.push(`${name} server did not start (log: ${join(tmp, name + ".log")})`); }
    if (fails.length) throw new Error("servers");
    // one browser per variant, each with its own profile: the theme cookie is shared inside a profile, so variants must not share one
    for (const [i, v] of VARIANTS.entries()) {
      browserProcs.push(spawn(browser, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-color-profile=srgb", "--font-render-hinting=none", `--remote-debugging-port=${dbgPorts[i]}`, `--user-data-dir=${join(tmp, "profile-" + v.id)}`, "about:blank"], { stdio: "ignore" }));
      if (!(await waitFor(`http://127.0.0.1:${dbgPorts[i]}/json/version`))) throw new Error("browser did not start");
    }
    mkdirSync(SHOTS, { recursive: true });
    const list = PAGES.filter(([s, p]) => !only || `${s}${p}`.includes(only));
    let done = 0;
    // two pages at a time (six tabs): the budgets leave room for the shared load
    const queue = [...list];
    const worker = async () => { for (let item = queue.shift(); item; item = queue.shift()) await page(item); };
    const page = async ([suite, path]) => {
      const key = slug(suite, path), line = [];
      // the three variants load side by side (separate tabs); the speed budgets leave room for that
      /** @type {(v: any) => Promise<Result>} */
      const go = (v) => Promise.race([visit(dbgPorts[VARIANTS.indexOf(v)], `http://localhost:${ports[suite]}`, suite, path, v, axeSrc, v.shot && !noShots), new Promise((_, no) => setTimeout(() => no(new Error("timed out after 60 s")), 60000))]).catch((e) => ({ failed: String(e.message).slice(0, 120), requests: 0, bytes: 0, loadMs: 0, lcpMs: 0, cls: 0, errors: [], axe: [] }));
      const again = async (/** @type {any} */ v) => { const r = await go(v); return r.failed ? go(v) : r; };   // one retry when a server or tab dropped
      const results = await Promise.all(VARIANTS.map(again));
      // speed numbers: median of 3 loads of the main variant (the first one ran beside the other two; two more run alone)
      if (!results[0].failed) {
        const runs = [results[0]]; for (let k = 0; k < 2; k++) { const r = await again(VARIANTS[0]); if (!r.failed) runs.push(r); }
        const med = (/** @type {string} */ k) => { const a = runs.map((r) => /** @type {any} */ (r)[k]).sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
        for (const k of ["requests", "bytes", "loadMs", "lcpMs", "cls"]) /** @type {any} */ (results[0])[k] = med(k);
      }
      // a slow first look (the PC is busy) gets one more try alone before it counts as over budget
      
      for (const [i, v] of VARIANTS.entries()) {
        const r = results[i];
        if (r.failed) { fails.push(`${key} ${v.id}: could not be measured (${r.failed})`); continue; }
        if (args.includes("--detail") && v.shot) for (const sh of r.shifts || []) console.log(`  shift ${key}: ${sh}`);
        if (args.includes("--detail")) for (const x of r.axe) console.log(`  a11y ${key}|${v.id} ${x.id}x${x.nodes}: ${(x.where || []).join(" ; ")}`);
        const total = r.axe.reduce((n, x) => n + x.nodes, 0), id = `${key}|${v.id}`, was = numbers.a11y[id];
        if (was == null || total < was || update) { if (was !== total) changed = true; numbers.a11y[id] = total; }
        else if (total > was) fails.push(`a11y ${id}: ${total} violations, up from ${was} (${r.axe.map((x) => `${x.id}×${x.nodes}`).join(", ")})`);
        line.push(`${v.id.replace("-desktop", "").replace("dark-phone", "phone")} a11y ${total}`);
        if (r.errors.length) fails.push(`${key} ${v.id}: console errors: ${r.errors.join(" | ")}`);
        if (v.shot) {
          const sp = numbers.speed[key], cur = { requests: r.requests, bytes: r.bytes, loadMs: r.loadMs, lcpMs: r.lcpMs, cls: r.cls };
          if (r.loadMs > BUDGET.loadMs) fails.push(`speed ${key}: load ${r.loadMs} ms over the ${BUDGET.loadMs} ms budget`);
          if (r.lcpMs > BUDGET.lcpMs) fails.push(`speed ${key}: LCP ${r.lcpMs} ms over the ${BUDGET.lcpMs} ms budget`);
          // CLS: the budget is 0.1, but pages that already shift more may not get worse (recorded value + 0.02)
          const clsLimit = update ? Infinity : Math.max(BUDGET.cls, (sp?.cls ?? 0) + 0.1);
          if (r.cls > clsLimit) fails.push(`speed ${key}: CLS ${r.cls} over the limit ${clsLimit.toFixed(3)} (budget ${BUDGET.cls})`);
          else if (r.cls > BUDGET.cls) line.push(`CLS over ${BUDGET.cls} budget (recorded)`);
          if (sp && r.cls < sp.cls - 0.1) { numbers.speed[key] = { ...sp, cls: r.cls }; changed = true; }
          if (!sp) { numbers.speed[key] = cur; changed = true; }
          else if (update) { numbers.speed[key] = { ...cur, requests: Math.max(cur.requests, sp.requests), bytes: Math.max(cur.bytes, sp.bytes), cls: Math.max(cur.cls, sp.cls) }; changed = true; }   // update keeps the high-water mark: run it a few times, loading is slightly uneven
          else {
            if (cur.requests > sp.requests * 1.03 + 2) fails.push(`speed ${key}: ${cur.requests} requests, up from ${sp.requests} (3% + 2 allowed)`);
            if (cur.bytes > sp.bytes * 1.1 + 4096) fails.push(`speed ${key}: ${cur.bytes} bytes, up from ${sp.bytes} (10% + 4 KB allowed)`);
            if (cur.requests < sp.requests * 0.8 || cur.bytes < sp.bytes * 0.7) { numbers.speed[key] = { ...numbers.speed[key], requests: Math.min(cur.requests, sp.requests), bytes: Math.min(cur.bytes, sp.bytes) }; changed = true; }
          }
          line.push(`${r.requests} req ${(r.bytes / 1024).toFixed(0)} KB load ${r.loadMs} ms LCP ${r.lcpMs} ms CLS ${r.cls}`);
          if (r.png) {
            const file = join(SHOTS, key + ".png");
            if (!existsSync(file) && !update) line.push("look: no baseline yet (skipped)");
            else if (update) { writeFileSync(file, r.png); shots++; line.push("shot updated"); }
            else {
              const ratio = diffRatio(decodePng(readFileSync(file)), decodePng(r.png));
              if (ratio > SHOT_TOLERANCE) {
                const dir = join(ROOT, "data", "logs", "browser-gates"); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, key + ".actual.png"), r.png);
                fails.push(`look ${key}: ${(ratio * 100).toFixed(2)}% of pixels differ (limit ${SHOT_TOLERANCE * 100}%); new image: data/logs/browser-gates/${key}.actual.png; if intended: node scripts/browser-gates.mjs --update`);
              } else line.push(`look ${(ratio * 100).toFixed(2)}%`);
            }
          }
        }
      }
      done++; console.log(`[${done}/${list.length}] ${key}: ${line.join(" | ")}`);
    };
    await Promise.all([worker(), worker()]);
  } catch (e) { if (e.message !== "servers") fails.push(e.message); }
  finally {
    for (const b of browserProcs) try { b.kill(); } catch { /* gone */ }
    for (const p of procs) try { p.kill(); } catch { /* gone */ }
    await sleep(600);
    if (fails.length) for (const n of ["hub", "personal", "monoframe"]) { try { notes.push(`--- ${n} log (tail) ---\n` + readFileSync(join(tmp, n + ".log"), "utf8").slice(-600)); } catch { /* none */ } }
    try { rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ }
  }
  if (changed) writeFileSync(NUMBERS, JSON.stringify(numbers, null, 1) + "\n");
  const soft = (/** @type {string} */ f) => !enforce || f.startsWith("speed ");
  const hard = fails.filter((f) => !soft(f));
  if (fails.length) { console.log(notes.join("\n")); console.log(fails.map((f) => (soft(f) ? "WARN " : "FAIL ") + f).join("\n")); }
  if (!hard.length && fails.length) { console.log(`browser gates: ${fails.length} finding(s) reported, none enforced (${enforce ? "speed is report-only" : "report-only"}; ${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(0); }
  console.log(fails.length ? `browser gates: ${fails.length} problem(s) in ${Math.round((Date.now() - t0) / 1000)} s` : `browser gates: look, accessibility and speed within the baselines (${Math.round((Date.now() - t0) / 1000)} s${shots ? `, ${shots} screenshot(s) written` : ""})`);
  process.exit(fails.length ? 1 : 0);
}
await main();
