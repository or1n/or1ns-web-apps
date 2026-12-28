// Finds keys, tokens and private keys in source files before they reach git (like gitleaks, built in).
// Used by scripts/check.mjs (every check) and scripts/release.mjs (every release, also with --skip-check).
//   node scripts/secret-scan.mjs        -> lists findings, exit 1 when there are any
// A line can be let through on purpose with the comment  secret-scan:allow
import { readdirSync, statSync, readFileSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

/** @type {[string, RegExp][]} */
export const RULES = [
  ["GitHub token", /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/],
  ["GitHub fine-grained token", /\bgithub_pat_[A-Za-z0-9_]{60,}\b/],
  ["OpenAI/Anthropic key", /\bsk-(ant-|proj-)?[A-Za-z0-9_-]{32,}\b/],
  ["AWS access key", /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ["Stripe live key", /\b(sk|rk)_live_[A-Za-z0-9]{20,}\b/],
  ["npm token", /\bnpm_[A-Za-z0-9]{36}\b/],
  ["Signed web token", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  ["Password in a web address", /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@"'`${}<>]+:[^\s:/@"'`${}<>]{8,}@[\w.-]+\.[a-z]{2,}/i],
  ["Private key", /-----BEGIN ([A-Z]+ )?PRIVATE KEY-----/],
  ["Password or secret in code", /\b(password|passwd|secret|api[_-]?key|access[_-]?token)\b\s*[:=]\s*["'][^"'\s]{12,}["']/i],
];

const SKIP = new Set(["node_modules", "data", "bin", "obj", "dist", "vendor", ".git", ".claude"]);
const TEXT = new Set([".js", ".mjs", ".cjs", ".ts", ".json", ".html", ".css", ".md", ".cs", ".ps1", ".cmd", ".bat", ".txt", ".yml", ".yaml", ".env", ".ini", ".xml", ".sh", ""]);

/** A file that must never be committed, whatever is in it: environment files, keys, databases. */
// saved data of the personal apps: never in any repo, whatever its .gitignore says
const PRIVATE_DATA = /(^|\/)(\.master-key|secrets\.enc|cv\.json(\.[\w-]+)*(\.bak)?|cv-\d{4}-\d\d-\d\d\.json|invoices(-\d{4}-\d\d-\d\d)?\.json|events\.jsonl|home-inventory\.json|workshop\.json)$|(^|\/)userdata\//i;
export const riskyFile = (path) => PRIVATE_DATA.test(path) || /(^|\/)(AGENTS\.md|CLAUDE\.md|QUESTIONS\.md|TODO[\w-]*\.md|\.env(\.(?!example$)[\w-]+)?|id_(rsa|ed25519)|[^/]+\.(pem|pfx|p12|key|db|sqlite))$/i.test(path);

/** Findings in one text: [{ rule, line }] */
export function scanText(text) {
  const out = [];
  text.split("\n").forEach((s, i) => {
    if (s.includes("secret-scan:allow")) return;
    for (const [rule, re] of RULES) if (re.test(s)) { out.push({ rule, line: i + 1 }); break; }
  });
  return out;
}

/** Findings in every text file under the given folders. */
export function scanTree(root, dirs = ["."]) {
  const out = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      if (SKIP.has(n)) continue;
      const p = join(d, n);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (st.size < 2_000_000 && (TEXT.has(extname(n).toLowerCase()) || n.startsWith(".env")) && !n.endsWith(".test.mjs")) {
        for (const f of scanText(readFileSync(p, "utf8"))) out.push({ file: relative(root, p), ...f });
      }
    }
  };
  for (const d of dirs) { try { walk(join(root, d)); } catch { /* not here */ } }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const found = scanTree(root);
  for (const f of found) console.log(`${f.file}:${f.line}  ${f.rule}`);
  console.log(found.length ? `secret scan: ${found.length} finding(s)` : "secret scan: clean");
  process.exit(found.length ? 1 : 0);
}
