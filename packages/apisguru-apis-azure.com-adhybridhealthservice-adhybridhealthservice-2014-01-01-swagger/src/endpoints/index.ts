import type { EndpointRow } from "../types.js";
import { ENDPOINTS_PART_1 } from "./part-1.js";
import { ENDPOINTS_PART_2 } from "./part-2.js";

/** Every operation of the ADHybridHealthService 2014-01-01 specification. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/** Extracts the `{name}` placeholders of a path template, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}
