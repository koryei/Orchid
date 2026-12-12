/**
 * Public type surface of the OpenChannel Market SDK client: Web-Standard
 * transport types, client options and the JSON shapes the API returns.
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
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters keyed by OpenAPI parameter name. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number>;

/** JSON object shape shared by every response payload. */
export type JsonObject = Record<string, unknown>;

/** A paginated OpenChannel result set (`{ count, list, pageNumber, pages }`). */
export interface JsonPage {
  count?: number;
  list?: JsonObject[];
  pageNumber?: number;
  pages?: number;
}

/** Nested `[timestamp, value]` pairs returned by the statistics series endpoint. */
export type StatSeries = Array<[number, number]>;

/** Signed URL returned by the private file download endpoint. */
export interface FileDownload {
  url?: string;
}

/** Async access-token source; concurrent callers share one in-flight refresh. */
export type TokenProvider = () => Promise<string>;

/** Constructor options for the OpenChannel client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** HTTP basic-auth user (the OpenChannel market key). */
  username?: string;
  /** HTTP basic-auth password. */
  password?: string;
  /** Static bearer token used when no basic-auth credentials are given. */
  token?: string;
  /** Bearer-token refresh callback (single-flight, retried once on 401). */
  getToken?: TokenProvider;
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

/** Shared pagination and filtering parameters of list operations. */
export interface ListParams {
  query?: string;
  sort?: string;
  pageNumber?: number;
  limit?: number;
}

/** Mutable fields shared by developer and user records. */
export interface DeveloperFields {
  type?: string;
  email?: string;
  username?: string;
  name?: string;
  customData?: string;
}
