/**
 * Endpoint rows 1-14 of the document were folded into `src/rows.ts`, which
 * holds the whole table; this module re-exports that slice for deep imports.
 */
import type { EndpointRow } from "../types";
import { ROWS } from "../rows";

/** First half of the route table (rows 1-14). */
export const PART_1: readonly EndpointRow[] = ROWS.slice(0, 14);
