/**
 * Zero-dependency TypeScript SDK for the DropX e-commerce intelligence API
 * (`apisguru-apis-dropx.io-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the DropX OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/products/", operationId: "getProductDetails" },
  { method: "GET", path: "/products/link-search", operationId: "linkSearchProducts" },
  { method: "GET", path: "/products/link-search-v2", operationId: "linkSearchProductsV2" },
  { method: "GET", path: "/products/search", operationId: "searchProducts" },
  { method: "GET", path: "/products/search-v2", operationId: "searchProductsV2" },
  { method: "GET", path: "/products/title-search", operationId: "titleSearchProducts" },
  { method: "GET", path: "/users/usage", operationId: "getUsage" },
];

/** API root taken from the `servers` block of the OpenAPI document. */
export const DEFAULT_BASE_URL = "http://dropx.io/api/v1";

/** Header carrying the DropX app token (`api_key` security scheme). */
export const AUTH_HEADER = "access_token";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value returned by the DropX API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `http://dropx.io/api/v1`. */
  baseUrl?: string;
  /** App token sent in the `access_token` header. */
  accessToken?: string;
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

/** Parameters for `GET /products/`. */
export interface ProductDetailsParams {
  /** Search array of product ids (required by the API). */
  pids: string | readonly string[];
}

/** Parameters for `GET /products/link-search` and `/products/link-search-v2`. */
export interface LinkSearchParams {
  /** Product URL, url encoded (required by the API). */
  url: string;
  /** Comma separated e-commerce providers used to filter the response. */
  providers?: string;
}

/** Parameters for `GET /products/search`, `/products/search-v2` and `/products/title-search`. */
export interface SearchParams {
  /** Search terms describing a product sold online (required by the API). */
  term: string;
  /** Comma separated e-commerce providers used to filter the response. */
  providers?: string;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function requireParam(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required parameter: ${name}`);
  }
  return value;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function joinPids(pids: string | readonly string[]): string {
  return typeof pids === "string" ? pids : pids.join(",");
}

/**
 * Typed client for the DropX e-commerce intelligence API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.DROPX_TOKEN });
 * const usage = await client.getUsage();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /products/` — product details for the given product ids. */
  async getProductDetails(
    params: ProductDetailsParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/products/",
      { pids: requireParam("pids", joinPids(params.pids)) },
      options
    );
  }

  /** `GET /products/link-search` — products similar to a product link, one per provider. */
  async linkSearchProducts(
    params: LinkSearchParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/products/link-search",
      { url: requireParam("url", params.url), providers: params.providers },
      options
    );
  }

  /** `GET /products/link-search-v2` — v2 similar-product lookup by product link. */
  async linkSearchProductsV2(
    params: LinkSearchParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/products/link-search-v2",
      { url: requireParam("url", params.url), providers: params.providers },
      options
    );
  }

  /** `GET /products/search` — one unique result per tracked provider for a title. */
  async searchProducts(params: SearchParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/products/search",
      { term: requireParam("term", params.term), providers: params.providers },
      options
    );
  }

  /** `GET /products/search-v2` — v2 title search, one unique result per provider. */
  async searchProductsV2(params: SearchParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/products/search-v2",
      { term: requireParam("term", params.term), providers: params.providers },
      options
    );
  }

  /** `GET /products/title-search` — list of product ids matching a title. */
  async titleSearchProducts(
    params: SearchParams,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request(
      "GET",
      "/products/title-search",
      { term: requireParam("term", params.term) },
      options
    );
  }

  /** `GET /users/usage` — API request consumption details. */
  async getUsage(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/users/usage", {}, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<JsonValue> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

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
        if (this.accessToken !== undefined) {
          headers.set(AUTH_HEADER, sanitizeHeaderValue(this.accessToken));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as JsonValue;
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
        lastError = error;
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

    if (lastError instanceof Error) {
      throw lastError;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
