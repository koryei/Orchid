/** One OpenAPI operation described as a compact table row. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
