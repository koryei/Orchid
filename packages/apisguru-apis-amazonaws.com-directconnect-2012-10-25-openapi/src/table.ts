/**
 * Assembled operation table of AWS Direct Connect (2012-10-25).
 *
 * The rows live in three files of this package; they are concatenated here so
 * the SDK client and the MCP server share one ordered source of truth.
 */
import {
  indexOperations,
  methodName,
  operationIds,
  parseEndpointRows,
  type OperationSpec,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/table";
import { ENDPOINT_ROWS_PART_1 } from "./endpoints/part-1";
import { ENDPOINT_ROWS_PART_2 } from "./endpoints/part-2";
import { ENDPOINT_ROWS_PART_3 } from "./endpoints/part-3";

/** Every operation of the API, in specification order. */
export const OPERATIONS: readonly OperationSpec[] = parseEndpointRows([
  ...ENDPOINT_ROWS_PART_1,
  ...ENDPOINT_ROWS_PART_2,
  ...ENDPOINT_ROWS_PART_3,
]);

/** Every operation id, in specification order. */
export const OPERATION_IDS: readonly string[] = operationIds(OPERATIONS);

/** Operations indexed by operation id. */
export const OPERATIONS_BY_ID: ReadonlyMap<string, OperationSpec> = indexOperations(OPERATIONS);

/** camelCase method name of one operation. */
export { methodName };

/** Looks up one operation, throwing when the id is unknown. */
export function requireOperation(operationId: string): OperationSpec {
  const operation = OPERATIONS_BY_ID.get(operationId);
  if (operation === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return operation;
}
