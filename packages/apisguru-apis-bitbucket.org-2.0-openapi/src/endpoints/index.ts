import type { EndpointRow } from "@factory/core/orchid";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";

/** Complete Bitbucket Cloud endpoint table, in OpenAPI document order. */
export const ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];
