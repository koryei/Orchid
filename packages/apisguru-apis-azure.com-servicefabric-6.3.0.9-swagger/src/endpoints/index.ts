import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Every operation of the OpenAPI document, aggregated from the table parts. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/** Path parameter names of an OpenAPI path template, e.g. `/Nodes/{nodeName}` -> `["nodeName"]`. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}/]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

/** Substitute path parameters, rejecting values that could break out of one segment. */
export function fillPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(/\{([^}/]+)\}/g, (_whole, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (/[/\\?#]/.test(value) || value.includes("..")) {
      throw new Error(`Unsafe path parameter for ${name}`);
    }
    return encodeURIComponent(value);
  });
}

export type { EndpointRow };
