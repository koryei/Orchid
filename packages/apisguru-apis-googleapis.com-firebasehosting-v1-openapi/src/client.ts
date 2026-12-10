/**
 * Zero-dependency TypeScript SDK for the Firebase Hosting API (v1).
 *
 * Runtime dependencies are Web Standards only: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "firebasehosting.projects.sites.customDomains.operations.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "firebasehosting.operations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "firebasehosting.projects.sites.customDomains.operations.cancel",
  },
];

/** Default API root, taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://firebasehosting.googleapis.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** `google.rpc.Status` - a logical error model for REST and RPC APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** `google.longrunning.Operation` - the result of a long-running API call. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: Record<string, unknown>;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: Record<string, unknown>;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A generic empty message, returned by delete and cancel. */
export type EmptyMessage = Record<string, unknown>;

/** The request message for `Operations.CancelOperation`. */
export type CancelOperationRequest = Record<string, unknown>;

/**
 * Discovery query parameters accepted by every operation of the API.
 * The wire names are documented in the OpenAPI `components.parameters`.
 */
export interface CommonQuery {
  /** `$.xgafv` - V1 error format. */
  readonly xgafv?: "1" | "2";
  /** `access_token` - OAuth access token. */
  readonly accessToken?: string;
  /** `alt` - data format for the response. */
  readonly alt?: "json" | "media" | "proto";
  /** `callback` - JSON-P callback name. */
  readonly callback?: string;
  /** `fields` - selector of the fields to include in a partial response. */
  readonly fields?: string;
  /** `key` - API key identifying the project. */
  readonly key?: string;
  /** `oauth_token` - OAuth 2.0 token for the current user. */
  readonly oauthToken?: string;
  /** `prettyPrint` - indent the response with line breaks. */
  readonly prettyPrint?: boolean;
  /** `quotaUser` - alternate quota identity, at most 40 characters. */
  readonly quotaUser?: string;
  /** `uploadType` - legacy upload protocol, e.g. `media`. */
  readonly uploadType?: string;
  /** `upload_protocol` - upload protocol, e.g. `raw` or `multipart`. */
  readonly uploadProtocol?: string;
}

/** Parameters accepted by {@link OrchidClient.listOperations}. */
export interface ListOperationsParams extends CommonQuery {
  /** The name of the operation's parent resource. */
  readonly name: string;
  /** The standard list filter. */
  readonly filter?: string;
  /** The standard list page size. */
  readonly pageSize?: number;
  /** The standard list page token. */
  readonly pageToken?: string;
}

/** Parameters accepted by {@link OrchidClient.deleteOperation}. */
export interface DeleteOperationParams extends CommonQuery {
  /** The name of the operation resource to delete. */
  readonly name: string;
}

/** Parameters accepted by {@link OrchidClient.cancelOperation}. */
export interface CancelOperationParams extends CommonQuery {
  /** The name of the operation resource to cancel. */
  readonly name: string;
  /** Optional cancellation payload sent as the JSON request body. */
  readonly body?: CancelOperationRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to {@link DEFAULT_BASE_URL}. */
  readonly baseUrl?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const COMMON_QUERY_NAMES: readonly (readonly [keyof CommonQuery, string])[] = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadType", "uploadType"],
  ["uploadProtocol", "upload_protocol"],
];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked in path parameter");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, token: string) => {
    const value = params[token];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${token}`);
    }
    return encodePathParam(value);
  });
}

function commonQueryToParams(query: CommonQuery): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const entry of COMMON_QUERY_NAMES) {
    const value = query[entry[0]];
    if (value !== undefined) {
      out[entry[1]] = value;
    }
  }
  return out;
}

function decodeBody(text: string, ok: boolean): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Firebase Hosting API.
 *
 * @example
 * const client = new OrchidClient();
 * const operations = await client.listOperations({ name: "projects/my-project" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/{name}` - lists operations matching the request filter. */
  async listOperations(
    params: ListOperationsParams,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    const path = fillPath("/v1/{name}", { name: params.name });
    const query: Record<string, QueryValue> = {
      ...commonQueryToParams(params),
      filter: params.filter,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<ListOperationsResponse>("GET", path, query, undefined, options);
  }

  /** `DELETE /v1/{name}` - deletes the operation resource. */
  async deleteOperation(
    params: DeleteOperationParams,
    options: RequestOptions = {}
  ): Promise<EmptyMessage> {
    const path = fillPath("/v1/{name}", { name: params.name });
    return this.request<EmptyMessage>("DELETE", path, commonQueryToParams(params), undefined, options);
  }

  /** `POST /v1/{name}:cancel` - asks the server to cancel an operation. */
  async cancelOperation(
    params: CancelOperationParams,
    options: RequestOptions = {}
  ): Promise<EmptyMessage> {
    const path = fillPath("/v1/{name}:cancel", { name: params.name });
    const body: CancelOperationRequest = params.body ?? {};
    return this.request<EmptyMessage>("POST", path, commonQueryToParams(params), body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted === true) {
        controller.abort();
      }
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const decoded = decodeBody(text, response.ok);

        if (response.ok) {
          return decoded as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, decoded);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
