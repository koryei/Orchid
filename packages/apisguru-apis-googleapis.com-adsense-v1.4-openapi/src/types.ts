/** Shared types for the AdSense v1.4 SDK and MCP server. */

/** One row of the generated endpoint table: [METHOD, path template, operationId]. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Public endpoint descriptor exported as `SDK_ENDPOINTS`. */
export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Values accepted for query string parameters. */
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[];

/** Arguments accepted by a single SDK request. */
export interface EndpointArgs {
  /** Values for the `{name}` placeholders of the path template. */
  params?: Record<string, string | number | boolean | undefined>;
  /** Query string parameters; `undefined` entries are omitted. */
  query?: Record<string, QueryValue | undefined>;
  /** JSON request body. */
  body?: unknown;
  /** Extra request headers. */
  headers?: Record<string, string>;
  /** Caller owned abort signal. */
  signal?: AbortSignal;
}
