// Live check: is the running stack healthy right now? Run after every change:  node scripts/live-check.mjs
// It only READS. It uses "localhost" (not 127.0.0.1) so it never counts as the Maple Watch page you may have open, and it never opens
// /maple-watch/timers.html. Checks the hub (health, version, metrics, key API routes, every page), the Personal and Monoframe suites when they
// listen, and that the tray and MWatch processes are running. Exit code 1 when something that should work does not.
import { suitePort } from "../shared/node/suites.mjs";
import { execFileSync } from "node:child_process";
import { request } from "node:http";
import fs from "node:fs";

const HUB = process.env.MSC_HUB_ORIGIN || `http://localhost:${suitePort("msclassic")}`;
const results = [];
const say = (ok, what, extra = "") => { results.push(ok); console.log(`${ok ? "ok  " : "FAIL"} ${what}${extra ? "  " + extra : ""}`); };

async function get(url, ms = 8000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 live-check" } }); return { status: r.status, text: await r.text() }; }
  catch (e) { return { status: 0, text: String(e.message || e) }; } finally { clearTimeout(t); }
}

const procs = (() => { try { return execFileSync("tasklist", ["/fo", "csv", "/nh"], { encoding: "utf8" }).toLowerCase(); } catch { return ""; } })();
for (const [name, label] of [["msclassictray.exe", "MSClassic tray"], ["mwatch.exe", "MWatch"]]) say(procs.includes(`"${name}"`), `${label} is running`);

const health = await get(`${HUB}/__health`);
say(health.status === 200 && /"ok":true/.test(health.text), "hub /__health", health.status === 200 ? "" : `status ${health.status}`);
if (health.status === 200) {
  const v = await get(`${HUB}/api/version`); say(v.status === 200, "hub /api/version", v.status === 200 ? JSON.parse(v.text).node : `status ${v.status}`);
  const m = await get(`${HUB}/metrics`); say(m.status === 200 && /msc_http_requests_total/.test(m.text), "hub /metrics");
  for (const p of ["/api/categories", "/api/items?limit=1", "/api/prices?ids=1", "/api/sources", "/api/buffs", "/api/vitals/state", "/api/log?n=1"]) {
    const r = await get(HUB + p); say(r.status === 200, `hub ${p}`, r.status === 200 ? "" : `status ${r.status}`);
  }
  for (const p of ["/wiki/", "/maple-watch/", "/sin-builder/", "/scroll-lab/", "/compass/", "/nx-portfolio/"]) {
    const r = await get(HUB + p); say(r.status === 200 && r.text.length > 500 && /<title>[^<]+<\/title>/i.test(r.text), `page ${p}`, r.status === 200 ? `${r.text.length} bytes` : `status ${r.status}`);
  }
  const evil = await new Promise((ok) => { const u = new URL(HUB); const q = request({ host: u.hostname, port: u.port, path: "/api/log?n=1", headers: { Host: "evil.example" } }, (r) => { r.resume(); ok(r.statusCode); }); q.on("error", () => ok(0)); q.end(); });
  say(evil === 421, "a foreign Host name is refused (421)", `status ${evil}`);
  const dead = await get(`${HUB}/api/shutdown`); say(dead.status !== 200, "GET /api/shutdown does nothing", `status ${dead.status}`);
}

// every app in shared/apps.json, on its own suite's port, by the machine name "localhost" (timers.html, the live Maple Watch page, is never opened)
const apps = JSON.parse(fs.readFileSync(new URL("../shared/apps.json", import.meta.url), "utf8")).apps;
for (const suite of ["personal", "monoframe"]) {
  const port = JSON.parse(fs.readFileSync(new URL("../shared/apps.json", import.meta.url), "utf8")).suites[suite] && suitePort(suite);
  const h = await get(`http://localhost:${port}/__health`, 3000);
  if (h.status === 0) { console.log(`skip ${suite} (not running on ${port})`); continue; }
  say(h.status === 200, `${suite} /__health`);
  for (const a of apps.filter((x) => x.suite === suite)) {
    const u = new URL(a.url); const r = await get(`http://localhost:${u.port}${u.pathname}`);
    say(r.status === 200 && r.text.length > 500, `${suite} page ${u.pathname}`, r.status === 200 ? `${r.text.length} bytes` : `status ${r.status}`);
  }
}

const failed = results.filter((x) => !x).length;
console.log(failed ? `live check: ${failed} problem(s) of ${results.length}` : `live check: all ${results.length} checks ok`);
process.exit(failed ? 1 : 0);
