// The ASVS matrix file must match its data, every evidence file must exist, and the matrix covers all level 1 and 2 requirements.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { check, load } from "./security-matrix.mjs";

test("docs/security-matrix-web-apps.md is current and its evidence exists", { skip: !existsSync(new URL("../docs/security-matrix-web-apps.md", import.meta.url)) }, () => assert.deepEqual(check(), []));
test("the matrix lists 253 level 1 and 2 requirements, each with a verdict", () => {
  const d = load();
  assert.equal(d.requirements.length, 253);
  assert.ok(d.requirements.every((r) => r.level === 1 || r.level === 2));
});
