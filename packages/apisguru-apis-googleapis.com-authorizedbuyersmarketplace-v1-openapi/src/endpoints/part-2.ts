/**
 * Endpoint rows 15-27 of the document were folded into `src/rows.ts`, which
 * holds the whole table; this module re-exports that slice for deep imports.
 */
import type { EndpointRow } from "../types";
import { ROWS } from "../rows";

/** Second half of the route table (rows 15-27). */
export const PART_2: readonly EndpointRow[] = ROWS.slice(14);
