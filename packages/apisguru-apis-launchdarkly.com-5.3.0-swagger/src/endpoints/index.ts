import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { EndpointRow, RawEndpointRow } from "./types";

export type { EndpointRow, RawEndpointRow } from "./types";

function toCamelPath(path: string): string {
  const words = path.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (words.length === 0) {
    return "root";
  }
  return words
    .map((word, index) => (index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join("");
}

function normalize(row: RawEndpointRow): EndpointRow {
  const [method, path, operationId] = row;
  return [method.toUpperCase(), path, operationId ?? toCamelPath(path)];
}

/** Every operation of the LaunchDarkly REST API, in document order. */
export const ENDPOINTS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3].map(normalize);

/** Path parameter names (in template order) referenced by a path template. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Stable tool name for an operation, e.g. `get_feature_flag`. */
export function toolName(method: string, path: string, operationId: string): string {
  const base = operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  return `${method.toLowerCase()}_${base}`;
}
