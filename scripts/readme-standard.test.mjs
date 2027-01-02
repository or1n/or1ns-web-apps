// Every app README follows one layout and its relative links resolve. The layout is described in shared/docs/readme/readme-standard-web-apps-shared.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const APPS = ["monoframe", "mono-backoffice", "mono-backoffice/apps/invoices", ...["planner", "resume", "splitter", "home-inventory", "workshop", "app-inventory", "bookkeeping", "work-floor"].map((n) => `apps/${n}`), "personal/tray",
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

// READMEs and diagram specs say local or localhost, never a port number.
const PORT = /(?:localhost|127\.0\.0\.1|\[::1\]):\d+|\bports?\s+\d{2,5}\b|(?<![\w.,#])(?:87[789]\d)(?![\w%]|[.,]\d)/i;
const SKIP = /^(node_modules|vendor|dist|data|archive|\.git|potion-market)$/;  // potion-market is archived
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (SKIP.test(e.name) ? [] : walk(join(dir, e.name))) : /^README.*\.md$|\.diagram\.json$/i.test(e.name) ? [join(dir, e.name)] : []);

test("no port numbers in READMEs or diagram specs", () => {
  const hits = walk(ROOT).flatMap((file) => readFileSync(file, "utf8").split("\n")
    .map((line, i) => (PORT.test(line) ? `${relative(ROOT, file)}:${i + 1}` : null)).filter(Boolean));
  assert.deepEqual(hits, []);
});
