import type { EndpointRow } from "./types";
import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";

/**
 * Every `(METHOD, path, operationId)` operation of the Square Connect API 2.0
 * document, in document order, assembled from the sharded tables.
 */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
];

/** Path-template parameter names of a row, e.g. `["location_id","order_id"]`. */
export function rowPathParams(row: EndpointRow): string[] {
  const names: string[] = [];
  for (const match of row[1].matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
