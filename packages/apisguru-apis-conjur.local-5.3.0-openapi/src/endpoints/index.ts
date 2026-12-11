import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Every operation of the Conjur OpenAPI document, in document order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

export { fillPath, pathParameters } from "./types";
export type { EndpointRow, PathParameter } from "./types";
