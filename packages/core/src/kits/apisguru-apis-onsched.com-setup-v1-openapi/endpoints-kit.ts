/**
 * Small helpers shared by the endpoint table, the SDK client and the MCP
 * server.
 */

/** Placeholder names of a path template, in order. */
export function pathParams(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** `fooBar_baz` -> `foo bar baz`, used for human-readable tool descriptions. */
export function humanize(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (first) => first.toUpperCase());
}

/** `getLocation` -> `get_location`, the MCP tool name of an operation. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}
