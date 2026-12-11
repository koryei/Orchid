/** One OpenAPI operation described as a single table row. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
