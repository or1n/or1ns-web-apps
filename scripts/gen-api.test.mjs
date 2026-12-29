import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "./gen-api.mjs";

test("docs/openapi.json and docs/api-route-table-web-apps.md match the route tables (run node scripts/gen-api.mjs)", { skip: !existsSync(new URL("../docs/api-route-table-web-apps.md", import.meta.url)) }, () => {
  const { json, md } = build();
  const norm = (s) => s.replace(/\r\n/g, "\n");
  assert.equal(norm(readFileSync(new URL("../docs/openapi.json", import.meta.url), "utf8")), json);
  assert.equal(norm(readFileSync(new URL("../docs/api-route-table-web-apps.md", import.meta.url), "utf8")), md);
});
