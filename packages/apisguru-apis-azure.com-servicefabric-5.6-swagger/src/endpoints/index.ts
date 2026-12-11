import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { parseRows, type EndpointRow } from "./types";

/** Every operation of the Service Fabric 5.6 OpenAPI document. */
export const ENDPOINTS: readonly EndpointRow[] = parseRows([...PART_1, ...PART_2, ...PART_3]);

/** Index of the table by `operationId`. */
export const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINTS.map((row) => [row.operationId, row])
);

export { pathParams, toolName, type EndpointRow } from "./types";
