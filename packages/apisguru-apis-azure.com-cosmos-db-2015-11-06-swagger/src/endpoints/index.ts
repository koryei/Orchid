import type { EndpointSpec } from "./types";
import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";

/** Every operation of the Cosmos DB Resource Provider, in document order. */
export const ENDPOINT_TABLE: readonly EndpointSpec[] = [
  ...ENDPOINTS_PART_1,
  ...ENDPOINTS_PART_2,
  ...ENDPOINTS_PART_3,
];

export type { EndpointSpec } from "./types";
export { pathParamNames } from "./types";
