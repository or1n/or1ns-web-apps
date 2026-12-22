// Contract between the hub and the MWatch Windows app: every route HubClient.cs calls exists in the hub, and the C# models name the
// fields the hub sends (fixture scripts/fixtures/mwatch-state.json is what the Maple Watch page posts and the hub relays).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL("../" + p, import.meta.url));
const cs = (f) => readFileSync(at("msclassic/apps/mwatch/MWatch/Services/" + f), "utf8");
const hub = readFileSync(at("msclassic/apps/hub/routes-data.mjs"), "utf8") + readFileSync(at("msclassic/apps/maple-watch/routes-watch-sessions.mjs"), "utf8") + readFileSync(at("msclassic/apps/maple-watch/routes-hotkeys.mjs"), "utf8") + readFileSync(at("msclassic/apps/maple-watch/routes-live.mjs"), "utf8");
const camel = (s) => s[0].toLowerCase() + s.slice(1);

test("every route HubClient.cs calls is served by the hub, under the new name", () => {
  const calls = [...cs("HubClient.cs").matchAll(/"(api\/[a-z/]+)(?:\?[^"]*)?"/g)].map((m) => "/" + m[1]);
  assert.ok(calls.length >= 4, "HubClient calls hub routes");
  for (const c of calls) {
    assert.ok(!/buffwatch/i.test(c), c + " still has the old name");
    assert.ok(hub.includes(`"${c}"`), c + " is not a hub route");
  }
});

test("C# models match the state fixture (names and nesting)", () => {
  const models = cs("Models.cs"), fx = JSON.parse(readFileSync(at("scripts/fixtures/mwatch-state.json"), "utf8"));
  const fields = (rec) => {
    const m = models.match(new RegExp(`record ${rec}\\(([^;]*)\\);`));
    assert.ok(m, rec + " exists");
    return m[1].split(/,(?![^<]*>)/).map((p) => camel(p.split("=")[0].trim().split(/\s+/).slice(-1)[0]));
  };
  const check = (rec, obj) => { for (const f of fields(rec)) assert.ok(f in obj, `${rec}.${f} missing in fixture`); for (const k of Object.keys(obj)) assert.ok(fields(rec).includes(k), `fixture key ${k} not in ${rec}`); };
  check("PageState", fx); check("BuffInfo", fx.buffs[0]); check("RecInfo", fx.rec); check("ReviewInfo", fx.review); check("RecConfig", fx.cfg); check("ArmInfo", fx.arm);
});

test("the old route names stay only as the one alias in server.mjs", () => {
  const server = readFileSync(at("msclassic/apps/hub/server.mjs"), "utf8");
  assert.ok(server.includes('"/api/buffwatch/"'), "alias present (removable one release after MWatch is reinstalled)");
  assert.ok(!/buffwatch/i.test(hub), "the hub only knows /api/mwatch");
});
