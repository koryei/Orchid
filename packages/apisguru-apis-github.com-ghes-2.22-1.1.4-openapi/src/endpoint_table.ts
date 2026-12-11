/**
 * Compact endpoint table of the GitHub Enterprise Server 2.22 REST API,
 * assembled from the per-section literals in `endpoints/part-*.ts`.
 *
 * One line per OpenAPI path: `path CODES`, where `CODES` holds one letter per
 * HTTP method defined for that path (`G`ET, `P`OST, `U`(put), `A`(patch),
 * `D`ELETE, `H`EAD, `O`PTIONS).
 */
import { ENDPOINT_TABLE_PART_1 } from "./endpoints/part-1";
import { ENDPOINT_TABLE_PART_2 } from "./endpoints/part-2";
import { ENDPOINT_TABLE_PART_3 } from "./endpoints/part-3";

export { ENDPOINT_TABLE_PART_1, ENDPOINT_TABLE_PART_2, ENDPOINT_TABLE_PART_3 };

/** Full endpoint table of the API. */
export const ENDPOINT_TABLE: string =
  ENDPOINT_TABLE_PART_1 + ENDPOINT_TABLE_PART_2 + ENDPOINT_TABLE_PART_3;
