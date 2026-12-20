import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSbom } from "./sbom.mjs";

test("SBOM is CycloneDX 1.5 with the tools, vendored libraries and Node", () => {
  const b = buildSbom();
  assert.equal(b.bomFormat, "CycloneDX"); assert.equal(b.specVersion, "1.5");
  const refs = b.components.map((c) => c["bom-ref"]);
  assert.equal(new Set(refs).size, refs.length, "bom-refs are unique");
  for (const c of b.components) assert.ok(c.name && c.version && c.type, JSON.stringify(c));
  assert.ok(b.components.some((c) => c.name === "lit-html" && c["bom-ref"].startsWith("vendored:")), "vendored lit-html");
  assert.ok(b.components.some((c) => c.name === "axe-core" && c["bom-ref"].startsWith("vendored:")), "vendored axe-core");
  assert.ok(b.components.some((c) => c.name === "node" && c.type === "platform"));
  assert.ok(!JSON.stringify(b).includes("potion"), "archived Potion Market is out of scope");
});
test("docs/SBOM.json matches the manifests (run node scripts/sbom.mjs after a dependency change)", () => {
  const have = JSON.parse(readFileSync(new URL("../docs/SBOM.json", import.meta.url), "utf8")), now = buildSbom();
  assert.deepEqual(have.components, now.components);
});
