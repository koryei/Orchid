import type { EndpointRow } from "./types";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";

/** Every operation of the Service Fabric OpenAPI document (100% parity). */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3];
