/**
 * Shared endpoint-table types and helpers.
 */
import type { HttpMethod } from "../types.js";

/** One OpenAPI operation: `[method, path, operationId]`. */
export type EndpointRow = readonly [HttpMethod, string, string];

const PATH_PARAM = /\{([^}]+)\}/g;

/** Names of the `{param}` segments of a path template, in order. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** The MCP tool name for an operation. */
export function toolName(operationId: string): string {
  return `pocketsmith_${operationId}`;
}
