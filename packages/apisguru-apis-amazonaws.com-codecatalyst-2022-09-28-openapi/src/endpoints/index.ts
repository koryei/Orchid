/**
 * Operation table of the Amazon CodeCatalyst API (2022-09-28).
 *
 * The rows of `part-1.ts` and `part-2.ts` are parsed once into
 * {@link OPERATIONS}; the SDK endpoint manifest, the MCP tool table and the
 * generated client methods are all derived from it, so a new operation is one
 * row rather than one hand-written method.
 */
import { parseOperationRows, type OperationRow } from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/route";
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/types";
import { OPERATION_ROWS_PART_1 } from "./part-1";
import { OPERATION_ROWS_PART_2 } from "./part-2";

export type { OperationRow };

/** Every operation row, in specification order. */
export const OPERATION_ROWS: readonly string[] = [
  ...OPERATION_ROWS_PART_1,
  ...OPERATION_ROWS_PART_2,
];

/** Parsed operations, in specification order. */
export const OPERATIONS: readonly OperationRow[] = parseOperationRows(OPERATION_ROWS);

/** Lookup of one operation by its operation id. */
export const OPERATION_BY_ID: ReadonlyMap<string, OperationRow> = new Map(
  OPERATIONS.map((op) => [op.operationId, op])
);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ({ method, path, operationId }) => ({ method, path, operationId })
);
