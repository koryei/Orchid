import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";
import type { EndpointRow } from "./row";

/** Every operation of the spec, assembled from the small table files. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
];

export { fillPath, pathParamNames } from "./row";
export type { EndpointRow } from "./row";
