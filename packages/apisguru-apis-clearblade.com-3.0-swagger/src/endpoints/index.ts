import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";
import type { EndpointRow } from "./types";

export type { EndpointRow };

/** The full ClearBlade operation table (100% of the OpenAPI document). */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];
