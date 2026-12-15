import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const binaryName = process.platform === "win32" ? "gitleaks.exe" : "gitleaks";
const winGetBinary = process.env.LOCALAPPDATA
  ? join(
      process.env.LOCALAPPDATA,
      "Microsoft",
      "WinGet",
      "Packages",
      "Gitleaks.Gitleaks_Microsoft.Winget.Source_8wekyb3d8bbwe",
      binaryName,
    )
  : undefined;
const binary = [join(root, ".tools", binaryName), winGetBinary].find(
  (candidate) => candidate && existsSync(candidate),
);
const result = spawnSync(
  binary ?? "gitleaks",
  ["dir", ".", "--config", ".gitleaks.toml", "--redact"],
  { cwd: root, stdio: "inherit" },
);

if (result.error) {
  console.error(`Gitleaks could not start: ${result.error.message}`);
  process.exit(1);
}
process.exit(result.status ?? 1);
