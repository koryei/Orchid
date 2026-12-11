/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** JSON scalar. */
export type JsonPrimitive = string | number | boolean | null;

/** Free-form JSON object decoded from an API payload. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Any JSON value produced by the Ritc API. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query parameters appended to an endpoint URL. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Per-call payload describing path, query and body values. */
export interface CallParams {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `Authorization` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Credential refresher invoked once for a burst of 401 responses.
   *
   * Concurrent callers share a single in-flight refresh (single-flight), so a
   * token cannot be refreshed twice in parallel or leak a stale value.
   */
  refreshAuth?: () => Promise<string>;
}
