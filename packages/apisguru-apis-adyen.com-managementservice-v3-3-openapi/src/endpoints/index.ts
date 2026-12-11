/** Flat endpoint row table for the Adyen Management API v3 surface. */
import { ENDPOINT_ROWS_A } from "./part-1";
import { ENDPOINT_ROWS_B } from "./part-2";
import { ENDPOINT_ROWS_C } from "./part-3";

/** Every operation of the OpenAPI document as one compact row string. */
export const ENDPOINT_ROWS: readonly string[] = [
  ...ENDPOINT_ROWS_A,
  ...ENDPOINT_ROWS_B,
  ...ENDPOINT_ROWS_C,
];
