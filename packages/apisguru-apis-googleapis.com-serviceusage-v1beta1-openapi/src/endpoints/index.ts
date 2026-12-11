import type { EndpointSpec } from "./types";
import { ENDPOINTS_PART_1 } from "./part-1";

/** The full operation table: every `(METHOD, path)` pair of the OpenAPI document. */
export const ENDPOINTS: readonly EndpointSpec[] = [...ENDPOINTS_PART_1];

/** Path parameter names of an OpenAPI path template, e.g. `/a/{b}/{c}` -> `["b", "c"]`. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Stable snake_case tool name derived from an operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/^serviceusage\./, "")
    .replace(/\./g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

export type { EndpointSpec };
