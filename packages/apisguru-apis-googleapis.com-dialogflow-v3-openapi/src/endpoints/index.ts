import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { EndpointRow } from "./types";

/** Every `(method, path, operationId)` row of the Dialogflow v3 OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];

/** Path template parameters of a row, e.g. `/v3/{parent}/agents` yields `["parent"]`. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Encode a resource name for a URL path while keeping `/` and `:` separators,
 * which Google APIs treat as structural parts of resource names.
 */
export function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Replace `{param}` placeholders with path-encoded values; throws when one is missing. */
export function fillPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(/\{([^}]+)\}/g, (_whole: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter "${name}" for ${path}`);
    }
    return encodePathValue(value);
  });
}
