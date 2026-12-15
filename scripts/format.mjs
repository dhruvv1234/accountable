import { spawnSync } from "node:child_process";
import process from "node:process";

const commands = [
  [
    process.execPath,
    [
      process.env.npm_execpath,
      "exec",
      "--",
      "prettier",
      "--write",
      "frontend/**/*.{ts,tsx,js,jsx,json,css,html}",
      "frontend/vite.config.ts",
      "frontend/tsconfig.json",
      "eslint.config.js",
      "playwright.config.ts",
      "scripts/*.mjs",
      ".codex/hooks/*.mjs",
      ".codex/hooks.json",
      "package.json",
    ],
  ],
  [
    "uv",
    [
      "--cache-dir",
      ".uv-cache",
      "run",
      "--project",
      "backend",
      "ruff",
      "format",
      "backend",
    ],
  ],
];

for (const [command, args] of commands) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) {
    console.error(`${command} could not start: ${result.error.message}`);
    process.exit(result.status ?? 1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}
