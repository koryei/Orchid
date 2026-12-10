/**
 * Zero-dependency TypeScript SDK for the Shop product search API
 * (`apisguru-apis-shop.app-v1-openapi`).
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
  { method: "GET", path: "/openai/details", operationId: "details" },
  { method: "GET", path: "/openai/search", operationId: "search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One product returned by the search and details endpoints. */
export interface Product {
  readonly title?: string;
  readonly description?: string;
  readonly price?: number;
  readonly currency_code?: string;
  readonly url?: string;
}

/** Envelope returned by the search and details endpoints. */
export interface SearchResponse {
  readonly results?: readonly Product[];
}

/** Query parameters of `GET /openai/search`. */
export interface SearchParams {
  /** Query string to search for items. */
  readonly query?: string;
  /** The minimum price to filter by. */
  readonly price_min?: number;
  /** The maximum price to filter by. */
  readonly price_max?: number;
  /** A product id whose similar products should be returned. */
  readonly similar_to_id?: string;
  /** How many results to return (1-10, defaults to 5). */
  readonly num_results?: string;
}

/** Query parameters of `GET /openai/details`. */
export interface DetailsParams {
  /** Comma separated list of product ids. */
  readonly ids: string;
}

/** Constructor options for {@link ShopClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://server.shop.app";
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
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

function assertPrice(name: string, value: number | undefined): void {
  if (value === undefined) {
    return;
  }
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a finite non-negative number`);
  }
}

/**
 * Typed client for the Shop product search API.
 *
 * @example
 * const client = new ShopClient();
 * const { results } = await client.search({ query: "headphones", num_results: "5" });
 */
export class ShopClient {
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
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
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
   * `GET /openai/search` — search for products.
   * Returns up to `num_results` (1-10, default 5) matching products.
   */
  async search(params: SearchParams = {}, options: RequestOptions = {}): Promise<SearchResponse> {
    assertPrice("price_min", params.price_min);
    assertPrice("price_max", params.price_max);
    if (
      params.price_min !== undefined &&
      params.price_max !== undefined &&
      params.price_min > params.price_max
    ) {
      throw new Error("price_min must not be greater than price_max");
    }
    if (params.num_results !== undefined) {
      const count = Number(params.num_results);
      if (!Number.isInteger(count) || count < 1 || count > 10) {
        throw new Error("num_results must be an integer between 1 and 10");
      }
    }
    return this.request<SearchResponse>("GET", "/openai/search", {
      query: params.query,
      price_min: params.price_min,
      price_max: params.price_max,
      similar_to_id: params.similar_to_id,
      num_results: params.num_results,
    }, options);
  }

  /** `GET /openai/details` — return more details about a list of products. */
  async details(params: DetailsParams, options: RequestOptions = {}): Promise<SearchResponse> {
    const ids = params.ids.trim();
    if (ids.length === 0) {
      throw new Error("ids must contain at least one product id");
    }
    return this.request<SearchResponse>("GET", "/openai/details", { ids }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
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

/** Convenience factory mirroring `new ShopClient(options)`. */
export function createClient(options: ClientOptions = {}): ShopClient {
  return new ShopClient(options);
}
