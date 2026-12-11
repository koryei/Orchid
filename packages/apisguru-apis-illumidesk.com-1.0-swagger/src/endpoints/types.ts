/** Shape of one OpenAPI operation row in the endpoint table. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Build a table row. */
export function row(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}
