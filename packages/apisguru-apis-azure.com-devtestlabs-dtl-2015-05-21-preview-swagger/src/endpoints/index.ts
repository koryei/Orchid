import type { EndpointRow } from "./base";
import { PART_ONE } from "./part-1";
import { PART_TWO } from "./part-2";
import { PART_THREE } from "./part-3";

/** Every operation of the DevTest Labs 2015-05-21-preview OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_ONE, ...PART_TWO, ...PART_THREE];
