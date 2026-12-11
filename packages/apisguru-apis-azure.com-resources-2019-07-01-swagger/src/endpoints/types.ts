/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact table row: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
