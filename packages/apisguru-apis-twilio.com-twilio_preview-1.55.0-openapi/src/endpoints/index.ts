import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { EndpointRow } from "./row";

export type { EndpointRow } from "./row";
export { pathParams, r } from "./row";

/** 100% of the operations of the OpenAPI document, in document order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2];
