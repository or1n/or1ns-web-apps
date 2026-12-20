// C11 ratchet: every write route on a route table has a body validator, or is on the list below; every write route caps its body at 1 MiB,
// or is on the big-body list. The lists only shrink: a new route must bring a validator and a small cap (or a reason to be listed here).
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "./gen-api.mjs";

const NO_VALIDATOR = new Set(`post /api/buffwatch/arm|post /api/buffwatch/command|post /api/buffwatch/frame|post /api/buffwatch/note|post /api/buffwatch/open|post /api/buffwatch/press|post /api/buffwatch/sendkey|post /api/buffwatch/state|post /api/fix-categories|post /api/game/extract|post /api/game/refused/clear|post /api/icons/meowdb-miss|post /api/icons/resolve|post /api/item-detail|post /api/item-places|post /api/item-stats|post /api/items/relink|post /api/jobs|post /api/jobs/{id}([0-9a-f]{10})|post /api/jobs/{id}([0-9a-f]{10})/retry|post /api/jobs/{id}([0-9a-f]{10})/stop|post /api/ledger/snapshot|post /api/log|post /api/market-snapshot|post /api/meowdb/api-capture|post /api/meowdb/card|post /api/meso-prices|post /api/mesowatch/item|post /api/nx-teach|post /api/overlay/alert|post /api/overlay/live|post /api/sales|post /api/shutdown`.split("|"));
const BIG_BODY = new Set(`post /api/buffwatch/frame|post /api/buffwatch/note|post /api/ext-log|post /api/external-ids|post /api/icons/resolve|post /api/item-places|post /api/item-stats|post /api/items/relink|post /api/jobs/{id}([0-9a-f]{10})|post /api/market-snapshot|post /api/meowdb/api-capture|post /api/meowdb/card|post /api/meso-prices|post /api/mesowatch/item|post /api/nx-teach|post /api/overlay/live|post /api/rules|post /api/sales|post /api/skills`.split("|"));

const writes = () => {
  const out = [];
  for (const [p, ms] of Object.entries(JSON.parse(build().json).paths)) for (const [m, o] of Object.entries(ms)) if (m !== "get") out.push({ key: `${m} ${p}`, hasBody: !!o.requestBody, limit: o["x-max-body-bytes"] });
  return out;
};

test("every write route has a body validator or is on the shrinking allow-list", () => {
  const w = writes();
  const fresh = w.filter((r) => !r.hasBody && !NO_VALIDATOR.has(r.key)).map((r) => r.key);
  assert.deepEqual(fresh, [], "new write routes need a body validator (s.object(...))");
  const stale = [...NO_VALIDATOR].filter((k) => { const r = w.find((x) => x.key === k); return !r || r.hasBody; });
  assert.deepEqual(stale, [], "these now have a validator (or are gone): remove them from NO_VALIDATOR");
});

test("every write route caps its body at 1 MiB unless it is on the big-body list", () => {
  const w = writes();
  assert.deepEqual(w.filter((r) => r.limit > 1048576 && !BIG_BODY.has(r.key)).map((r) => r.key), []);
  assert.deepEqual([...BIG_BODY].filter((k) => { const r = w.find((x) => x.key === k); return !r || r.limit <= 1048576; }), [], "remove from BIG_BODY");
});
