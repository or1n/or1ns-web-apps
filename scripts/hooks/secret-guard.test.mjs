import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkStaged, checkPush } from "./secret-guard.mjs";

const fake = "ghp_" + "a1".repeat(20);   // built here so no token-shaped text sits in the file

test("a token or a .env file is stopped at commit and at push", () => {
  const dir = mkdtempSync(join(tmpdir(), "guard-"));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "-c", "core.hooksPath=none", ...a], { cwd: dir, encoding: "utf8" });
  try {
    git("init", "-q"); writeFileSync(join(dir, "ok.mjs"), "export const a = 1;\n"); git("add", "-A");
    assert.deepEqual(checkStaged(dir), []);
    writeFileSync(join(dir, "k.mjs"), `export const t = "${fake}";\n`); writeFileSync(join(dir, ".env"), "A=1\n"); git("add", "-A", "-f");
    const found = checkStaged(dir);
    assert.equal(found.length, 2); assert.ok(!found.join().includes(fake), "the value is never printed");
    git("commit", "-qm", "x");
    const head = git("rev-parse", "HEAD").trim(), none = "0".repeat(40);
    assert.equal(checkPush(dir, `refs/heads/main ${head} refs/heads/main ${none}\n`, "origin").length, 2);
    assert.deepEqual(checkPush(dir, `(delete) ${none} refs/heads/main ${head}\n`, "origin"), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
