/** One OpenAPI operation: `[METHOD, pathTemplate, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** A fully described endpoint. */
export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
