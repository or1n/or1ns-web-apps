// A page module with a syntax error (a name declared twice, say) loads nothing, and no unit test notices a file it never imports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const REPOS = ["shared", "msclassic/apps/maple-watch", "msclassic/apps/hub"];

test("every browser module parses", () => {
  const broken = [];
  for (const repo of REPOS) {
    const dir = join(ROOT, repo); if (!existsSync(dir)) continue;
    const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.mjs"], { cwd: dir, encoding: "utf8" }).split("\n").filter((f) => /(^|\/)(web|js)\//.test(f) && !/vendor\/|\.test\.mjs$/.test(f));
    for (const f of files) if (existsSync(join(dir, f)) && spawnSync(process.execPath, ["--check", join(dir, f)]).status !== 0) broken.push(`${repo}/${f}`);
  }
  assert.deepEqual(broken, []);
});
