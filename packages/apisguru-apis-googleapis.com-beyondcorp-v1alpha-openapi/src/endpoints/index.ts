import { ENDPOINT_ROWS_PART_1 } from "./part-1";
import { ENDPOINT_ROWS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Every operation of the BeyondCorp v1alpha OpenAPI document, in spec order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINT_ROWS_PART_1, ...ENDPOINT_ROWS_PART_2];

export type { EndpointRow, HttpMethod, QueryValue } from "./types";
export { hasRequestBody, pathParamsOf } from "./types";
