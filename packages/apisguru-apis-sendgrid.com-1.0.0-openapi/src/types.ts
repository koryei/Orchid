/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path or body parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Per-request input: path params, query params, JSON body and transport controls. */
export interface RequestInput {
  /** Values substituted into `{placeholder}` segments of the endpoint path. */
  path?: Record<string, ParamValue>;
  /** Query-string parameters (undefined/null values are dropped). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Additional per-call headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Parsed HTTP response returned by {@link OrchidClient.request}. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Single-flight OAuth token source. `refresh` must be safe to call concurrently. */
export interface OAuthOptions {
  /** Fetch a fresh access token. Concurrent callers share one invocation. */
  refresh: () => Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static bearer token used for the `Authorization` header. */
  apiKey?: string;
  /** OAuth token source, used when no static `apiKey` is configured. */
  oauth?: OAuthOptions;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}
