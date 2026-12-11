import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";
import { ENDPOINTS_PART_4 } from "./part-4";
import type { EndpointRow } from "./types";

/** Every operation of the Gitea API, in OpenAPI document order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
  ...ENDPOINTS_PART_4,
];

export { pathParams, type EndpointRow } from "./types";
