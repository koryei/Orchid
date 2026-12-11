/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact table row: `[METHOD, path, operationId]`.
 * The full endpoint manifest is derived from these rows at module load.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
