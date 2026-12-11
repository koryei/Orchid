import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";
import type { EndpointRow } from "./types";

/** Every operation of the BeezUP OpenAPI document, in document order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
];

export { pathParameters } from "./types";
export type { EndpointRow } from "./types";
