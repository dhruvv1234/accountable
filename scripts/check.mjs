import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

const root = process.cwd();
const platformBinary =
  process.platform === "win32" ? "gitleaks.exe" : "gitleaks";
const gitleaksCandidates = [
  join(root, ".tools", platformBinary),
  process.env.LOCALAPPDATA &&
    join(
      process.env.LOCALAPPDATA,
      "Microsoft",
      "WinGet",
      "Packages",
      "Gitleaks.Gitleaks_Microsoft.Winget.Source_8wekyb3d8bbwe",
      platformBinary,
    ),
];
const gitleaks =
  gitleaksCandidates.find((path) => path && existsSync(path)) ?? "gitleaks";
const quick = process.argv.includes("--quick");
const npm = [process.execPath, [process.env.npm_execpath]];
const checks = [
  [
    "Repository scripts and config formatting",
    npm[0],
    [
      ...npm[1],
      "exec",
      "--",
      "prettier",
      "--check",
      "scripts/*.mjs",
      ".codex/hooks/*.mjs",
      ".codex/hooks.json",
      "eslint.config.js",
      "playwright.config.ts",
      "package.json",
    ],
  ],
  [
    "Frontend ESLint and Prettier",
    npm[0],
    [...npm[1], "run", "lint", "--workspace", "frontend"],
  ],
  [
    "Frontend TypeScript",
    npm[0],
    [...npm[1], "exec", "--workspace", "frontend", "--", "tsc", "--noEmit"],
  ],
  [
    "Backend Ruff formatting",
    "uv",
    [
      "--cache-dir",
      ".uv-cache",
      "run",
      "--project",
      "backend",
      "ruff",
      "format",
      "--check",
      "backend",
    ],
  ],
  [
    "Backend Ruff lint",
    "uv",
    [
      "--cache-dir",
      ".uv-cache",
      "run",
      "--project",
      "backend",
      "ruff",
      "check",
      "backend",
    ],
  ],
  [
    "Backend type checking",
    "uv",
    [
      "--cache-dir",
      ".uv-cache",
      "run",
      "--project",
      "backend",
      "ty",
      "check",
      "backend/app",
    ],
  ],
  [
    "Gitleaks",
    gitleaks,
    ["dir", ".", "--config", ".gitleaks.toml", "--redact"],
  ],
];

if (quick) {
  checks.push(
    [
      "Frontend unit tests and coverage",
      npm[0],
      [...npm[1], "run", "test:unit"],
    ],
    ["Backend tests and coverage", npm[0], [...npm[1], "run", "test:backend"]],
  );
} else {
  checks.push(["npm test", npm[0], [...npm[1], "test"]]);
}

for (const [label, command, args] of checks) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
    shell: false,
  });
  if (result.error) {
    console.error(`${label} could not start: ${result.error.message}`);
    process.exit(result.status ?? 1);
  }
  if (result.status !== 0) {
    console.error(
      `${label} failed with exit code ${result.status ?? "unknown"}.`,
    );
    process.exit(result.status ?? 1);
  }
}

console.log(`\nAll ${quick ? "quick " : ""}checks passed.`);
