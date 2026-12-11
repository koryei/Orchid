import { ENDPOINTS_1 } from "./part-1.js";
import { ENDPOINTS_2 } from "./part-2.js";
import { ENDPOINTS_3 } from "./part-3.js";
import type { EndpointRow } from "./row.js";

export type { EndpointRow, HttpMethod, ParamSpec } from "./row.js";
export { fillPath, pathKeys } from "./row.js";

/** Every operation of the EC2 Image Builder OpenAPI document, in spec order. */
export const ENDPOINTS: readonly EndpointRow[] = [
  ...ENDPOINTS_1,
  ...ENDPOINTS_2,
  ...ENDPOINTS_3,
];

export const ENDPOINT_BY_OPERATION_ID: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]),
);
