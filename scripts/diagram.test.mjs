import { test } from "node:test";
import assert from "node:assert/strict";
import { lintSvg } from "./diagram-lint.mjs";
import { buildSvg } from "./diagram-build.mjs";

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#000"/>${body}</svg>`;
const box = (x, y) => `<rect x="${x}" y="${y}" width="100" height="60"/>`;
const label = (x, y) => `<rect data-role="label" x="${x}" y="${y}" width="50" height="16"/><text x="${x + 25}" y="${y + 12}" text-anchor="middle" font-size="11">ab</text>`;
const rules = (s) => lintSvg(s).errors.map((e) => e.rule);

test("label touching or within 4 px of a box is an error", () => {
  assert.ok(rules(svg(box(10, 10) + label(112, 20))).includes("label-near-box"));
  assert.ok(!rules(svg(box(10, 10) + label(130, 20))).includes("label-near-box"));
});
test("labels stacked closer than their height are an error", () => {
  assert.ok(rules(svg(label(200, 100) + label(205, 110))).includes("label-stacked"));
  assert.ok(!rules(svg(label(200, 100) + label(200, 140))).includes("label-stacked"));
});
test("arrowheads on top of each other are an error", () => {
  const p = (y) => `<path d="M10 ${y}L100 ${y}" marker-end="url(#a)"/>`;
  assert.ok(rules(svg(p(50) + p(53))).includes("arrow-overlap"));
  assert.ok(!rules(svg(p(50) + p(80))).includes("arrow-overlap"));
});
test("builder searches rows to remove crossings and keeps labels clear", () => {
  const n = (id, row) => ({ id, title: id, row, lines: ["x"] });
  const spec = { title: "t", columns: [{ nodes: [n("a", 0), n("b", 1)] }, { nodes: [n("c", 0), n("d", 1)] }], edges: [{ from: "a", to: "d", label: "go" }, { from: "b", to: "c", label: "back" }] };
  const out = lintSvg(buildSvg(spec));
  assert.equal(out.errors.length, 0);
  assert.equal(out.warnings.filter((w) => w.rule === "crossing").length, 0);
});
