import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { EndpointRow } from "./types";

export type { EndpointRow };

/** Every operation of the NaviPlan Fact Finder OpenAPI document, in spec order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];
