// The C# part of the check: builds MWatch and the three trays and runs the MWatch tests. Skipped, with a note, without a .NET SDK that
// can build them (net10) or off Windows. The builds go to a temp folder, so a program that is running is never overwritten.
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const NEEDS_SDK = 10;
const MWATCH = join("msclassic", "apps", "mwatch"), TRAY = join("shared", "tray", "MSClassicTray.csproj");

/** True when `dotnet --list-sdks` names an SDK new enough. @param {string} listing */
export const sdkOk = (listing) => String(listing || "").split("\n").some((l) => Number(/^\s*(\d+)\./.exec(l)?.[1] || 0) >= NEEDS_SDK);

/** The dotnet calls, in order: { name, args }. @param {string} out folder for the builds */
export function steps(out) {
  const build = (name, project, extra = []) => ({ name, args: ["build", project, "-c", "Release", "-p:Platform=x64", "--nologo", "-v", "quiet", `-p:OutDir=${join(out, name)}/`, ...extra] });
  return [
    build("mwatch", join(MWATCH, "MWatch", "MWatch.csproj")),
    { name: "mwatch tests", args: ["run", "--project", join(MWATCH, "MWatch.Tests"), "-c", "Release"] },   // from its own bin: the tests find the formulas above it
    build("tray-msclassic", TRAY),
    build("tray-personal", TRAY, ["-p:TraySuite=personal"]),
    build("tray-monoframe", TRAY, ["-p:TraySuite=monoframe"]),
  ];
}

/**
 * @param {{ root: string, exec?: (args: string[]) => { status: number | null, stdout?: string, stderr?: string }, platform?: string }} o
 * @returns {{ skipped: string, failed: boolean, lines: string[], log: string }}
 */
export function checkDotnet({ root, platform = process.platform, exec = (args) => spawnSync("dotnet", args, { cwd: root, encoding: "utf8", timeout: 600_000, maxBuffer: 32 * 1024 * 1024 }) }) {
  const skip = (why) => ({ skipped: why, failed: false, lines: [`dotnet: skipped (${why})`], log: "" });
  if (platform !== "win32") return skip("the C# apps are Windows only");
  const sdks = exec(["--list-sdks"]);
  if (sdks.status !== 0 || !sdkOk(sdks.stdout)) return skip(`no .NET SDK ${NEEDS_SDK} or newer found`);
  const out = join(tmpdir(), "web-apps-dotnet"), lines = [];
  let log = "", failed = false;
  for (const s of steps(out)) {
    const r = exec(s.args), text = `${r.stdout || ""}${r.stderr || ""}`;
    log += `--- ${s.name}\n${text}\n`;
    const tests = /(\d+) (?:checks )?passed, (\d+) failed/.exec(text);
    if (r.status === 0) lines.push(`dotnet ${s.name}: ok${tests ? ` (${tests[1]} passed, ${tests[2]} failed)` : ""}`);
    else { failed = true; lines.push(`dotnet ${s.name}: FAILED`, ...[...new Set(text.split("\n").filter((l) => /\berror\b|^FAIL/.test(l)).map((l) => l.trim()))].slice(0, 10)); }
  }
  return { skipped: "", failed, lines, log };
}
