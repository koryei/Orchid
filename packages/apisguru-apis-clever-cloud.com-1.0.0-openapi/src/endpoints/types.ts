/**
 * Table representation of the Clever-Cloud OpenAPI operations.
 *
 * Each row is `[pathTemplate, "METHOD METHOD ..."]`. The full endpoint list is
 * expanded from these rows so that neither the SDK nor the MCP server needs a
 * hand-written method per operation.
 */

/** One table row: a path template and the HTTP methods served on it. */
export type EndpointRow = readonly [path: string, methods: string];

/** A single OpenAPI operation exposed by the SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
