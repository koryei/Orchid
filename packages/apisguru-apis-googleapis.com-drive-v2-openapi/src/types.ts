/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact table row: `[METHOD, path, operationId]`.
 *
 * The whole endpoint table is stored as tuples so the minified bundle stays
 * small and every operation costs one short line.
 */
export type EndpointTuple = readonly [method: string, path: string, operationId: string];
