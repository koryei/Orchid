/** JSON-compatible request payload. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** `Xero-Tenant-Id` header (required by the API). */
  tenantId?: string;
  /** `If-Modified-Since` header for incremental reads. */
  ifModifiedSince?: string;
  /** `where` filter expression. */
  where?: string;
  /** `order` sort expression. */
  order?: string;
  /** 1-based page number. */
  page?: number;
}

/** Query parameters accepted by `GET /SuperfundProducts`. */
export interface SuperfundProductsOptions extends RequestOptions {
  /** The ABN of the Regulated SuperFund. */
  ABN?: string;
  /** The USI of the Regulated SuperFund. */
  USI?: string;
}

/** Per-call options accepted by list/detail reads. */
export interface ListOptions extends RequestOptions {}

/** Per-call options accepted by creates and updates. */
export interface WriteOptions extends RequestOptions {}

/** Envelope shared by every Xero Payroll AU response. */
export interface PayrollEnvelope {
  readonly Id?: string;
  readonly Status?: string;
  readonly ProviderName?: string;
  readonly DateTimeUTC?: string;
}

/** Validation error entry returned by the API. */
export interface ValidationError {
  readonly Message?: string;
}

/** The object returned for a bad request. */
export interface APIException {
  readonly ErrorNumber?: number;
  readonly Type?: string;
  readonly Message?: string;
}
