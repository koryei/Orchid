/**
 * Public types of the ThreatJammer.com User API SDK.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with arbitrary but safe values. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the regional ThreatJammer API host. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Low-level request description accepted by the client. */
export interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly form?: FormData;
  readonly headers?: Record<string, string>;
}

/** Pagination parameters shared by every paged endpoint. */
export interface PageParams {
  page?: number;
  pageSize?: number;
}
