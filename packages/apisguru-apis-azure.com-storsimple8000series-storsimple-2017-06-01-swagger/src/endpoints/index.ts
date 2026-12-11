import type { EndpointRow } from "./types";
import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";

/** Every operation of the StorSimple 8000 series ARM API, in spec order. */
export const ENDPOINT_TABLE: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4];

export type { EndpointRow };
