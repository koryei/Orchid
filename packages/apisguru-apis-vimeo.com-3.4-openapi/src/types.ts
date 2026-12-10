/**
 * Shared type vocabulary for the Vimeo API v3.4 SDK and MCP server.
 */

/** A JSON-compatible primitive accepted for path parameters. */
export type PathValue = string | number | boolean;

/** A JSON-compatible primitive accepted for query parameters. */
export type QueryValue = string | number | boolean | undefined;

/** Query string values, keyed by the OpenAPI parameter name. */
export type Query = Record<string, QueryValue>;

/** Path parameter values, keyed by the OpenAPI template variable name. */
export type PathParams = Record<string, PathValue>;

/** Arbitrary JSON request body accepted by write endpoints. */
export type Body = unknown;

/** A single OpenAPI operation implemented by this package. */
export interface OperationInfo {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by {@link VimeoClient.request}. */
export interface RequestOptions {
  pathParams?: PathParams;
  query?: Query;
  body?: Body;
  headers?: Record<string, string>;
}
