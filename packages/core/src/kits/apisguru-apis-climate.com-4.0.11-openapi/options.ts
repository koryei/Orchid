/**
 * Wire types and per-call options of the Climate FieldView SDK.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Supplies a fresh OAuth2 access token; concurrent callers share one refresh. */
export type TokenProvider = () => Promise<string>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-Api-Key` header. */
  apiKey?: string;
  /** OAuth2 bearer access token sent as the `Authorization` header. */
  accessToken?: string;
  /** OAuth2 token provider; concurrent requests share a single-flight refresh. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Header paging controls shared by the list endpoints. */
export interface PagingParams {
  xNextToken?: string;
  xLimit?: number;
  fieldName?: string;
}

/** Filters accepted by the layer list endpoints. */
export interface LayerListParams {
  accept?: string;
  xNextToken?: string;
  xLimit?: number;
  resourceOwnerId?: string;
  occurredAfter?: string;
  occurredBefore?: string;
  updatedAfter?: string;
}

/** Headers accepted by the binary download endpoints. */
export interface DownloadParams {
  accept?: string;
  range?: string;
}

/** Headers required by the chunked upload endpoint. */
export interface ChunkedUploadParams {
  contentRange: string;
  contentType?: string;
  signal?: AbortSignal;
}
