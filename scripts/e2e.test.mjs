import { test } from "node:test";
import assert from "node:assert/strict";
import { a11yBasics } from "./e2e.mjs";

test("a11y basics flags missing language, title, h1, alt text and unnamed controls", () => {
  assert.deepEqual(a11yBasics('<html lang="en"><title>T</title><h1>x</h1><label>Age <input type="number"></label></html>'), [], "an input inside a label is labelled");
  assert.deepEqual(a11yBasics('<html lang="en"><title>T</title><h1>x</h1><img src="a" alt=""><button>Go</button><input aria-label="q"></html>'), []);
  const bad = a11yBasics("<html><h1>a</h1><h1>b</h1><img src='a'><button></button><input></html>");
  for (const w of ["html has no lang", "no page title", "2 h1 headings (want 1)", "image without alt", "button without a name", "input without a label: <input>"]) assert.ok(bad.includes(w), w);
});
