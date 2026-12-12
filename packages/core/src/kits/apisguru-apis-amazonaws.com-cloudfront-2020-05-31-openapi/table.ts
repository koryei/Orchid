/**
 * Endpoint table of the Amazon CloudFront API (2020-05-31).
 *
 * Every OpenAPI operation is one short row: HTTP method, documented path,
 * operation id, extra declared parameters and whether it takes a body. The SDK
 * and the MCP server are both derived from these rows, so their surfaces can
 * never drift apart.
 */
import { parseParams } from "./param-tokens";
import { PART_1 } from "./table-part-1";
import { PART_2 } from "./table-part-2";
import type { EndpointSpec, OperationSpec } from "./types";

/** Every row of the table, in documented order. */
export const ROWS = [...PART_1, ...PART_2];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** The full operation table: endpoints plus declared parameters and body usage. */
export const SDK_OPERATIONS: readonly OperationSpec[] = ROWS.map(
  ([method, path, operationId, extras, hasBody]) => ({
    method,
    path,
    operationId,
    params: parseParams(path, extras),
    hasBody: hasBody === true,
  })
);

/** Operations indexed by operation id for O(1) dispatch. */
export const OPERATIONS: ReadonlyMap<string, OperationSpec> = new Map(
  SDK_OPERATIONS.map((op) => [op.operationId, op])
);
