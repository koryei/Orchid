import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";
import type { EndpointSpec } from "./types";

export type { EndpointSpec } from "./types";

/** Full operation table: 100% of the OpenAPI document's paths and methods. */
export const ENDPOINT_TABLE: readonly EndpointSpec[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
];
