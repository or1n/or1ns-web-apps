// Quiet lint of one edited file, run by the editor hook after each Edit or Write.
// Reads the hook JSON on stdin; lints tool_input.file_path when it is a .mjs/.js file in this project.
// Silent when clean; prints the errors and exits 2 when there are any.
import { spawnSync } from "node:child_process";
import { dirname, join, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let input = "";
for await (const c of process.stdin) input += c;
let file = "";
try { const j = JSON.parse(input); file = j?.tool_input?.file_path || j?.tool_response?.filePath || ""; } catch { process.exit(0); }
if (!/\.(mjs|js)$/i.test(file)) process.exit(0);
const rel = relative(ROOT, file);
if (!rel || rel.startsWith("..") || isAbsolute(rel) || /(^|[/\\])(node_modules|vendor|data)([/\\]|$)/.test(rel)) process.exit(0);

const bin = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "biome.cmd" : "biome");
const r = spawnSync(bin, ["lint", "--diagnostic-level=error", "--colors=off", rel], { cwd: ROOT, encoding: "utf8", shell: process.platform === "win32" });
if (r.status === 0 || r.status === null) process.exit(0);
const out = `${r.stdout || ""}${r.stderr || ""}`.trim();
if (!/error/i.test(out)) process.exit(0);
process.stderr.write(`lint errors in ${rel}:\n${out.split("\n").slice(0, 60).join("\n")}\n`);
process.exit(2);
