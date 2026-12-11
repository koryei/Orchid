import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

export type { EndpointRow, HttpMethod } from "./types";
export { pathParamNames } from "./types";

/** Every operation of the Twitter API v2 document, in spec order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

/** Look up one row by operation id. */
export function findEndpoint(operationId: string): EndpointRow | undefined {
  return ENDPOINT_TABLE.find((row) => row.operationId === operationId);
}
