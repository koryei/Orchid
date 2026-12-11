/**
 * Shared endpoint-table primitives for the Azure Data Factory SDK.
 *
 * Every OpenAPI operation is described by one short row so the SDK and the
 * MCP server can be generated from the table with a loop.
 */

/** One OpenAPI operation: HTTP method, templated path and operation id. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `/subscriptions/{subscriptionId}` prefix shared by most operations. */
export const SUB = "/subscriptions/{subscriptionId}";

/** Subscription-scoped provider prefix. */
export const PROVIDER = `${SUB}/providers/Microsoft.DataFactory`;

/** Factory-scoped resource prefix. */
export const FACTORY = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories`;

/** Compact row constructor keeping the endpoint tables one line per operation. */
export function r(method: string, path: string, operationId: string): EndpointRow {
  return { method, path, operationId };
}
