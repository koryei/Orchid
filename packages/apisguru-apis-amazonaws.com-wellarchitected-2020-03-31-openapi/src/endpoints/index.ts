/**
 * The complete operation table of the AWS Well-Architected Tool API.
 *
 * Rows are parsed once at module load into {@link ROWS}; every consumer
 * (SDK endpoint manifest, client methods, MCP tools) derives its surface from
 * this single source of truth.
 */
import { ROWS_A } from "./part-1";
import { ROWS_B } from "./part-2";
import type { Row } from "./row";

/** Raw row strings, in OpenAPI document order. */
export const ROW_LINES: readonly string[] = [...ROWS_A, ...ROWS_B];

/** Parses one row string such as `"GET /lenses ListLenses NextToken"`. */
export function parseRow(line: string): Row {
  const parts = line.split(" ");
  const method = parts[0] ?? "";
  const path = parts[1] ?? "";
  const name = parts[2] ?? "";
  const query = parts[3];
  if (method.length === 0 || path.length === 0 || name.length === 0) {
    throw new Error(`Malformed endpoint row: ${line}`);
  }
  const row: { n: string; m: string; p: string; q?: readonly string[] } = { n: name, m: method, p: path };
  if (query !== undefined) {
    row.q = query.split(",");
  }
  return row;
}

/** Every operation, parsed. */
export const ROWS: readonly Row[] = ROW_LINES.map(parseRow);
