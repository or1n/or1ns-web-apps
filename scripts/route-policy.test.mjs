// C11 ratchet: every write route on a route table has a body validator, or is on the list below; every write route caps its body at 1 MiB,
// or is on the big-body list. The lists only shrink: a new route must bring a validator and a small cap (or a reason to be listed here).
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "./gen-api.mjs";

const NO_VALIDATOR = new Set([]);   // empty: every write route has a validator; a new one must bring its own
// Why each route needs more than 1 MiB (C12 step 7). A route leaves this list when its cap goes to 1 MiB or less (mwatch/frame did: a frame is a few KB).
const BIG_REASON = {
 "post /api/ext-log": "the extension flushes its buffered log lines (up to 100000 lines) in one post",
 "post /api/external-ids": "a full id table of one site (up to 200000 rows) is filed in one post",
 "post /api/item-stats": "up to 2000 parsed item cards with every stat per post",
 "post /api/jobs/{id}([0-9a-f]{10})": "a job's checkpoint and result (scan progress, found rows) are stored as sent",
 "post /api/meowdb/api-capture": "the raw JSON behind a price chart (history for one item, years of days)",
 "post /api/meowdb/card": "the item card page as HTML (up to 4 MiB) that the hub parses itself",
 "post /api/mesowatch/recent": "the world-wide recent listings feed of meso.watch, up to 5000 rows in one batch",
 "post /api/mesowatch/item": "the sold list of one item plus the page JSON it came from",
 "post /api/nx-teach": "a map-change recording's notes: brightness and match scores per frame",
 "post /api/overlay/live": "the overlay design plus its icon as base64 (icon up to 1 MB)",
 "post /api/rules": "all alert rules of every buff in one document",
 "post /api/sales": "up to 50000 sold rows of one item per post",
 "post /invoices/api/state":"all invoices of a profile (up to 5000 with 500 lines each) and the logo",
"post /resume/api/state":"all CVs of a profile (up to 200) with their text",
"post /splitter/api/state":"all events of a profile (up to 200 events with their expenses) and the rates",
"post /planner/api/tasks":"the whole task list of a profile in one post (the page sends it all; 4 MiB)",
"post /planner/api/avatar":"a profile picture as a data URL (picture up to 1.5 MB, base64 is a third bigger)",
 "post /api/nexon/post": "a Nexon news post body (up to 600000 characters, multi-byte)",
 "post /api/catalog": "up to 20000 catalogue items per post (a full re-sync)",
 "post /api/ingest": "one extension scan: up to 20000 listing rows",
 "post /api/classicrank/page": "one ClassicRank page as HTML (up to 16 MiB) that the hub parses itself",
 "post /api/megaphone": "one megaphone line or a pasted block of chat (up to 2 MiB of text)",
 "post /api/price-points": "a list page scan: up to 50000 price points",
 "post /api/appstate": "one saved setting of an app, up to 5 million characters",
 "post /api/prefs": "one saved setting, up to 2 MiB",
 "post /api/mesowatch/list": "the item list of one world, up to 5000 rows with history",
 "post /api/mesowatch/sold": "the sold list of one item, up to 50000 rows"
};
const BIG_BODY = new Set(Object.keys(BIG_REASON));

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
