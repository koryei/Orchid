/**
 * Zero-dependency TypeScript SDK for the eBay Buy Marketing API
 * (`apisguru-apis-ebay.com-buy-marketing-v1_beta.2.0-openapi`).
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
  { method: "GET", path: "/merchandised_product", operationId: "getMerchandisedProducts" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** This type defines the monetary value of an amount and the currency used. */
export interface Amount {
  readonly currency?: string;
  readonly value?: string;
}

/** A name/value pair that provides details regarding an error. */
export interface ErrorParameter {
  readonly name?: string;
  readonly value?: string;
}

/** The type that defines the fields that can be returned in an error. */
export interface ErrorInfo {
  readonly category?: string;
  readonly domain?: string;
  readonly errorId?: number;
  readonly inputRefIds?: readonly string[];
  readonly longMessage?: string;
  readonly message?: string;
  readonly outputRefIds?: readonly string[];
  readonly parameters?: readonly ErrorParameter[];
  readonly subdomain?: string;
}

/** Details of an image, such as its URL and (reserved) size. */
export interface Image {
  readonly height?: number;
  readonly imageUrl?: string;
  readonly width?: number;
}

/** Details about the product, such as condition and estimated start price. */
export interface MarketPriceDetail {
  readonly conditionGroup?: string;
  readonly conditionIds?: readonly string[];
  readonly estimatedStartPrice?: Amount;
}

/** The details for one aspect rating value of a product. */
export interface RatingAspectDistribution {
  readonly count?: number;
  readonly percentage?: string;
  readonly value?: string;
}

/** The fields for the product aspect ratings. */
export interface RatingAspect {
  readonly count?: number;
  readonly description?: string;
  readonly name?: string;
  readonly ratingAspectDistributions?: readonly RatingAspectDistribution[];
}

/** Product information, including price, condition and ratings. */
export interface MerchandisedProduct {
  readonly averageRating?: string;
  readonly epid?: string;
  readonly image?: Image;
  readonly marketPriceDetails?: readonly MarketPriceDetail[];
  readonly ratingAspects?: readonly RatingAspect[];
  readonly ratingCount?: number;
  readonly reviewCount?: number;
  readonly title?: string;
}

/** The fields for the best selling product information. */
export interface BestSellingProductResponse {
  readonly merchandisedProducts?: readonly MerchandisedProduct[];
  readonly warnings?: readonly ErrorInfo[];
}

/** Query parameters accepted by `getMerchandisedProducts`. */
export interface GetMerchandisedProductsParams {
  /** The aspect name/value pairs used to further refine product results. */
  readonly aspect_filter?: string;
  /** Limits the products returned to a specific eBay category (required, max 1). */
  readonly category_id: string;
  /** Maximum number of products to return (default 8, maximum 100). */
  readonly limit?: string;
  /** Filters the result set by metric; currently only `BEST_SELLING` (required, max 1). */
  readonly metric_name: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 application access token sent as `Authorization: Bearer <token>`. */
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
  /** Overrides the client timeout for this call only. */
  timeoutMs?: number;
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

const DEFAULT_BASE_URL = "https://api.ebay.com/buy/marketing/v1_beta";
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

/**
 * Typed client for the eBay Buy Marketing API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_APP_TOKEN });
 * const best = await client.getMerchandisedProducts({ category_id: "9355", metric_name: "BEST_SELLING" });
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
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Protocol-relative or backslash path rejected (SSRF blocked)");
    }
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

  /**
   * `GET /merchandised_product` — returns products for a category and metric,
   * optionally refined by an aspect filter.
   */
  async getMerchandisedProducts(
    params: GetMerchandisedProductsParams,
    options: RequestOptions = {}
  ): Promise<BestSellingProductResponse> {
    return this.request<BestSellingProductResponse>(
      "GET",
      "/merchandised_product",
      {
        aspect_filter: params.aspect_filter,
        category_id: params.category_id,
        limit: params.limit,
        metric_name: params.metric_name,
      },
      options
    );
  }

  /** Execute a request against a known endpoint path with retries and timeouts. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const timeout = options.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
