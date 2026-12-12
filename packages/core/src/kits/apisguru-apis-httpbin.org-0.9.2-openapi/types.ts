/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form query map, mirroring httpbin's `freeform` query parameters. */
export type Query = Record<string, QueryValue>;

/** Structured JSON value returned by httpbin. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** How a response body should be decoded. */
export type ResponseKind = "auto" | "json" | "text" | "blob" | "arrayBuffer";

/** Per-call options. */
export interface RequestOptions {
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Query-string parameters appended to the URL. */
  query?: Query;
  /** Request payload, JSON encoded unless it is already a string. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Redirect handling, defaults to `follow`. */
  redirect?: RequestRedirect;
  /** Response decoding strategy, defaults to content-type sniffing. */
  as?: ResponseKind;
}

/** Constructor options for {@link HttpbinClient}. */
export interface ClientOptions {
  /** API root, defaults to the httpbin.org production server. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for exponential backoff in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Upper bound for a server supplied `Retry-After` in milliseconds (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Maximum accepted JSON payload size in bytes (default 1 MiB). */
  maxBodyBytes?: number;
  /** Maximum accepted JSON nesting depth (default 64). */
  maxDepth?: number;
}

/** Body of the `POST`/`PUT` `/redirect-to` operations. */
export interface RedirectToBody {
  url: string;
  status_code?: number;
}
