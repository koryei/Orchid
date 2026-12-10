/** Convert an operation id into a snake_case MCP tool name. */
export function toolNameFor(operationId: string): string {
  const segments = operationId.split(".").slice(1);
  if (segments[0] === "projects") {
    segments.shift();
  }
  return segments
    .join(".")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[.\-]/g, "_")
    .toLowerCase();
}
