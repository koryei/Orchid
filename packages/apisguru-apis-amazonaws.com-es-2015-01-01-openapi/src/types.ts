/** A single operation of the Amazon Elasticsearch Service API. */
export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK request. */
export interface RequestOptions {
  /** Path template values keyed by their OpenAPI parameter name. */
  readonly pathParams?: Record<string, string>;
  /** Query string values; undefined values are dropped. */
  readonly query?: Record<string, string | number | boolean | undefined>;
  /** Extra request headers. */
  readonly headers?: Record<string, string>;
  /** JSON request body. */
  readonly body?: unknown;
  /** Abort signal for cancellation and timeouts. */
  readonly signal?: AbortSignal;
}

/** A normalized, transport independent HTTP response. */
export interface SDKResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Configuration for {@link createClient}. */
export interface ClientConfig {
  /** Base URL, for example https://es.us-east-1.amazonaws.com */
  readonly baseUrl: string;
  /** Headers merged into every request (for example signed auth headers). */
  readonly defaultHeaders?: Record<string, string>;
  /** Retry policy for throttling and server errors. */
  readonly retry?: RetryConfig;
  /** Injectable fetch implementation; defaults to the global fetch. */
  readonly fetch?: FetchLike;
}

/** Minimal fetch signature so the SDK stays dependency free. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** Retry policy used for 429/5xx responses and network failures. */
export interface RetryConfig {
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
}

/** Error raised when the service answers with a non 2xx status. */
export class SDKError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown, message?: string) {
    super(message ?? `request failed with status ${status}`);
    this.name = "SDKError";
    this.status = status;
    this.body = body;
  }
}
