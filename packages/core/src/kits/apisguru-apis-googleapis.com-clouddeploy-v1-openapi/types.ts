/**
 * Primitive request, option and envelope types for the Cloud Deploy SDK.
 *
 * Only Web Standards are referenced here (`fetch`, `URL`, `Headers`,
 * `AbortController`), so the SDK stays free of runtime dependencies.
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

/** Path parameters substituted into the endpoint template. */
export type PathParams = Readonly<Record<string, string>>;

/** Query parameters of a request. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller abort signal forwarded to the in-flight request. */
  signal?: AbortSignal;
}

/** Fully generic request description accepted by the client. */
export interface OperationInput extends RequestOptions {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

/** Constructor options for the Cloud Deploy client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /**
   * Async bearer-token source; concurrent callers share a single in-flight
   * refresh, so a burst of requests can never race the token endpoint.
   */
  tokenProvider?: () => Promise<string>;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** Common Google API query parameters present on every path. */
export interface GlobalQuery {
  [param: string]: QueryValue;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Pagination parameters shared by collection endpoints. */
export interface PageQuery extends GlobalQuery {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Generic collection response envelope. */
export interface Page<T> {
  readonly nextPageToken?: string;
  readonly unreachable?: string[];
  readonly items?: T[];
}

/** A long-running operation returned by mutating endpoints. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Record<string, unknown>;
  readonly error?: Status;
  readonly response?: Record<string, unknown>;
}

/** Logical error model used by `Operation.error`. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: Record<string, unknown>[];
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}
