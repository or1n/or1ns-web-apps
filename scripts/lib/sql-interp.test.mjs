import test from "node:test";
import assert from "node:assert/strict";
import { countSqlInterpolations, templates } from "./sql-interp.mjs";

test("counts interpolation in SQL templates only", () => {
  assert.equal(countSqlInterpolations("db.prepare(`SELECT id FROM items WHERE name = ${name}`)"), 1);
  assert.equal(countSqlInterpolations("db.prepare(`SELECT id FROM items WHERE id IN (${marks})`)"), 0, "allow-listed placeholders");
  assert.equal(countSqlInterpolations("db.prepare(`SELECT a FROM t WHERE k IN (${ids.map(() => \"?\").join(\",\")})`)"), 0, "placeholder builder");
  assert.equal(countSqlInterpolations("db.prepare(`SELECT ${cols(\"items\")} FROM items`)"), 0, "schema column helper");
  assert.equal(countSqlInterpolations("const s = `hello ${name} from the page`;"), 0, "not SQL");
  assert.equal(countSqlInterpolations("// `SELECT a FROM b ${x}`\nconst a = 'SELECT a FROM b ${x}';"), 0, "comments and plain strings");
  assert.equal(countSqlInterpolations("db.exec(`UPDATE t SET a = ${a}, b = ${b}`)"), 2);
});
test("templates parses nested braces", () => {
  const t = templates("x = `a ${ {k:1}.k } b`;");
  assert.deepEqual(t[0].exprs, ["{k:1}.k"]);
});
