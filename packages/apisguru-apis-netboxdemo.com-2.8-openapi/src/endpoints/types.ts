/** A single row of the endpoint table: `[METHOD, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Fully expanded endpoint descriptor built from an {@link EndpointRow}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Tool name exposed by the semantic MCP server. */
  readonly name: string;
  /** Path parameter names extracted from `{braces}` in the path. */
  readonly pathParams: readonly string[];
  /** Query parameter names declared by the OpenAPI document for this operation. */
  readonly queryParams: readonly string[];
  /** Whether the operation declares a JSON request body in the OpenAPI document. */
  readonly hasBody: boolean;
  /** Short human readable description used by the MCP tool catalogue. */
  readonly description: string;
}
