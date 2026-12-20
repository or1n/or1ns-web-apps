#!/usr/bin/env node
// G-9: software bill of materials, CycloneDX 1.5 JSON, from the package manifests and the vendored libraries (Node built-ins only).
//   node scripts/sbom.mjs          write docs/SBOM.json
//   node scripts/sbom.mjs --check  fail when docs/SBOM.json is out of date
// The apps have no runtime dependencies: components are the developer tools (root devDependencies), the vendored browser libraries
// (each folder with a VERSION file) and the Node runtime the servers use. Potion Market is archived and left out.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SKIP = new Set(["node_modules", ".git", "data", "dist", "bin", "obj", "archive", "potion-market"]);
const clean = (v) => String(v || "").replace(/^[\^~>=<\s]+/, "").trim();
const purl = (name, version) => `pkg:npm/${name.startsWith("@") ? "%40" + name.slice(1) : name}@${version}`;

/** Every package.json below dir (skipping vendored and archived trees). */
export function manifests(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (SKIP.has(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) manifests(p, out); else if (n === "package.json") out.push(p);
  }
  return out;
}
/** Vendored libraries: any folder named vendor/<lib> that holds a VERSION file. */
export function vendored(dir, out = [], inVendor = false) {
  for (const n of readdirSync(dir)) {
    if (n === "node_modules" || n === ".git" || n === "data" || n === "archive" || n === "potion-market") continue;
    const p = join(dir, n);
    if (!statSync(p).isDirectory()) continue;
    if (inVendor && existsSync(join(p, "VERSION"))) out.push({ name: n, version: readFileSync(join(p, "VERSION"), "utf8").split("\n")[0].trim(), path: relative(ROOT, p).split(sep).join("/") });
    else vendored(p, out, n === "vendor");
  }
  return out;
}

export function buildSbom(root = ROOT, nodeVersion = readFileSync(join(root, ".nvmrc"), "utf8").trim()) {
  const comps = new Map();
  const add = (c) => { const k = c["bom-ref"]; if (!comps.has(k)) comps.set(k, c); else comps.get(k).properties.push(...c.properties.filter((p) => !comps.get(k).properties.some((q) => q.value === p.value))); };
  for (const f of manifests(root)) {
    const m = JSON.parse(readFileSync(f, "utf8")), rel = relative(root, f).split(sep).join("/");
    for (const [name, range] of Object.entries({ ...m.dependencies, ...m.devDependencies })) {
      const version = clean(range);
      add({ type: "library", "bom-ref": purl(name, version), name, version, purl: purl(name, version), scope: m.dependencies?.[name] ? "required" : "optional", properties: [{ name: "msc:declared-in", value: rel }] });
    }
  }
  for (const v of vendored(root)) add({ type: "library", "bom-ref": `vendored:${v.name}@${v.version}`, name: v.name, version: v.version, scope: "required", properties: [{ name: "msc:vendored-at", value: v.path }] });
  add({ type: "platform", "bom-ref": `node@${nodeVersion}`, name: "node", version: nodeVersion, properties: [{ name: "msc:note", value: "built-ins only (node:http, node:sqlite, node:crypto); no npm packages at runtime" }] });
  const components = [...comps.values()].sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
  return {
    bomFormat: "CycloneDX", specVersion: "1.5", version: 1,
    metadata: { component: { type: "application", name: "or1n-web-apps", "bom-ref": "or1n-web-apps", version: readFileSync(join(root, "VERSION"), "utf8").trim() } },
    components,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = join(ROOT, "docs", "SBOM.json"), text = JSON.stringify(buildSbom(), null, 2) + "\n";
  if (process.argv.includes("--check")) {
    // the version field changes every commit, so it is not compared
    const strip = (t) => JSON.stringify({ ...JSON.parse(t), metadata: undefined });
    if (!existsSync(file) || strip(readFileSync(file, "utf8")) !== strip(text)) { console.error("docs/SBOM.json is out of date: run node scripts/sbom.mjs"); process.exit(1); }
    console.log("SBOM current");
  } else { writeFileSync(file, text); console.log(`wrote docs/SBOM.json (${JSON.parse(text).components.length} components)`); }
}
