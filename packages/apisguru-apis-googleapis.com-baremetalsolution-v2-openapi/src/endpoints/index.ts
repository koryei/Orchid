/**
 * The complete endpoint table of the Bare Metal Solution API, assembled from
 * the parts. Everything else in this package is derived from this list.
 */

import { PART_1, type EndpointRow } from "./part-1";
import { PART_2 } from "./part-2";

export type { EndpointRow };

/** Every operation of the OpenAPI document, in spec order. */
export const ENDPOINTS: readonly EndpointRow[] = [...PART_1, ...PART_2];

/** Path template placeholders of a row, e.g. `["parent"]`. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  const pattern = /\{([^}]+)\}/g;
  let match = pattern.exec(path);
  while (match !== null) {
    if (match[1] !== undefined) {
      names.push(match[1]);
    }
    match = pattern.exec(path);
  }
  return names;
}

/**
 * Encode a path parameter value. Slashes are preserved because Google
 * resource names are multi-segment (`projects/p/locations/l/volumes/v`).
 */
export function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Expand a path template with the supplied parameter values. */
export function expandPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(/\{([^}]+)\}/g, (_full: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathValue(value);
  });
}

/** `baremetalsolution.projects.locations.volumes.list` -> `volumes_list`. */
export function toolName(operationId: string): string {
  const parts = operationId.split(".").slice(2);
  const last = parts[parts.length - 1] ?? operationId;
  const head = parts.slice(0, -1).join("_");
  const tail = last.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  return head.length > 0 ? `${head}_${tail}` : tail;
}
