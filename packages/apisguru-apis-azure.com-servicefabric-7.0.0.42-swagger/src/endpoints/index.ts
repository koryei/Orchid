import type { Row } from "./row";
import { ENDPOINTS_PART_1 } from "./part-1";
import { ENDPOINTS_PART_2 } from "./part-2";
import { ENDPOINTS_PART_3 } from "./part-3";

export type { Row } from "./row";

/** Every OpenAPI operation of the Azure Service Fabric 7.0.0.42 specification. */
export const ENDPOINT_TABLE: readonly Row[] = [...ENDPOINTS_PART_1, ...ENDPOINTS_PART_2, ...ENDPOINTS_PART_3];
