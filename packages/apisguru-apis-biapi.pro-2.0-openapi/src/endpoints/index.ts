import { ENDPOINT_ROWS_1 } from "./part-1";
import { ENDPOINT_ROWS_2 } from "./part-2";
import { ENDPOINT_ROWS_3 } from "./part-3";
import type { EndpointRow } from "./types";

/** Every OpenAPI operation of the Budgea 2.0 document, in document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ...ENDPOINT_ROWS_1,
  ...ENDPOINT_ROWS_2,
  ...ENDPOINT_ROWS_3,
];

export type { EndpointRow };
