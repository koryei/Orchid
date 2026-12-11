import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";
import type { EndpointRow } from "./prefix";

export type { EndpointRow } from "./prefix";

/** 100% of the `(METHOD, path)` operations of the Cosmos DB OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];
