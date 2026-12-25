import test from "node:test";
import assert from "node:assert/strict";
import { checkDotnet, sdkOk, steps } from "./dotnet-check.mjs";

test("sdkOk wants SDK 10 or newer", () => {
  assert.equal(sdkOk("8.0.428 [C:/x]\n10.0.405 [C:/x]\n"), true);
  assert.equal(sdkOk("8.0.428 [C:/x]\n"), false);
  assert.equal(sdkOk(""), false);
});
test("skips with a note without dotnet or off Windows", () => {
  const none = checkDotnet({ root: ".", platform: "win32", exec: () => ({ status: null }) });
  assert.match(none.lines[0], /skipped/); assert.equal(none.failed, false);
  assert.match(checkDotnet({ root: ".", platform: "linux", exec: () => assert.fail() }).lines[0], /Windows only/);
});
test("builds with x64, runs the tests and reports a failure", () => {
  assert.ok(steps("o").filter((s) => s.args[0] === "build").every((s) => s.args.includes("-p:Platform=x64")));
  const r = checkDotnet({ root: ".", platform: "win32", exec: (a) => a[0] === "--list-sdks" ? { status: 0, stdout: "10.0.1 [x]" } : a[0] === "run" ? { status: 0, stdout: "5 checks passed, 0 failed" } : { status: 1, stdout: "a.cs(1,1): error CS1002: x" } });
  assert.equal(r.failed, true);
  assert.ok(r.lines.includes("dotnet mwatch tests: ok (5 passed, 0 failed)"));
  assert.ok(r.lines.some((l) => l.includes("CS1002")));
});
