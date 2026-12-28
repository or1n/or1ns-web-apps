// Extension browser test (X1 point 8). Loads a COPY of the MSClassic Market extension into headless Chrome, with the manifest pointed at a stub
// page on a spare local port (cozy.markets is mapped to it by the browser itself, nothing leaves this PC), then checks: the panel draws and stays
// inside the window, the size slider changes the panel, minimise gives a small square inside the window, the console opens as a drawer inside the
// panel's shadow root, and nothing throws. Run:  node scripts/e2e-extension.mjs   (exit 0 = pass, 2 = no Chrome found or it refused to load the extension)
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { freePorts } from "./lib/free-port.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const EXT = join(ROOT, "msclassic", "apps", "chrome-extensions", "msclassic-market");
const PORT = Number(process.env.E2E_EXT_PORT) || (await freePorts(1))[0];
const browser = [process.env.E2E_BROWSER, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files/Google/Chrome Beta/Application/chrome.exe", "C:/Program Files/Google/Chrome Dev/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe"].find((p) => p && existsSync(p));
if (!browser) { console.log("e2e-extension: no Chrome found (set E2E_BROWSER)"); process.exit(2); }

const tmp = mkdtempSync(join(tmpdir(), "e2e-ext-"));
cpSync(EXT, join(tmp, "ext"), { recursive: true, filter: (s) => !/[\\/](\.git|node_modules)$/.test(s) });
const mf = JSON.parse(readFileSync(join(tmp, "ext", "manifest.json"), "utf8"));
for (const c of mf.content_scripts) c.matches = c.matches.map((m) => m.replace("https://", "http://"));
mf.host_permissions = (mf.host_permissions || []).map((m) => m.replace("https://", "http://"));
writeFileSync(join(tmp, "ext", "manifest.json"), JSON.stringify(mf));

// a moved hub: the copy's default port is a dead one, so the real hub on this PC is never touched, and the stub hub is elsewhere
const [DEAD, HUB_PORT] = await freePorts(2);
mf.host_permissions = mf.host_permissions.map((h) => h.replace(":8770/", `:${DEAD}/`));
writeFileSync(join(tmp, "ext", "manifest.json"), JSON.stringify(mf));
const asked = [];
const hub = createServer((q, r) => {
  asked.push(`${q.method} ${q.url}`);
  const build = q.url === "/api/extension/build";
  r.writeHead(200, { "content-type": build ? "application/json" : "text/html", "access-control-allow-origin": "*" });
  r.end(build ? JSON.stringify({ build: "stub", version: "0" }) : "<!doctype html><html lang=en><title>hub</title><p>hub stub</p></html>");
}).listen(HUB_PORT, "127.0.0.1");

const srv = createServer((q, r) => { r.setHeader("content-type", "text/html"); r.end("<!doctype html><html lang=en><title>stub</title><h1>stub</h1><p>stub page</p></html>"); }).listen(PORT, "127.0.0.1");
// Branded Chrome 137+ ignores --load-extension; the DevTools command Extensions.loadUnpacked (pipe connection plus
// --enable-unsafe-extension-debugging) still loads an unpacked extension, so this works with the installed Chrome, Beta or Edge.
const proc = spawn(browser, ["--headless=new", "--disable-gpu", "--disable-features=HttpsUpgrades,HttpsFirstBalancedModeAutoEnable", "--window-size=1280,900", "--remote-debugging-pipe", "--enable-unsafe-extension-debugging",
  `--user-data-dir=${join(tmp, "profile")}`, `--host-resolver-rules=MAP cozy.markets 127.0.0.1:${PORT}`, "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, extra = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${extra ? "  " + extra : ""}`); };

try {
  let id = 0, buf = ""; const waits = new Map(), errors = []; let session = "";
  proc.stdio[4].on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\0")) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (m.id && waits.has(m.id)) { waits.get(m.id)(m.error ? { error: m.error } : m.result); waits.delete(m.id); }
    else if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); } });
  const send = (method, params = {}, sessionId) => new Promise((ok) => { const n = ++id; waits.set(n, ok); /** @type {import("node:stream").Writable} */ (proc.stdio[3]).write(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }) + "\0"); });
  const call = (method, params = {}) => send(method, params, session);
  const js = async (expr) => (await call("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
  const loaded = await send("Extensions.loadUnpacked", { path: join(tmp, "ext") });
  if (!loaded?.id) { console.log("e2e-extension: skipped, this browser refused Extensions.loadUnpacked: " + JSON.stringify(loaded)); proc.kill(); srv.close(); process.exit(2); }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  session = (await send("Target.attachToTarget", { targetId, flatten: true })).sessionId;
  await call("Runtime.enable"); await call("Page.enable");
  await sleep(4000);   // let the extension finish loading before the page opens
  await call("Page.navigate", { url: `http://127.0.0.1:${HUB_PORT}/wiki/` });
  for (let i = 0; i < 20 && !asked.includes("GET /api/extension/build"); i++) await sleep(500);
  check("a page of a moved hub is looked at", asked.includes("GET /api/extension/build"), asked.join(", ").slice(0, 200));
  await sleep(1500);
  const before = asked.length;
  await call("Page.navigate", { url: "http://cozy.markets/" });
  // wait for the panel (it loads at document_idle after the hub check; allow a few seconds)
  let up = false; for (let i = 0; i < 40 && !up; i++) { await sleep(500); up = await js("!!document.getElementById('msc-panel-host')"); }
  check("panel host is on the page", up);
  if (up) {
    const q = (sel) => `document.getElementById('msc-panel-host').shadowRoot.querySelector(${JSON.stringify(sel)})`;
    const rect = (sel) => js(`(()=>{const e=${q(sel)};if(!e)return null;const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}})()`);
    const inside = (r) => r && r.l >= 0 && r.t >= 0 && r.r <= 1280 && r.b <= 900 && r.w > 0;
    const p1 = await rect(".panel"); check("panel is fully inside the window", inside(p1), JSON.stringify(p1));
    check("no loose console host at the top of the page", !(await js("!!document.documentElement.querySelector(':scope > #msc-banner-host')")));
    await js(`(()=>{const e=${q("#szMount input[type=number]")};e.value=150;e.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(400);
    const p2 = await rect(".panel"); check("size slider widens the panel", p2 && p1 && p2.w > p1.w * 1.3, `${Math.round(p1?.w)} -> ${Math.round(p2?.w)}`);
    check("panel still inside the window at 150 %", inside(p2));
    await js(`(()=>{const e=${q("#szMount input[type=number]")};e.value=100;e.dispatchEvent(new Event('change',{bubbles:true}))})()`); await sleep(300);
    await js(`${q("#min")}.click()`); await sleep(500);
    const sq = await rect(".panel"); check("minimised panel is a small square inside the window", inside(sq) && sq.w <= 44 && sq.h <= 44, JSON.stringify(sq));
    await js(`${q(".mini-icon")}.click()`); await sleep(500);
    const full = await rect(".panel"); check("panel opens again, inside the window", inside(full) && full.w > 200, JSON.stringify(full));
    await js(`${q(".rail .tog")}.click()`); await sleep(600);
    const dr = await js(`(()=>{const h=document.getElementById('msc-panel-host').shadowRoot.getElementById('msc-banner-host');if(!h)return null;const b=h.shadowRoot.getElementById('box').getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom,w:b.width,h:b.height}})()`);
    check("console drawer is inside the panel's shadow root and visible inside the window", inside(dr), JSON.stringify(dr));
  }
  check("the extension's requests go to the moved hub", asked.length > before, asked.slice(before, before + 4).join(", "));
  check("no uncaught errors", errors.length === 0, errors.slice(0, 2).join(" | ").slice(0, 300));
} catch (e) { failed++; console.log("FAIL " + (e?.stack || e)); }
finally { proc.kill(); srv.close(); hub.close(); try { rmSync(tmp, { recursive: true, force: true }); } catch { /* chrome still closing */ } }
console.log(failed ? `e2e-extension: ${failed} problem(s)` : "e2e-extension: all checks passed");
process.exit(failed ? 1 : 0);
