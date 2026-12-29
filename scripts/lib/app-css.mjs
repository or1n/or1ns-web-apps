// M15: one-off component CSS inside web apps. Front-end parts live in shared/ (see shared/components-web-apps-shared.md); an app's own CSS may keep
// page-unique layout. A class defined in app CSS whose name says it is a reusable part (button, card, grid, table, tab, picker, still,
// preview, stat row, chip, badge, dialog, list, field...) counts as an offender. Pure: no file access except listAppCss/scanTree.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/** Words that mark a class as a reusable UI part. Matched against whole dash/underscore-separated words of the class name. */
export const UI_WORDS = new Set(["btn", "button", "card", "grid", "table", "tab", "tabs", "picker", "still", "preview", "stat", "stats", "row", "chip", "badge", "pill", "modal", "dialog", "list", "field", "input", "select", "toolbar", "tile", "panel", "tooltip", "toast", "tag", "meter", "bar", "slot"]);

/** Class names defined (as a selector) in a CSS text; comments, strings, url() and declaration blocks are ignored. */
export function definedClasses(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = new Set();
  // selectors are the text before each "{" (also inside @media / @supports)
  for (const m of text.matchAll(/([^{}]+)\{/g)) {
    const sel = m[1];
    if (/^\s*@(font-face|keyframes|property|import|charset)/.test(sel)) continue;
    for (const c of sel.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)) out.add(c[1]);
  }
  return [...out];
}

/** True when a class name looks like a shared-library part (not a ui- / ms- class, which the library owns, and not a state word alone). */
export function isComponentLike(name) {
  if (/^(ui|ms|tile|bento)-/.test(name)) return false;
  return name.split(/[-_]+/).some((w) => UI_WORDS.has(w.toLowerCase()));
}

export function offendersIn(css) { return definedClasses(css).filter(isComponentLike).sort(); }

const SKIP = new Set(["node_modules", "data", "vendor", "archive", "chrome-extensions", "potion-market", "tests", "fixtures", ".git"]);
/** App CSS files: every .css under msclassic/apps/*, apps/*, personal/*, monoframe (not shared/, generated atlas or font files). */
export function listAppCss(root) {
  const out = [];
  const walk = (d) => { let names = []; try { names = readdirSync(d); } catch { return; }
    for (const n of names) { if (SKIP.has(n)) continue; const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p); else if (n.endsWith(".css") && !/^(atlas|fonts)[.]css$/.test(n) && !/generated/.test(n)) out.push(p); } };
  for (const d of ["msclassic/apps", "apps", "personal", "monoframe", "mono-backoffice/apps/invoices"]) walk(join(root, d));
  return out;
}

/** { count, files: [{ file, classes }] } over every app CSS file. */
export function scanTree(root) {
  const files = [];
  let count = 0;
  for (const f of listAppCss(root)) {
    const classes = offendersIn(readFileSync(f, "utf8"));
    if (classes.length) { files.push({ file: relative(root, f).replace(/\\/g, "/"), classes }); count += classes.length; }
  }
  return { count, files };
}

/** Plain-text report for data/logs. */
export function report({ count, files }) {
  return `One-off component classes in app CSS: ${count}\nMove each into shared/design (with an entry in shared/components-web-apps-shared.md), then delete it here.\n\n` +
    files.map((f) => `${f.file} (${f.classes.length})\n  ${f.classes.map((c) => "." + c).join(" ")}`).join("\n\n") + "\n";
}
