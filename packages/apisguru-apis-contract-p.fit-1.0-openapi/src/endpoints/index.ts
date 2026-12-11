import { ENDPOINTS_PART_1 } from "./part-1.js";
import { ENDPOINTS_PART_2 } from "./part-2.js";
import type { EndpointRow } from "./types.js";

export type { EndpointRow } from "./types.js";

/** Every operation of the Contract.fit API, in specification order. */
export const ENDPOINTS: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

const BY_OPERATION_ID: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINTS.map((row) => [row[2], row] as const)
);

/** Look up one operation by its OpenAPI operationId. */
export function findEndpoint(operationId: string): EndpointRow | undefined {
  return BY_OPERATION_ID.get(operationId);
}
