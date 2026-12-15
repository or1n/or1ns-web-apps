// Runs after `npm install` (the "prepare" script): turns on the repo's git hooks so nobody has to remember the command.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
if (existsSync(".git") || existsSync(".git/HEAD")) {
  const r = spawnSync("git", ["config", "core.hooksPath", ".githooks"], { encoding: "utf8" });
  console.log(r.status === 0 ? "git hooks on (.githooks)" : "could not set core.hooksPath");
}
