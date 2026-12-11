/** Supported HTTP methods of the iQualify Management API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation: [METHOD, path template, operationId]. */
export type EndpointRow = readonly [HttpMethod, string, string];

/** Normalised endpoint descriptor used by the SDK and the MCP server. */
export interface EndpointDescriptor {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar or list value accepted in a query string. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number | boolean)[]
  | undefined;

/** Path parameters keyed by the template placeholder name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Query parameters keyed by their wire name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Per-call options shared by every generated SDK method. */
export interface RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Client configuration. */
export interface ClientOptions {
  /** API root, e.g. https://api.iqualify.com/v1 */
  readonly baseUrl?: string;
  /** Value sent in the Authorization header. */
  readonly apiKey?: string;
  /** Request timeout in milliseconds (default 30000). */
  readonly timeoutMs?: number;
  /** Fetch implementation, defaults to the global fetch. */
  readonly fetch?: FetchLike;
}

/** Minimal fetch signature so the SDK stays runtime-agnostic. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Manifest entry exported as SDK_ENDPOINTS. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}
