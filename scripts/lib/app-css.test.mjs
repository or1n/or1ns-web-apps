import { test } from "node:test";
import assert from "node:assert/strict";
import { definedClasses, isComponentLike, offendersIn, scanTree } from "./app-css.mjs";
import { fileURLToPath } from "node:url";

test("definedClasses reads selectors, not declarations or comments", () => {
  const css = "/* .old-card {} */ .a-card:hover, .b .c-grid { color: red; background: url(x.png) } @media (x) { .d-btn { top: 0 } }";
  assert.deepEqual(definedClasses(css).sort(), ["a-card", "b", "c-grid", "d-btn"]);
});
test("isComponentLike flags part words but not library classes", () => {
  assert.equal(isComponentLike("sin-card"), true);
  assert.equal(isComponentLike("stat_row"), true);
  assert.equal(isComponentLike("ui-card"), false);
  assert.equal(isComponentLike("page-header"), false);
  assert.equal(isComponentLike("cardinal"), false);
});
test("offendersIn lists only component-like classes", () => {
  assert.deepEqual(offendersIn(".page{} .my-picker{} .ui-btn{}"), ["my-picker"]);
});
test("scanTree runs on the repo", () => {
  const r = scanTree(fileURLToPath(new URL("../..", import.meta.url)));
  assert.ok(Number.isInteger(r.count) && r.count >= 0);
});
