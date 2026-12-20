// Browser smoke test (G13). Starts a COPY of the hub with an empty data folder on a spare port, opens each page in headless Edge/Chrome,
// and checks: the page rendered, no browser error reached /api/log, and the basics of accessibility (page language, title, one h1,
// image alt text, named buttons and inputs). It does not touch your real hub or database. Run:  node scripts/e2e.mjs
// This is a basics check, not a full axe audit; an axe run needs the axe-core library vendored (roadmap G13 follow-up).
import { cpSync, existsSync, mkdtempSync, openSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PORT = Number(process.env.E2E_PORT) || 18771;
const PAGES = ["/hub/", "/hub/maple-watch.html", "/sin-builder/", "/scroll-lab/", "/nx-portfolio/"];

function findBrowser() {
  const c = [process.env.E2E_BROWSER, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"];
  const core = "C:/Program Files (x86)/Microsoft/EdgeCore";
  if (existsSync(core)) for (const v of readdirSync(core)) c.push(`${core}/${v}/msedge.exe`);
  return c.find((p) => p && existsSync(p));
}

/** Plain-text accessibility basics on a rendered DOM string. Returns a list of problems. */
export function a11yBasics(dom) {
  const bad = [];
  if (!/<html[^>]*\blang=/i.test(dom)) bad.push("html has no lang");
  if (!/<title>[^<]+<\/title>/i.test(dom)) bad.push("no page title");
  const h1 = (dom.match(/<h1[\s>]/gi) || []).length;
  if (h1 !== 1) bad.push(`${h1} h1 headings (want 1)`);
  for (const m of dom.matchAll(/<img\b[^>]*>/gi)) if (!/\balt=/i.test(m[0])) bad.push("image without alt");
  for (const m of dom.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) if (!/aria-label=|title=/i.test(m[1]) && !m[2].replace(/<[^>]*>/g, "").trim()) bad.push("button without a name");
  for (const m of dom.matchAll(/<input\b([^>]*)>/gi)) {
    const before = dom.slice(0, m.index), wrapped = before.lastIndexOf("<label") > before.lastIndexOf("</label>");   // an input inside a <label> is labelled by it
    if (!wrapped && !/type="?(hidden|submit|button|checkbox|radio)/i.test(m[1]) && !/aria-label=|aria-labelledby=|\bid=|placeholder=/i.test(m[1])) bad.push("input without a label: " + m[0].slice(0, 90));
  }
  return [...new Set(bad)];
}


/** Opens a page in the running browser through the DevTools protocol; returns its rendered HTML and the console/exception errors it raised. */
export async function openPage(dbg, url, settleMs = 3000) {
  const target = await (await fetch(`http://127.0.0.1:${dbg}/json/new?${encodeURIComponent("about:blank")}`, { method: "PUT" })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let id = 0; const waits = new Map(), errors = []; let loaded;
  const loadP = new Promise((ok) => (loaded = ok));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && waits.has(d.id)) { waits.get(d.id)(d.result); waits.delete(d.id); }
    else if (d.method === "Page.loadEventFired") loaded();
    else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
  };
  const call = (method, params = {}) => new Promise((ok) => { const n = ++id; waits.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
  await call("Runtime.enable"); await call("Page.enable");
  await call("Page.navigate", { url });
  await Promise.race([loadP, new Promise((r) => setTimeout(r, 20000))]);
  await new Promise((r) => setTimeout(r, settleMs));   // let the page's scripts draw
  const dom = (await call("Runtime.evaluate", { expression: "document.documentElement.outerHTML" })).result?.value || "";
  ws.close(); await fetch(`http://127.0.0.1:${dbg}/json/close/${target.id}`).catch(() => {});
  return { dom, errors };
}

async function main() {
  const browser = findBrowser();
  if (!browser) { console.log("e2e: no Chrome or Edge found (set E2E_BROWSER)"); process.exit(2); }
  const tmp = mkdtempSync(join(tmpdir(), "e2e-"));
  const skip = new Set(["data", "node_modules", "archive", "bin", "obj", ".git"]);
  cpSync(join(ROOT, "shared"), join(tmp, "shared"), { recursive: true, filter: (s) => !skip.has(s.split(/[\\/]/).pop()) });
  cpSync(join(ROOT, "msclassic", "apps"), join(tmp, "msclassic", "apps"), { recursive: true, filter: (s) => !skip.has(s.split(/[\\/]/).pop()) });
  cpSync(join(ROOT, "msclassic", "docs"), join(tmp, "msclassic", "docs"), { recursive: true });
  const hub = spawn(process.execPath, ["server.mjs"], { cwd: join(tmp, "msclassic", "apps", "hub"), env: { ...process.env, PORT: String(PORT), MSC_DATA_ROOT: join(tmp, "userdata") }, stdio: ["ignore", openSync(join(tmp, "hub.log"), "a"), openSync(join(tmp, "hub.log"), "a")] });
  const base = `http://localhost:${PORT}`;
  let failed = 0;
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(base + "/__health")).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
    const profile = join(tmp, "profile");
    const dbg = PORT + 1;
    const proc = spawn(browser, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${dbg}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://127.0.0.1:${dbg}/json/version`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }
    try {
    for (const page of PAGES) {
      const { dom, errors } = await openPage(dbg, base + page);
      const problems = errors.map((e) => "console error: " + String(e).replace(/\s+/g, " ").slice(0, 260));
      if (dom.length < 2000) problems.push(`page looks empty (${dom.length} bytes)`);
      if (/Uncaught|TypeError|ReferenceError|Something went wrong/.test(dom.replace(/<script[\s\S]*?<\/script>/gi, ""))) problems.push("error text on the page");
      problems.push(...a11yBasics(dom).map((p) => "a11y: " + p));
      console.log(`${problems.length ? "FAIL" : "ok  "} ${page}${problems.length ? "  " + problems.join("; ") : ""}`);
      if (problems.some((p) => !p.startsWith("a11y"))) failed++;   // a11y findings are listed; only broken pages fail the run for now
    }
    // the Personal and Monoframe suites: their pages on the RUNNING servers (read only: the pages are loaded, nothing is submitted)
    const cfg = JSON.parse(readFileSync(join(ROOT, "shared", "apps.json"), "utf8"));
    for (const suite of ["personal", "monoframe"]) {
      const port = cfg.suites[suite].port;
      if (!(await fetch(`http://localhost:${port}/__health`).then((r) => r.ok, () => false))) { console.log(`skip ${suite} (not running on ${port})`); continue; }
      for (const app of cfg.apps.filter((x) => x.suite === suite)) {
        const u = new URL(app.url);
        // a 404 means the running server was started before this app was added: restart it; the page itself cannot be judged
        if ((await fetch(`http://localhost:${u.port}${u.pathname}`).then((r) => r.status, () => 0)) === 404) { console.log(`skip ${suite} ${u.pathname} (the running server does not serve it yet: restart it)`); continue; }
        const { dom, errors } = await openPage(dbg, `http://localhost:${u.port}${u.pathname}`);
        const problems = [...errors.map((e) => "console error: " + String(e).replace(/\s+/g, " ").slice(0, 240)), ...(dom.length < 2000 ? [`page looks empty (${dom.length} bytes)`] : []), ...a11yBasics(dom).map((p) => "a11y: " + p)];
        console.log(`${problems.length ? "FAIL" : "ok  "} ${suite} ${u.pathname}${problems.length ? "  " + problems.join("; ") : ""}`);
        if (problems.some((p) => !p.startsWith("a11y"))) failed++;
      }
    }
    } finally { proc.kill(); }
    const log = await (await fetch(base + "/api/log?level=error&src=browser")).json();
    if (log.lines.length) { failed++; console.log(`FAIL browser errors reached the log (${log.lines.length}):`, log.lines.slice(0, 3).map((l) => l.msg).join(" | ")); }
  } finally { if (failed) { try { console.log("--- hub log (tail) ---", readFileSync(join(tmp, "hub.log"), "utf8").slice(-1500)); } catch { /* none */ }
      try { const d = join(tmp, "msclassic", "apps", "hub", "data", "logs"); for (const n of readdirSync(d).filter((x) => x.endsWith(".log") || x.endsWith(".jsonl")).slice(-1)) console.log("--- " + n + " (errors) ---\n" + readFileSync(join(d, n), "utf8").split("\n").filter((l) => /error/i.test(l)).slice(-6).join("\n").slice(0, 2500)); } catch { /* none */ } } hub.kill(); await new Promise((r) => setTimeout(r, 500)); try { rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ } }
  console.log(failed ? `e2e: ${failed} problem(s)` : "e2e: all pages rendered with no browser errors");
  process.exit(failed ? 1 : 0);
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) await main();
