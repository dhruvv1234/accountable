export function stopHookOutput(event, result) {
  if (event.stop_hook_active || result?.status === 0) return {};

  const output = `${result?.stdout ?? ""}${result?.stderr ?? ""}`.trim();
  const problem =
    result?.error?.message ?? `exit code ${result?.status ?? "unknown"}`;
  return {
    decision: "block",
    reason: `npm run check:quick failed (${problem}). Fix these failures. The stop hook allows the next stop attempt to prevent looping.\n\n${output.slice(-5000)}`,
  };
}
