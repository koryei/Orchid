/**
 * The Cloud Deploy endpoint table: every OpenAPI operation as one short row,
 * split over small files and concatenated here.
 */
import type { EndpointRow } from "./row";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";

/** Every operation of the Cloud Deploy v1 OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2];

export type { EndpointRow };
