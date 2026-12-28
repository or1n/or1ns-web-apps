// Live smoke test of the hub's data routes (reads only; the export route builds a backup file, as the Backup tile does).
// Run:  node scripts/live-smoke.mjs [--export]   Output: one line per route with status and time; exit 1 on a failure.
import { suitePort } from "../shared/node/suites.mjs";
const HUB = process.env.MSC_HUB_ORIGIN || `http://localhost:${suitePort("msclassic")}`;
let bad = 0;
const t = async (name, path, ok = (r) => r.status === 200, init) => {
  const t0 = performance.now();
  try { const r = await fetch(HUB + path, init), txt = await r.text(), ms = Math.round(performance.now() - t0), pass = ok({ status: r.status, text: txt, headers: r.headers });
    console.log(`${pass ? "ok  " : "FAIL"} ${name}  ${r.status}  ${ms} ms  ${txt.length} bytes`); if (!pass) bad++; return { r, txt, ms }; }
  catch (e) { console.log(`FAIL ${name}  ${e.message}`); bad++; return null; }
};
for (const a of ["sin-builder", "scroll-lab", "market"]) await t(`prefs doc ${a}`, `/api/prefs/doc/${a}`, (r) => r.status === 200 && "updated_at" in JSON.parse(r.text));
await t("prefs unknown app", "/api/prefs/doc/nope", (r) => r.status === 404);
await t("prefs bad profile", "/api/prefs/doc/market?profile=Bad%20Name", (r) => r.status === 400);
await t("source-state cozy.markets", "/api/source-state?source=cozy.markets", (r) => r.status === 200 && "ok_now" in JSON.parse(r.text));
await t("source-state missing", "/api/source-state", (r) => r.status === 400);
for (const s of ["cozy.markets", "meso.watch", "nexon"]) await t(`need ${s}`, `/api/need?site=${s}`);
await t("need marks prices", "/api/need?site=cozy.markets&marks=1&ds=prices");
await t("map-time", "/api/watch/map-time?profile=default", (r) => r.status === 200 && Array.isArray(JSON.parse(r.text).maps));
await t("export status", "/api/export/status");
if (process.argv.includes("--export")) {
  // hub blocking time: ping /__health every 100 ms while the export runs
  let worst = 0, stop = false;
  const ping = (async () => { while (!stop) { const t0 = performance.now(); await fetch(HUB + "/__health").catch(() => {}); worst = Math.max(worst, performance.now() - t0); await new Promise((r) => setTimeout(r, 100)); } })();
  const e = await t("export create+download", "/api/export", (r) => r.status === 200 && r.text.length > 0);
  stop = true; await ping; console.log(`     hub worst /__health latency during export: ${Math.round(worst)} ms`);
  if (e) { await t("export verify", "/api/export/verify", (r) => r.status === 200 && JSON.parse(r.text).ok === true, { method: "POST" }); }
}
process.exit(bad ? 1 : 0);
