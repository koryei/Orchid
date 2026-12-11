import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { EndpointRow } from "./types";

/** Complete operation table: 100% of the YouTube Data API v3 endpoints. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2];

export type { EndpointRow };
