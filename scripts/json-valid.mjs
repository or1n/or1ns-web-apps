// Every tracked .json file in this checkout must parse. Used by the quick CI job (which has no private submodules) and runnable anywhere:  node scripts/json-valid.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const files = execFileSync("git", ["ls-files", "*.json"], { encoding: "utf8" }).split("\n").filter(Boolean);
let bad = 0;
for (const f of files) { try { JSON.parse(readFileSync(f, "utf8").replace(/^﻿/, "")); } catch (e) { bad++; console.error(`bad JSON: ${f}: ${/** @type {any} */ (e).message}`); } }
console.log(`${files.length} json files, ${bad} bad`);
process.exit(bad ? 1 : 0);
