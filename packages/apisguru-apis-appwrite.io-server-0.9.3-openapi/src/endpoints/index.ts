import { PART_1 } from "./part-1";
import { PART_2 } from "./part-2";
import { PART_3 } from "./part-3";
import { PART_4 } from "./part-4";
import { PART_5 } from "./part-5";
import type { Row } from "./types";

export type { Row };

/**
 * Every operation of the Appwrite server OpenAPI document, grouped by service.
 * 95 `(METHOD, path)` pairs in total.
 */
export const ROWS: readonly Row[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4, ...PART_5];
