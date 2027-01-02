// Every module a tray's server loads must be in its watch list, or a change to it needs a manual restart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const IMPORT = /(?:^\s*(?:import|export)\s[^"';]*?from\s*|^\s*import\s*|\bimport\(|\bfile:\s*)["'](\.[^"']+\.[cm]?js)["']/gm;

function unwatched(trayDir) {
  const cfg = JSON.parse(readFileSync(join(trayDir, "config.json"), "utf8"));
  const out = [];
  for (const s of cfg.servers) {
    const watch = s.watch.map((w) => resolve(trayDir, w)), seen = new Set(), todo = [resolve(trayDir, s.folder, s.script)];
    while (todo.length) {
      const f = todo.pop();
      if (seen.has(f) || !existsSync(f)) continue;
      seen.add(f);
      for (const m of readFileSync(f, "utf8").matchAll(IMPORT)) todo.push(resolve(dirname(f), m[1]));
    }
    out.push(...[...seen].filter((f) => !watch.some((w) => f === w || f.startsWith(w + sep))).map((f) => relative(ROOT, f)));
  }
  return out;
}

for (const tray of ["personal/tray", "monoframe/tray", "mono-backoffice/tray"]) {
  const dir = join(ROOT, tray);
  test(`${tray} watches every server module`, { skip: !existsSync(join(dir, "config.json")) }, () => assert.deepEqual(unwatched(dir), []));
}
