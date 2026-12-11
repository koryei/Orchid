import type { EndpointRow } from "../types";
import { ENDPOINT_ROWS_PART_1 } from "./part-1";
import { ENDPOINT_ROWS_PART_2 } from "./part-2";

/** Every operation of the AdSense Management API v1.4, in discovery document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINT_ROWS_PART_1, ...ENDPOINT_ROWS_PART_2];

export { ENDPOINT_ROWS_PART_1, ENDPOINT_ROWS_PART_2 };
