import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { toRows, type EndpointRow } from "./types";

export { pathParamNames, type EndpointRow, type EndpointTuple } from "./types";

/** The complete operation table of the Azure Network resource provider API. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ...toRows(ENDPOINTS_PART_1),
  ...toRows(ENDPOINTS_PART_2),
];

/** Find the table row matching an operation id. */
export function findByOperationId(operationId: string): EndpointRow | undefined {
  return ENDPOINT_ROWS.find((row) => row.operationId === operationId);
}
