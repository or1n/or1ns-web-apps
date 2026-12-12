import { test } from "node:test";
import assert from "node:assert/strict";
import { scanText } from "./secret-scan.mjs";

const fake = (p, n) => p + "A".repeat(n);

test("finds tokens and keys", () => {
  assert.equal(scanText(`const t = "${fake("ghp_", 36)}";`)[0].rule, "GitHub token");
  assert.equal(scanText(fake("AKIA", 16))[0].rule, "AWS access key");
  assert.equal(scanText("-----BEGIN RSA PRIVATE KEY-----")[0].rule, "Private key");
  assert.equal(scanText(`password: "hunter2hunter2x"`).length, 1);
});

test("leaves normal code and allowed lines alone", () => {
  assert.equal(scanText("const password = input.value;").length, 0);
  assert.equal(scanText(`${fake("ghp_", 36)} // secret-scan:allow`).length, 0);
});
