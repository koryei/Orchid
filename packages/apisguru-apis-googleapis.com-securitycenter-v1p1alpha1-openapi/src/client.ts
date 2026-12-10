/**
 * Zero-dependency TypeScript SDK for the Google Security Command Center API
 * (`v1p1alpha1`), generated from
 * `specs/valid/apisguru-apis-googleapis.com-securitycenter-v1p1alpha1-openapi.json`.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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
    path: "/v1p1alpha1/{name}",
    operationId: "securitycenter.organizations.operations.delete",
  },
  {
    method: "GET",
    path: "/v1p1alpha1/{name}",
    operationId: "securitycenter.organizations.operations.list",
  },
  {
    method: "POST",
    path: "/v1p1alpha1/{name}:cancel",
    operationId: "securitycenter.organizations.operations.cancel",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of query-string parameters. */
export type QueryParams = Record<string, QueryValue>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** The `Status` error model returned by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A generic empty message (`google.protobuf.Empty`). */
export type Empty = Record<string, never>;

/** Common Google API system query parameters accepted by every operation. */
export type SystemQuery = QueryParams & {
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Required unless an OAuth 2.0 token is provided. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side quota accounting. */
  quotaUser?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Legacy upload protocol (media, multipart). */
  uploadType?: string;
  /** Upload protocol (raw, multipart). */
  upload_protocol?: string;
};

/** Query parameters for `Operations.ListOperations`. */
export type ListOperationsQuery = SystemQuery & {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
};

/** Constructor options for {@link SecurityCenterClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization`. */
  accessToken?: string;
  /** API key sent as `X-Goog-Api-Key`. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://securitycenter.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\\]/.test(raw) || raw.includes("..") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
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

/**
 * Typed client for the Google Security Command Center API (`v1p1alpha1`).
 *
 * @example
 * const client = new SecurityCenterClient({ accessToken: token });
 * const operations = await client.listOperations("organizations/123");
 */
export class SecurityCenterClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.accessToken) {
      headers["Authorization"] = `Bearer ${options.accessToken}`;
    }
    if (options.apiKey) {
      headers["X-Goog-Api-Key"] = options.apiKey;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: QueryParams
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `DELETE /v1p1alpha1/{name}` (`securitycenter.organizations.operations.delete`)
   * Deletes a long-running operation.
   */
  async deleteOperation(
    name: string,
    query: SystemQuery = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1p1alpha1/{name}", { name }, query, options);
  }

  /**
   * `GET /v1p1alpha1/{name}` (`securitycenter.organizations.operations.list`)
   * Lists operations that match the specified filter in the request.
   */
  async listOperations(
    name: string,
    query: ListOperationsQuery = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1p1alpha1/{name}",
      { name },
      query,
      options
    );
  }

  /**
   * `POST /v1p1alpha1/{name}:cancel` (`securitycenter.organizations.operations.cancel`)
   * Starts asynchronous cancellation on a long-running operation.
   */
  async cancelOperation(
    name: string,
    query: SystemQuery = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1p1alpha1/{name}:cancel", { name }, query, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryParams | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SecurityCenterClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityCenterClient {
  return new SecurityCenterClient(options);
}
