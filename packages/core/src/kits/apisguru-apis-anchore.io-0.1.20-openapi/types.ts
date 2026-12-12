/**
 * Shared types and the error class of the Anchore Engine SDK, extracted so the
 * package and the MCP server can both import them from `@factory/core`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | null
  | undefined;

/** Arbitrary JSON object returned by most Anchore operations. */
export type JsonObject = Record<string, unknown>;

/** Path parameter values substituted into `{placeholder}` segments. */
export type PathParams = Record<string, string | number | boolean>;

/** Parameters shared by every operation. */
export interface RequestParams {
  /** Query string parameters; arrays are joined with commas (OpenAPI `form`/`explode=false`). */
  query?: Record<string, QueryValue>;
  /** Path parameters substituted into `{placeholder}` segments. */
  pathParams?: PathParams;
  /** JSON request body. */
  body?: unknown;
  /** Raw request body, used instead of `body` (e.g. text, form data or binary content). */
  rawBody?: BodyInit;
  /** Content type for `rawBody` or `body` (defaults to `application/json` for `body`). */
  contentType?: string;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Optional basic-auth username. */
  username?: string;
  /** Optional basic-auth password paired with `username`. */
  password?: string;
  /** Default account scope sent as the `x-anchore-account` header. */
  account?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single retry delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API root of the Anchore Engine deployment. */
export const DEFAULT_BASE_URL = "https://engine.anchore.io/v1";
