// C11 write-route fuzzer: a hub on a free port, run from a temp copy of the code with empty data folders (never the live msclassic.db),
// every write route in docs/openapi.json attacked with type confusion, oversize bodies, __proto__ keys, bad JSON, wrong content type and missing Origin.
// Assertion: never a 5xx, and no stack trace, file path or SQL text in any answer body.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { freePorts } from "./lib/free-port.mjs";
import { build } from "./gen-api.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// routes that act outside the sandbox (stop the hub, run the game extract, fetch other sites, open a folder window): not fuzzed, covered by their own tests
const SKIP = new Set(["post /api/shutdown", "post /api/game/extract", "post /api/classicrank/refresh"]);   // the last one reads a real outside site
const LEAK = /\bat [\w$.<>]+ \(|node:internal|\.mjs:\d+|\b[A-Za-z]:\\|(?<![A-Za-z])[A-Za-z]:[/](?:Users|code|Windows)|[/](?:Users|home)[/]|SQLITE_|no such table|syntax error near|node_modules/;

let tmp = "", base = "", proc = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), "fuzz-"));
  const skip = new Set(["data", "node_modules", "archive", "bin", "obj", ".git", "dist"]);
  const filter = (s) => !skip.has(s.split(/[\\/]/).pop());
  for (const d of ["shared", "apps", "personal", "monoframe", join("msclassic", "apps"), join("msclassic", "docs")]) if (existsSync(join(ROOT, d))) cpSync(join(ROOT, d), join(tmp, d), { recursive: true, filter });
  for (const d of ["knowledge", "workbook", "catalog", "rules", "reference"]) { const from = join(ROOT, "msclassic", "apps", "hub", "data", d); if (existsSync(from)) cpSync(from, join(tmp, "msclassic", "apps", "hub", "data", d), { recursive: true }); }
  const [port] = await freePorts(1);
  base = `http://127.0.0.1:${port}`;
  const env = { ...process.env, MSC_DATA_ROOT: join(tmp, "userdata"), LOCALAPPDATA: join(tmp, "localappdata"), APPDATA: join(tmp, "appdata"), PORT: String(port) };
  const log = openSync(join(tmp, "hub.log"), "a");
  proc = spawn(process.execPath, ["server.mjs"], { cwd: join(tmp, "msclassic", "apps", "hub"), env, stdio: ["ignore", log, log] });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base + "/api/health")).status < 500 || (await fetch(base + "/")).status < 500) return; } catch { /* starting */ } await sleep(300); }
  throw new Error("fuzz hub did not start");
}, { timeout: 60000 });

after(() => { try { proc?.kill(); } catch { /* gone */ } setTimeout(() => { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* temp */ } }, 500).unref(); });

const routes = () => {
  const out = [];
  for (const [p, ms] of Object.entries(JSON.parse(build().json).paths)) for (const [m, o] of Object.entries(ms)) if (m !== "get" && !SKIP.has(`${m} ${p}`)) out.push({ method: m.toUpperCase(), path: p.replace(/\{id\}\(\[0-9a-f\]\{10\}\)/g, "0123456789").replace(/\{[^}]+\}/g, "x"), limit: o["x-max-body-bytes"] || 1048576 });
  return out;
};

const bodies = (limit) => [
  ["null", "null"], ["number", "42"], ["string", '"x"'], ["array", "[1,2,3]"], ["empty object", "{}"], ["empty body", ""],
  ["bad json", "{\"a\":"], ["bad json 2", "{'a':1}"], ["truncated", "{\"items\":[{\"id\":"],
  ["proto key", '{"__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}'],
  ["proto nested", '{"item":{"__proto__":{"p":1}},"rows":[{"__proto__":{"p":1},"constructor":"x"}],"days":[{"constructor":{"prototype":{}}}]}'],
  ["wrong types", '{"item":{"a":1},"id":[1],"ids":"x","rows":"x","days":5,"holdings":null,"profile":{"x":1},"lines":7,"saved":"x","rules":5,"skills":{},"design":"x","maps":"x","limit":"x","host":[],"name":{},"source":9}'],
  ["huge numbers", '{"item":1e999,"id":-1,"limit":99999999999999999999,"days":[{"day":"x","price":1e308}]}'],
  ["deep nesting", "[".repeat(5000) + "]".repeat(5000)],
  ["long strings", JSON.stringify({ item: "A".repeat(100000), name: "B".repeat(100000), rows: [], ids: [] })],
  ["control chars", JSON.stringify({ item: "\u0000\u0001\u202e", name: "'; DROP TABLE items;--", host: "../../etc/passwd" })],
  ["over cap", JSON.stringify({ pad: "x".repeat(limit + 64) })],
];

async function hit(r, label, init) {
  let res;
  try { res = await fetch(base + r.path, { method: r.method, signal: AbortSignal.timeout(20000), ...init }); }
  catch (e) { if (Buffer.byteLength(init.body || "") > r.limit) return; throw new Error(`${r.method} ${r.path} [${label}]: ${e.message} ${e.cause?.code || e.cause?.message || ""}; hub exit ${proc.exitCode}; log: ${(() => { try { return readFileSync(join(tmp, "hub.log"), "utf8").slice(-600); } catch { return ""; } })()}`); }   // a cut connection is the answer to an oversize body
  const text = await res.text();
  assert.ok(res.status < 500, `${r.method} ${r.path} [${label}] answered ${res.status}: ${text.slice(0, 200)}`);
  assert.ok(!LEAK.test(text), `${r.method} ${r.path} [${label}] leaks internals: ${text.slice(0, 200)}`);
}

test("every write route survives hostile bodies, headers and content types", async () => {
  const list = routes();
  assert.ok(list.length > 40, "route list looks too short");
  const origin = { Origin: "http://127.0.0.1:8770" };   // an origin the hub lets write (the extension origin would need a device token)
  for (const r of list) {
    for (const [name, body] of bodies(r.limit)) {
      await hit(r, name, { headers: { "Content-Type": "application/json", ...origin }, body });
      if (name === "null" || name === "proto key") {
        await hit(r, name + " no origin", { headers: { "Content-Type": "application/json" }, body });
        await hit(r, name + " other origin", { headers: { "Content-Type": "application/json", Origin: "https://evil.example" }, body });
        await hit(r, name + " text/plain", { headers: { "Content-Type": "text/plain", ...origin }, body });
        await hit(r, name + " no type", { headers: { ...origin }, body });
        await hit(r, name + " form", { headers: { "Content-Type": "application/x-www-form-urlencoded", ...origin }, body: "a=1&b=2" });
      }
    }
  }
  const health = await fetch(base + "/");
  assert.ok(health.status < 500, "the hub is still answering after the run");
  assert.equal(proc.exitCode, null, "the hub process is still running");
}, { timeout: 600000 });

test("TRACE, DELETE and PATCH are never answered with a body echo or a 5xx", async () => {
  const { request } = await import("node:http");
  const u = new URL(base);
  for (const method of ["TRACE", "DELETE", "PATCH", "PROPFIND"]) {
    const r = await new Promise((ok, no) => { const q = request({ host: u.hostname, port: u.port, method, path: "/api/log", headers: { Origin: "http://127.0.0.1:8770" } }, (res) => { let b = ""; res.on("data", (c) => { b += c; }); res.on("end", () => ok({ status: res.statusCode || 0, b })); }); q.on("error", no); q.end(); });
    assert.ok(r.status < 500, `${method} answered ${r.status}`);
    assert.ok(!/TRACE \/api\/log/.test(r.b), `${method} echoed the request`);
  }
});
