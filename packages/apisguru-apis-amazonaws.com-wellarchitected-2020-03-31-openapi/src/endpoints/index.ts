/**
 * The complete operation table of the AWS Well-Architected Tool API.
 *
 * Rows are parsed once at module load into {@link ROWS}; every consumer
 * (SDK endpoint manifest, client methods, MCP tools) derives its surface from
 * this single source of truth.
 */
import { parseRows, type Row } from "@factory/core";
import { ROWS_A } from "./part-1";
import { ROWS_B } from "./part-2";

/** Raw row strings, in OpenAPI document order. */
export const ROW_LINES: readonly string[] = [...ROWS_A, ...ROWS_B];

/** Every operation, parsed. */
export const ROWS: readonly Row[] = parseRows(ROW_LINES);
