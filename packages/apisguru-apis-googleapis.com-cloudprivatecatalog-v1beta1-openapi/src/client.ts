/**
 * Zero-dependency TypeScript SDK for the Google Cloud Private Catalog API
 * v1beta1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-cloudprivatecatalog-v1beta1-openapi.json`.
 */
import type {
  SearchCatalogsResponse,
  SearchProductsResponse,
  SearchQueryParams,
  SearchVersionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link PrivateCatalogClient}. */
export interface PrivateCatalogClientOptions {
  /** API root, defaults to `https://cloudprivatecatalog.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token sent as a bearer credential. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Google API key sent as the `key` query parameter when no token is present. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** Request body, serialized as JSON unless it is a `BodyInit` value. */
  body?: BodyInit | unknown;
  /** Additional headers for this request only. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class PrivateCatalogApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PrivateCatalogApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://cloudprivatecatalog.googleapis.com";

/** Maps camelCase SDK query fields to their wire names. */
const QUERY_PARAM_NAMES: Record<string, string> = {
  xgafv: "$.xgafv",
  oauthToken: "oauth_token",
  accessToken: "access_token",
  uploadProtocol: "upload_protocol",
  pageSize: "pageSize",
  pageToken: "pageToken",
  query: "query",
  callback: "callback",
  alt: "alt",
  key: "key",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  fields: "fields",
  uploadType: "uploadType",
};

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a path parameter, segment by segment, rejecting empty segments,
 * dot segments, percent escapes and control characters so a caller-supplied
 * value can never escape its position in the URL.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal), then appends the
 * query string.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      const wireName = QUERY_PARAM_NAMES[key] ?? key;
      url.searchParams.set(wireName, String(value));
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof PrivateCatalogApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toWireQuery(params: SearchQueryParams = {}): Record<string, string | number | boolean | undefined> {
  return {
    pageSize: params.pageSize,
    pageToken: params.pageToken,
    query: params.query,
    xgafv: params.xgafv,
    oauthToken: params.oauthToken,
    callback: params.callback,
    alt: params.alt,
    key: params.key,
    accessToken: params.accessToken,
    uploadProtocol: params.uploadProtocol,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    fields: params.fields,
    uploadType: params.uploadType,
  };
}

/** Typed client for the Google Cloud Private Catalog API v1beta1. */
export class PrivateCatalogClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: PrivateCatalogClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = { ...opts.query };
    if (this.apiKey !== undefined && query.key === undefined && this.token === undefined && this.getToken === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof PrivateCatalogApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof URLSearchParams || opts.body instanceof FormData) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new PrivateCatalogApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- search operations --------------------------------------------------

  /**
   * `GET /v1beta1/{resource}/catalogs:search`
   *
   * Searches the catalogs a consumer can access within the given resource
   * context (`projects/{id}`, `folders/{id}` or `organizations/{id}`).
   */
  searchCatalogs(resource: string, params: SearchQueryParams = {}): Promise<SearchCatalogsResponse> {
    return this.request<SearchCatalogsResponse>("GET", "/v1beta1/{resource}/catalogs:search", {
      pathParams: { resource },
      query: toWireQuery(params),
    });
  }

  /**
   * `GET /v1beta1/{resource}/products:search`
   *
   * Searches the products a consumer can access within the given resource
   * context.
   */
  searchProducts(resource: string, params: SearchQueryParams = {}): Promise<SearchProductsResponse> {
    return this.request<SearchProductsResponse>("GET", "/v1beta1/{resource}/products:search", {
      pathParams: { resource },
      query: toWireQuery(params),
    });
  }

  /**
   * `GET /v1beta1/{resource}/versions:search`
   *
   * Searches the versions a consumer can access within the given resource
   * context.
   */
  searchVersions(resource: string, params: SearchQueryParams = {}): Promise<SearchVersionsResponse> {
    return this.request<SearchVersionsResponse>("GET", "/v1beta1/{resource}/versions:search", {
      pathParams: { resource },
      query: toWireQuery(params),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK:
 * one entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/v1beta1/{resource}/catalogs:search",
    operationId: "cloudprivatecatalog.organizations.catalogs.search",
  },
  {
    method: "GET",
    path: "/v1beta1/{resource}/products:search",
    operationId: "cloudprivatecatalog.organizations.products.search",
  },
  {
    method: "GET",
    path: "/v1beta1/{resource}/versions:search",
    operationId: "cloudprivatecatalog.organizations.versions.search",
  },
];
