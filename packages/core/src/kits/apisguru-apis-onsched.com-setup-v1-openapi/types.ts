/**
 * Public types of the OnSched Setup SDK, shared by the client, the MCP server
 * and the endpoint table.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Arbitrary JSON payload accepted or returned by the API. */
export type JsonValue = JsonObject | JsonValue[] | string | number | boolean | null;

/** JSON object with string keys. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Request body accepted by the SDK (any JSON-serialisable value). */
export type RequestBody = unknown;

/** Per-operation parameter bag: path params, query params and body. */
export interface OperationParams {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: RequestBody;
}

/** Constructor options for the OnSched Setup client. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}
