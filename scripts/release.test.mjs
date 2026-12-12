import { test } from "node:test";
import assert from "node:assert/strict";
import { nextVersion, retag } from "./release.mjs";
test("versions go up", () => { assert.equal(nextVersion("1.0.9"), "1.0.10"); assert.equal(nextVersion("1.4.2", "minor"), "1.5.0"); assert.equal(nextVersion("", "major"), "1.0.0"); });
test("only local tags change", () => {
  assert.equal(retag('<script src="js/a.mjs?v=3"></script><link href="https://x.com/a.css?v=2">', "1.2.0"), '<script src="js/a.mjs?v=1.2.0"></script><link href="https://x.com/a.css?v=2">');
});
