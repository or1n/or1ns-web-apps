// C11 ASVS matrix: docs/security-matrix.data.json (one row per requirement, verdict and evidence) -> docs/security-matrix-web-apps.md.
// `node scripts/security-matrix.mjs` writes the file; `--check` fails when it is stale or when evidence names a file that does not exist.
// Requirement list: OWASP ASVS 5.0 (https://github.com/OWASP/ASVS), level 1 and 2, texts shortened.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "docs", "security-matrix.data.json");
const OUT = join(ROOT, "docs", "security-matrix-web-apps.md");
const VERDICTS = ["met", "partly", "not-met", "n-a"];
const LABEL = { met: "met", partly: "partly", "not-met": "not met", "n-a": "n/a" };
const esc = (/** @type {string} */ s) => s.replace(/\|/g, "\\|");

/** @returns {{ source: { name: string, url: string, license: string, date: string }, scope: string, requirements: { id: string, text: string, level: number, verdict: string, evidence: string, owner: boolean }[] }} */
export function load() { return JSON.parse(readFileSync(DATA, "utf8")); }

/** @param {ReturnType<typeof load>} d @returns {string} the markdown */
export function render(d) {
  const rs = d.requirements, count = (/** @type {string} */ v) => rs.filter((r) => r.verdict === v).length;
  const chapters = [...new Set(rs.map((r) => r.id.split(".")[0]))];
  const L = [];
  L.push("# Security matrix: OWASP ASVS 5.0, level 1 and 2", "");
  L.push(`Generated from \`docs/security-matrix.data.json\` by \`node scripts/security-matrix.mjs\` (do not edit by hand; \`--check\` and a test fail when this file is stale).`);
  L.push(`Requirement list: ${d.source.name}, ${d.source.url} (${d.source.license}). Verdicts are our own self-assessment of ${d.source.date}, not a certificate. ${d.scope}`, "");
  L.push(`**${rs.length} requirements:** ${count("met")} met, ${count("partly")} partly, ${count("not-met")} not met, ${count("n-a")} n/a. ${rs.filter((r) => r.owner).length} depend on the owner (a live identity provider, TLS proxy, outside review or a policy decision).`, "");
  L.push("| Chapter | met | partly | not met | n/a |", "|---|---|---|---|---|");
  for (const c of chapters) { const x = rs.filter((r) => r.id.split(".")[0] === c); L.push(`| ${c} | ${VERDICTS.map((v) => x.filter((r) => r.verdict === v).length).join(" | ")} |`); }
  L.push("", "## Real gaps (not met or partly)", "");
  L.push("| Id | L | Requirement | Verdict | Why / evidence | Owner only |", "|---|---|---|---|---|---|");
  for (const r of rs.filter((x) => x.verdict === "not-met" || x.verdict === "partly").sort((a, b) => (a.verdict === b.verdict ? 0 : a.verdict === "not-met" ? -1 : 1))) L.push(`| ${r.id} | ${r.level} | ${esc(r.text)} | ${LABEL[r.verdict]} | ${esc(r.evidence)} | ${r.owner ? "yes" : ""} |`);
  L.push("", "## Every requirement", "");
  L.push("| Id | L | Requirement | Verdict | Evidence | Owner only |", "|---|---|---|---|---|---|");
  for (const r of rs) L.push(`| ${r.id} | ${r.level} | ${esc(r.text)} | ${LABEL[r.verdict]} | ${esc(r.evidence)} | ${r.owner ? "yes" : ""} |`);
  return L.join("\n") + "\n";
}

/** @returns {string[]} problems: bad verdicts, evidence files that do not exist, a stale generated file */
export function check() {
  const d = load(), bad = [];
  for (const r of d.requirements) {
    if (!VERDICTS.includes(r.verdict)) bad.push(`${r.id}: unknown verdict ${r.verdict}`);
    if (!r.evidence) bad.push(`${r.id}: no evidence`);
    for (const m of r.evidence.matchAll(/`([\w.\-/]+\.(?:mjs|js|json|md|cmd))`/g)) if (!m[1].startsWith("/") && !existsSync(join(ROOT, m[1]))) bad.push(`${r.id}: evidence file missing: ${m[1]}`);
  }
  const ids = d.requirements.map((r) => r.id);
  if (new Set(ids).size !== ids.length) bad.push("duplicate requirement ids");
  const want = render(d);
  if (!existsSync(OUT) || readFileSync(OUT, "utf8") !== want) bad.push("docs/security-matrix-web-apps.md is stale: run node scripts/security-matrix.mjs");
  return bad;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes("--check")) { const bad = check(); console.log(bad.length ? bad.join("\n") : "security matrix is current"); process.exit(bad.length ? 1 : 0); }
  writeFileSync(OUT, render(load())); console.log("wrote docs/security-matrix-web-apps.md");
}
