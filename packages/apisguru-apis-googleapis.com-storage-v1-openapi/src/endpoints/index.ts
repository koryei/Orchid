import { ENDPOINT_ROWS_1 } from "./part-1";
import { ENDPOINT_ROWS_2 } from "./part-2";
import type { EndpointRow } from "./row";

/** Every operation of the Google Cloud Storage JSON API v1, in spec order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINT_ROWS_1, ...ENDPOINT_ROWS_2];

export { pathParamNames } from "./row";
export type { EndpointRow } from "./row";
