import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { EndpointRow } from "./types";

/** Every operation of the Amazon Elasticsearch Service OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];
