import { ENDPOINTS_1 } from "./part-1";
import { ENDPOINTS_2 } from "./part-2";
import { ENDPOINTS_3 } from "./part-3";
import { ENDPOINTS_4 } from "./part-4";
import { ENDPOINTS_5 } from "./part-5";
import type { EndpointSpec } from "./types";

/** Every operation of the Azure Batch service OpenAPI document, in spec order. */
export const ALL_ENDPOINTS: readonly EndpointSpec[] = [
  ...ENDPOINTS_1,
  ...ENDPOINTS_2,
  ...ENDPOINTS_3,
  ...ENDPOINTS_4,
  ...ENDPOINTS_5
];

export type { EndpointSpec };
