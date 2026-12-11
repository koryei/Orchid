/**
 * The complete endpoint table, assembled from the parts.
 */
import { ENDPOINTS_PART_1 } from "./part-1.js";
import { ENDPOINTS_PART_2 } from "./part-2.js";
import type { EndpointRow } from "./types.js";

export const ENDPOINT_TABLE: readonly EndpointRow[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2];

export { ENDPOINTS_PART_1, ENDPOINTS_PART_2 };
export { pathParams, toolName } from "./types.js";
export type { EndpointRow } from "./types.js";
