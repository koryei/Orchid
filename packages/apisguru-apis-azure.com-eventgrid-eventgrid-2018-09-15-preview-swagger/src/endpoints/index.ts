import { ENDPOINT_ROWS_PART_1 } from "./part-1";
import { ENDPOINT_ROWS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** The complete Azure EventGrid operation table (100% of the OpenAPI document). */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ...ENDPOINT_ROWS_PART_1,
  ...ENDPOINT_ROWS_PART_2,
];
