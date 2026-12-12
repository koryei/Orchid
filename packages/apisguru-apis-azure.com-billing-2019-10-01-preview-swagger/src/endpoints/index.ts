import { ENDPOINT_ROWS_PART_1, type EndpointRow } from "./part-1";
import { ENDPOINT_ROWS_PART_2 } from "./part-2";

/** The complete endpoint table, one short row per OpenAPI operation. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...ENDPOINT_ROWS_PART_1, ...ENDPOINT_ROWS_PART_2];

export type { EndpointRow };
