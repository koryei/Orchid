/**
 * Shape of a single OpenAPI operation row.
 *
 * The whole SDK and MCP surface is generated from these compact rows, which
 * keeps the source small and guarantees that both surfaces cover exactly the
 * same `(METHOD, path)` pairs.
 */
export type Row = readonly [
  /** Upper-case HTTP method. */
  method: string,
  /** Templated path, e.g. `/teams/{teamId}/memberships`. */
  path: string,
  /** `operationId` from the OpenAPI document. */
  operationId: string,
];
