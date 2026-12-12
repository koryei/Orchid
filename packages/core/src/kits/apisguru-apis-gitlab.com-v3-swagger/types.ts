/**
 * Public types shared by the GitLab v3 SDK, its MCP server and its helpers.
 */

/** HTTP verbs used by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** One method/operationId pair defined on a path template. */
export type Operation = readonly [method: HttpMethod, operationId: string];

/** A path template together with every operation defined on it. */
export type Route = readonly [path: string, operations: readonly Operation[]];

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://gitlab.com/api`. */
  baseUrl?: string;
  /** Private token sent in the `PRIVATE-TOKEN` header. */
  privateToken?: string;
  /** Query parameter name used instead of the header when set (e.g. `private_token`). */
  tokenQueryParam?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff wait in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Caller supplied abort signal, forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
}

/** Arguments shared by every generated SDK method. */
export interface CallArgs {
  /** Values for `{param}` placeholders of the path template. */
  path?: Record<string, string | number | boolean>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue | readonly QueryValue[]>;
  /** Form-urlencoded request body. */
  body?: Record<string, QueryValue | readonly QueryValue[]>;
  /** Raw multipart body parts (used by upload endpoints). */
  form?: FormData;
  /** Per-call options. */
  options?: RequestOptions;
}

/** Response wrapper returned by the raw request entry point. */
export interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
  readonly data: unknown;
}
