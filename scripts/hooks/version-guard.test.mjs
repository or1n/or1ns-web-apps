import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const GUARD = resolve(dirname(fileURLToPath(import.meta.url)), "version-guard.mjs");
const sh = (cwd, ...a) => spawnSync("git", a, { cwd, encoding: "utf8" });
const guard = (cwd) => spawnSync(process.execPath, [GUARD], { cwd, encoding: "utf8" });

test("a commit needs a changed VERSION; an extension's manifest must match; no VERSION file means no check", () => {
  const dir = mkdtempSync(join(tmpdir(), "vg-"));
  try {
    sh(dir, "init", "-q"); sh(dir, "config", "user.email", "t@example.test"); sh(dir, "config", "user.name", "t"); sh(dir, "config", "core.hooksPath", "none");
    writeFileSync(join(dir, "VERSION"), "0.0.1\n"); writeFileSync(join(dir, "a.txt"), "a"); sh(dir, "add", "-A"); sh(dir, "commit", "-q", "-m", "first");
    writeFileSync(join(dir, "a.txt"), "b"); sh(dir, "add", "a.txt");
    assert.equal(guard(dir).status, 1, "code changed, VERSION not staged");
    writeFileSync(join(dir, "VERSION"), "0.0.1\n"); sh(dir, "add", "VERSION");
    assert.equal(guard(dir).status, 1, "VERSION staged but unchanged");
    writeFileSync(join(dir, "VERSION"), "0.0.2\n"); sh(dir, "add", "VERSION");
    assert.equal(guard(dir).status, 0, "a new version");
    writeFileSync(join(dir, "manifest.json"), JSON.stringify({ manifest_version: 3, version: "0.0.1" })); sh(dir, "add", "manifest.json");
    assert.equal(guard(dir).status, 1, "the manifest says another version");
    writeFileSync(join(dir, "manifest.json"), JSON.stringify({ manifest_version: 3, version: "0.0.2" })); sh(dir, "add", "manifest.json");
    assert.equal(guard(dir).status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const none = mkdtempSync(join(tmpdir(), "vg-"));
  try { sh(none, "init", "-q"); writeFileSync(join(none, "a.txt"), "a"); sh(none, "add", "a.txt"); assert.equal(guard(none).status, 0, "no VERSION file: nothing to enforce"); }
  finally { rmSync(none, { recursive: true, force: true }); }
});
