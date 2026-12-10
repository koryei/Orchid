/**
 * Zero-dependency TypeScript SDK for the Axesso Amazon Data API
 * (`apisguru-apis-axesso.de-1.0.0-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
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
  { method: "GET", path: "/amz/amazon-lookup-buy-recommendations", operationId: "requestBuyRecommendation" },
  { method: "GET", path: "/amz/amazon-lookup-product", operationId: "requestProduct" },
  { method: "GET", path: "/amz/amazon-search-by-keyword", operationId: "keywordSearch" },
  { method: "GET", path: "/amz/sort-options", operationId: "sortOptions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base envelope shared by every Axesso response. */
export interface AxessoResponse {
  readonly responseMessage?: string;
  readonly responseStatus?: string;
}

/** `BuyRecommendationResponse` schema. */
export interface BuyRecommendationResponse extends AxessoResponse {
  readonly buyRecommendations?: readonly string[];
  readonly numberOfProducts?: number;
}

/** `ProductDetailsResponse` schema. */
export interface ProductDetailsResponse extends AxessoResponse {
  readonly answeredQuestions?: number;
  readonly asin?: string;
  readonly countReview?: number;
  readonly features?: readonly string[];
  readonly fulfilledBy?: string;
  readonly manufacturer?: string;
  readonly price?: number;
  readonly priceSaving?: string;
  readonly priceShippingInformation?: string;
  readonly prime?: boolean;
  readonly productRating?: string;
  readonly productTitle?: string;
  readonly retailPrice?: number;
  readonly sizeSelection?: readonly string[];
  readonly soldBy?: string;
  readonly warehouseAvailability?: string;
}

/** `KeywordSearchResponse` schema. */
export interface KeywordSearchResponse extends AxessoResponse {
  readonly domainCode?: string;
  readonly foundProducts?: readonly string[];
  readonly keyword?: string;
  readonly numberOfProducts?: number;
  readonly sortStrategy?: string;
}

/** One entry of `SortOptionResponse.sortOptions`. */
export interface SortOption {
  readonly order?: number;
  readonly sortName?: string;
  readonly strategy?: string;
}

/** `SortOptionResponse` schema. */
export interface SortOptionResponse extends AxessoResponse {
  readonly resultSize?: number;
  readonly sortOptions?: readonly SortOption[];
}

/** Query of `GET /amz/amazon-search-by-keyword`. */
export interface KeywordSearchParams {
  /** keyword to search */
  readonly keyword: string;
  /** domain for the search, for example `com` or `de` */
  readonly domainCode: string;
  /** sort option, defaults to `relevanceblender` */
  readonly sortBy?: string;
  /** number of the results (max 20), defaults to 20 */
  readonly numberOfProducts?: number;
}

/** Query of `GET /amz/amazon-lookup-product`. */
export interface ProductLookupParams {
  /** Size parameter if available. */
  readonly size?: string;
}

/** Constructor options for {@link AxessoClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `X-Api-Key` when provided. */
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

const DEFAULT_BASE_URL = "https://api.axesso.de";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_KEYWORD_RESULTS = 20;
const DEFAULT_SORT_BY = "relevanceblender";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertProductUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.length === 0) {
    throw new Error("Product url must not be empty");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid product url: ${url}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported product url protocol: ${parsed.protocol}`);
  }
  return parsed.toString();
}

function assertDomainCode(domainCode: string): string {
  const trimmed = domainCode.trim().toLowerCase();
  if (!/^[a-z]{2,3}(\.[a-z]{2,3})?$/.test(trimmed)) {
    throw new Error(`Invalid domain code: ${domainCode}`);
  }
  return trimmed;
}

function assertKeyword(keyword: string): string {
  const trimmed = keyword.trim();
  if (trimmed.length === 0) {
    throw new Error("Keyword must not be empty");
  }
  return trimmed;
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
 * Typed client for the Axesso Amazon Data API.
 *
 * @example
 * const client = new AxessoClient({ apiKey: process.env.AXESSO_KEY });
 * const details = await client.requestProduct("https://www.amazon.com/dp/B077Q3YRP5");
 */
export class AxessoClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /amz/amazon-lookup-buy-recommendations` — buy recommendations for a product. */
  async requestBuyRecommendation(
    url: string,
    options: RequestOptions = {}
  ): Promise<BuyRecommendationResponse> {
    return this.request<BuyRecommendationResponse>(
      "/amz/amazon-lookup-buy-recommendations",
      { url: assertProductUrl(url) },
      options
    );
  }

  /** `GET /amz/amazon-lookup-product` — product information for a product url. */
  async requestProduct(
    url: string,
    params: ProductLookupParams = {},
    options: RequestOptions = {}
  ): Promise<ProductDetailsResponse> {
    return this.request<ProductDetailsResponse>(
      "/amz/amazon-lookup-product",
      { url: assertProductUrl(url), size: params.size?.trim() },
      options
    );
  }

  /** `GET /amz/amazon-search-by-keyword` — search results for a keyword on one Amazon domain. */
  async keywordSearch(
    params: KeywordSearchParams,
    options: RequestOptions = {}
  ): Promise<KeywordSearchResponse> {
    const requested = params.numberOfProducts ?? MAX_KEYWORD_RESULTS;
    if (!Number.isInteger(requested) || requested < 1) {
      throw new Error(`numberOfProducts must be a positive integer, got ${requested}`);
    }
    return this.request<KeywordSearchResponse>(
      "/amz/amazon-search-by-keyword",
      {
        keyword: assertKeyword(params.keyword),
        domainCode: assertDomainCode(params.domainCode),
        sortBy: params.sortBy?.trim() || DEFAULT_SORT_BY,
        numberOfProducts: Math.min(requested, MAX_KEYWORD_RESULTS),
      },
      options
    );
  }

  /** `GET /amz/sort-options` — sort options usable in the keyword search. */
  async sortOptions(options: RequestOptions = {}): Promise<SortOptionResponse> {
    return this.request<SortOptionResponse>("/amz/sort-options", {}, options);
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.apiKey !== undefined) {
          headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AxessoClient(options)`. */
export function createClient(options: ClientOptions = {}): AxessoClient {
  return new AxessoClient(options);
}
