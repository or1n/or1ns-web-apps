// Every app README follows one layout and its relative links resolve. The layout is described in shared/docs/readme/STANDARD.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const APPS = ["monoframe", ...["planner", "resume", "invoices", "splitter", "home-inventory", "app-inventory", "bookkeeping", "tray"].map((n) => `personal/${n}`),
  ...["hub", "maple-watch", "mwatch", "market", "nx-portfolio", "scroll-lab", "sin-builder", "tray", "chrome-extensions/msclassic-market"].map((n) => `msclassic/apps/${n}`)];
const ORDER = ["## What it does", "## How it is built", "## Related", "## Credits and licence", "> [!NOTE]"];

for (const dir of [...APPS, "shared", "."]) {
  const file = join(ROOT, dir, "README.md");
  test(`README standard: ${dir}`, { skip: !existsSync(file) }, () => {
    const text = readFileSync(file, "utf8");
    if (APPS.includes(dir)) {
      const at = ORDER.map((h) => text.indexOf(h));
      assert.ok(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])), `sections missing or out of order: ${ORDER.join(", ")}`);
    }
    assert.ok(text.includes("**How this is made.**"), "the how-this-is-made note is missing");
    assert.ok(!/<details|<summary/i.test(text), "nothing may be collapsed in a README");
    const links = [...text.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)].map((m) => m[1] || m[2]).filter((u) => !/^(https?:|mailto:|#)/.test(u));
    assert.deepEqual(links.filter((u) => !existsSync(join(ROOT, dir, decodeURI(u.split("#")[0])))), [], "broken relative links");
  });
}
