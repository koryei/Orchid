/** One OpenAPI operation exposed by this SDK. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact table row: HTTP method, path suffix below the workspace resource
 * root, and the OpenAPI `operationId`.
 */
export type EndpointTuple = readonly [method: string, tail: string, operationId: string];
