import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import type { EndpointRow } from "./rows";

/** The complete endpoint table: 100% of the OpenAPI operations. */
export const ENDPOINTS: readonly EndpointRow[] = [...PART_1, ...PART_2];
