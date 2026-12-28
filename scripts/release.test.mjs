import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nextVersion, retag, recentPassFile, repoFromUrl } from "./release.mjs";
test("skip-check needs a passing check from the last hour", () => {
  const dir = mkdtempSync(join(tmpdir(), "rel-")), f = join(dir, "last-check.json"), now = Date.parse("2026-12-14T12:00:00Z");
  assert.equal(recentPassFile(join(dir, "missing.json"), now), false);
  writeFileSync(f, JSON.stringify({ ok: false, at: "2026-12-14T11:59:00Z" })); assert.equal(recentPassFile(f, now), false);
  writeFileSync(f, JSON.stringify({ ok: true, at: "2026-12-14T10:59:00Z" })); assert.equal(recentPassFile(f, now), false);
  writeFileSync(f, JSON.stringify({ ok: true, at: "2026-12-14T11:30:00Z" })); assert.equal(recentPassFile(f, now), true);
});
test("only a GitHub remote gets releases", () => {
  assert.equal(repoFromUrl("https://github.com/or1n/or1ns-web-shared.git"), "or1n/or1ns-web-shared");
  assert.equal(repoFromUrl("git@github.com:or1n/x"), "or1n/x");
  assert.equal(repoFromUrl("https://example.com/a/b.git"), null);
});
test("versions go up", () => { assert.equal(nextVersion("1.0.9"), "1.0.10"); assert.equal(nextVersion("1.4.2", "minor"), "1.5.0"); assert.equal(nextVersion("", "major"), "1.0.0"); });
test("only local tags change", () => {
  assert.equal(retag('<script src="js/a.mjs?v=3"></script><link href="https://x.com/a.css?v=2">', "1.2.0"), '<script src="js/a.mjs?v=1.2.0"></script><link href="https://x.com/a.css?v=2">');
});
