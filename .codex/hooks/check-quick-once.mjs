import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { stopHookOutput } from "./stop-policy.mjs";

const fallbackRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const event = await readStdin();

if (event.stop_hook_active) {
  process.stdout.write(JSON.stringify(stopHookOutput(event, null)));
  process.exit(0);
}

const root = findRoot(event.cwd) ?? fallbackRoot;
const command = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(command, ["run", "check:quick"], {
  cwd: root,
  encoding: "utf8",
  shell: process.platform === "win32",
  timeout: 280_000,
});

if (result.status === 0) {
  process.stdout.write(JSON.stringify(stopHookOutput(event, result)));
  process.exit(0);
}

process.stdout.write(JSON.stringify(stopHookOutput(event, result)));

function findRoot(start) {
  if (!start) return undefined;
  let current = resolve(start);
  while (true) {
    if (existsSync(join(current, ".codex", "hooks.json"))) return current;
    if (current === dirname(current)) return undefined;
    current = dirname(current);
  }
}

function readStdin() {
  return new Promise((resolveInput, reject) => {
    let input = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (input += chunk));
    process.stdin.on("end", () => {
      try {
        resolveInput(JSON.parse(input || "{}"));
      } catch (error) {
        reject(error);
      }
    });
    process.stdin.on("error", reject);
  });
}
