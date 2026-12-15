import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { stopHookOutput } from "./stop-policy.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const node = process.execPath;
const guard = resolve(root, ".codex/hooks/protect-env.mjs");

test("the pre-tool hook denies direct .env patch and file writes", () => {
  const patchResult = runGuard({
    tool_name: "apply_patch",
    tool_input: { command: "*** Begin Patch\n*** Update File: .env\n+x=1" },
  });
  const writeResult = runGuard({
    tool_name: "Write",
    tool_input: { file_path: "C:/workspace/.env", content: "SECRET=value" },
  });

  assert.equal(patchResult.hookSpecificOutput.permissionDecision, "deny");
  assert.equal(writeResult.hookSpecificOutput.permissionDecision, "deny");
});

test("the pre-tool hook permits .env.example and unrelated files", () => {
  const exampleResult = runGuard({
    tool_name: "Write",
    tool_input: { file_path: ".env.example", content: "PLACEHOLDER=value" },
  });
  const unrelatedResult = runGuard({
    tool_name: "apply_patch",
    tool_input: {
      command: "*** Begin Patch\n*** Update File: README.md\n+note",
    },
  });

  assert.deepEqual(exampleResult, {});
  assert.deepEqual(unrelatedResult, {});
});

test("the Bash guard rejects .env references to cover shell-based writes", () => {
  const result = runGuard({
    tool_name: "Bash",
    tool_input: { command: "Set-Content -Path .env -Value SECRET=value" },
  });

  assert.equal(result.hookSpecificOutput.permissionDecision, "deny");
});

test("the stop hook blocks a failed first check and permits the next stop", () => {
  const failure = stopHookOutput(
    { stop_hook_active: false },
    { status: 1, stdout: "check output", stderr: "lint failed" },
  );
  const retry = stopHookOutput({ stop_hook_active: true }, null);

  assert.equal(failure.decision, "block");
  assert.match(failure.reason, /lint failed/);
  assert.deepEqual(retry, {});
});

test("the stop hook permits a passing first check", () => {
  assert.deepEqual(
    stopHookOutput({ stop_hook_active: false }, { status: 0 }),
    {},
  );
});

function runGuard(event) {
  const result = spawnSync(node, [guard], {
    cwd: root,
    encoding: "utf8",
    input: JSON.stringify(event),
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}
