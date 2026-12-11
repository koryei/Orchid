/** One OpenAPI operation exposed by the SDK and by the semantic MCP server. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
