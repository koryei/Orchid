/**
 * Combined endpoint table for the Big Red Cloud v1 API.
 */

import { ENDPOINT_ROWS_PART_1, type EndpointRow } from "./part-1.js";
import { ENDPOINT_ROWS_PART_2 } from "./part-2.js";

export type { EndpointRow };

export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ...ENDPOINT_ROWS_PART_1,
  ...ENDPOINT_ROWS_PART_2,
];
