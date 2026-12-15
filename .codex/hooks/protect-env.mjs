const event = JSON.parse(await readStdin());
const toolInput = event.tool_input ?? {};
const toolName = event.tool_name ?? "";

const targets = collectTargetPaths(toolInput);
const command = typeof toolInput.command === "string" ? toolInput.command : "";
if (toolName === "apply_patch") targets.push(...patchTargets(command));

// Denying every Bash reference also prevents indirect shell writes to .env.
const bashNamesEnv =
  toolName === "Bash" &&
  command.split(/[\s"'`=:;,]+/).some((part) => {
    const target = part.replace(/^[><]+/, "").replaceAll("\\", "/");
    return target.split("/").at(-1) === ".env";
  });
const blocked = targets.some(isEnvPath) || bashNamesEnv;

if (blocked) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          "Edits to .env are blocked by the workspace policy.",
      },
    }),
  );
} else {
  process.stdout.write("{}");
}

function isEnvPath(value) {
  return typeof value === "string" && basename(value) === ".env";
}

function basename(value) {
  return value.replaceAll("\\", "/").split("/").at(-1);
}

function collectTargetPaths(value, key = "", paths = []) {
  if (typeof value === "string") {
    if (
      /^(file|file_path|filename|path|target|destination|new_path|old_path)$/i.test(
        key,
      )
    ) {
      paths.push(value);
    }
  } else if (Array.isArray(value)) {
    for (const item of value) collectTargetPaths(item, key, paths);
  } else if (value && typeof value === "object") {
    for (const [childKey, childValue] of Object.entries(value)) {
      collectTargetPaths(childValue, childKey, paths);
    }
  }
  return paths;
}

function patchTargets(patch) {
  return [...patch.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map(
    (match) => match[1].trim(),
  );
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let input = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (input += chunk));
    process.stdin.on("end", () => {
      try {
        resolve(JSON.parse(input || "{}"));
      } catch (error) {
        reject(error);
      }
    });
    process.stdin.on("error", reject);
  });
}
