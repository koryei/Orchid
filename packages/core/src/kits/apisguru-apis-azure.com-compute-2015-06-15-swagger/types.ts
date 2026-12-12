/** JSON object shape produced by an ARM control plane. */
export type JsonObject = { [key: string]: JsonValue };

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted by a query-presentation helper. */
export type QueryEntry = QueryValue;

/** Paged ARM list envelope. */
export type ListResult<T> = { value?: T[]; nextLink?: string };

/** Generic ARM resource envelope. */
export type Resource = {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: JsonObject;
};

/** HTTP verbs used by ARM APIs. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export type RequestOptions = { signal?: AbortSignal };

/** Parameters accepted by `invoke`. */
export type CallParams = RequestOptions & Record<string, unknown>;

/** One OpenAPI operation exposed by an SDK. */
export type EndpointSpec = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

/** One operation row: `[method, path, operationId, sdk method name]`. */
export type OperationRow = readonly [string, string, string, string];

/** Constructor options for an ARM client. */
export type ClientOptions = {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Subscription used when a call omits `subscriptionId`. */
  subscriptionId?: string;
  /** ARM `api-version`. */
  apiVersion?: string;
  /** Static bearer token or a provider invoked before every request. */
  token?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
};

/** Options shared by the low-level `send` executor. */
export type CallOptions = RequestOptions & {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
};
