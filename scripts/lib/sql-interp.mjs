// G-7: SQL text built with template-literal interpolation is where injection bugs live. This counts the `${...}` parts inside
// template literals that look like SQL (a statement keyword plus a table/clause word) in server code. Values must be `?` parameters;
// identifiers and fixed fragments may be interpolated only when listed in ALLOWED (an allow-list of expressions, by exact text).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// interpolations that are known safe: they build placeholders or name fixed, code-owned identifiers
export const ALLOWED = new Set(["placeholders", "marks", "qs", "ph", "cols", "cols()", "where", "order", "orderBy", "limit", "BOTH"]);
// patterns: a "?,?,?" placeholder builder, and the column-list helpers that return code-owned names from the schema
export const ALLOWED_PATTERNS = [/^[\w.]+\.map\(\(\) => "\?"\)\.join\(","\)$/, /^(cols|gameCols|pickCols)\(/, /^(ident|idents|tbl|andWhere|whereSql|oneOf|colsOf|notFlaggedSql|notSuspectSql)\(/];
const isAllowed = (e) => ALLOWED.has(e) || ALLOWED_PATTERNS.some((r) => r.test(e));
const SQL = /\b(SELECT\s[\s\S]*\sFROM|INSERT\s+(OR\s+\w+\s+)?INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+(TABLE|INDEX)|ALTER\s+TABLE|PRAGMA)\b/i;

/** Template literals (without nesting support beyond ${} depth) in source text: [{ text, exprs }]. */
export function templates(src) {
  const out = []; let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === "'" || c === '"') { const q = c; i++; while (i < src.length && src[i] !== q && src[i] !== "\n") i += src[i] === "\\" ? 2 : 1; i++; continue; }
    if (c === "`") {
      let j = i + 1, text = "", exprs = [];
      while (j < src.length && src[j] !== "`") {
        if (src[j] === "\\") { text += src.slice(j, j + 2); j += 2; continue; }
        if (src[j] === "$" && src[j + 1] === "{") {
          let d = 1, k = j + 2; while (k < src.length && d) { if (src[k] === "{") d++; else if (src[k] === "}") d--; k++; }
          exprs.push(src.slice(j + 2, k - 1).trim()); text += "?"; j = k; continue;
        }
        text += src[j++];
      }
      out.push({ text, exprs }); i = j + 1; continue;
    }
    i++;
  }
  return out;
}

/** Number of interpolations inside SQL-looking template literals that are not allow-listed. */
export function countSqlInterpolations(src) {
  let n = 0;
  for (const t of templates(src)) if (t.exprs.length && SQL.test(t.text)) n += t.exprs.filter((e) => !isAllowed(e)).length;
  return n;
}

/** Count over server code (not tests, vendor, web pages) of the hub and the personal apps. */
export function countTree(root) {
  let n = 0;
  const skip = new Set(["node_modules", ".git", "data", "web", "vendor", "chrome-extensions", "fixtures", "archive"]);
  const walk = (d) => { for (const name of readdirSync(d)) { if (skip.has(name)) continue; const p = join(d, name); if (statSync(p).isDirectory()) walk(p); else if (/\.mjs$/.test(name) && !/\.test\.mjs$/.test(name)) n += countSqlInterpolations(readFileSync(p, "utf8")); } };
  for (const d of [join("msclassic", "apps", "hub"), "apps", "personal"]) { try { walk(join(root, d)); } catch { /* not here */ } }
  return n;
}
