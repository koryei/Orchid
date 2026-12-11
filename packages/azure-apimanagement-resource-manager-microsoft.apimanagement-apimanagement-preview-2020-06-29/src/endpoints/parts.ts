import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import type { EndpointRow } from "../types";

/** Every endpoint row of the specification, grouped in small table files. */
export const ENDPOINT_PARTS: readonly (readonly EndpointRow[])[] = [PART_1, PART_2, PART_3];
