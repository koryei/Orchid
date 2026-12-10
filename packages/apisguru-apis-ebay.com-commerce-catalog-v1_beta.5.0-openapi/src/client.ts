/**
 * Zero-dependency TypeScript SDK for the eBay Catalog API
 * (`apisguru-apis-ebay.com-commerce-catalog-v1_beta.5.0-openapi`).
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
  { method: "GET", path: "/product/{epid}", operationId: "getProduct" },
  { method: "GET", path: "/product_summary/search", operationId: "search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Images stored in eBay Picture Services (EPS). */
export interface Image {
  readonly height?: number;
  readonly imageUrl?: string;
  readonly width?: number;
}

/** A category aspect and the values used for it. */
export interface Aspect {
  readonly localizedName?: string;
  readonly localizedValues?: readonly string[];
}

/** One value of a category aspect together with its usage count. */
export interface AspectValueDistribution {
  readonly localizedAspectValue?: string;
  readonly matchCount?: number;
  readonly refinementHref?: string;
}

/** Distribution of the values of one category aspect. */
export interface AspectDistribution {
  readonly aspectValueDistributions?: readonly AspectValueDistribution[];
  readonly localizedAspectName?: string;
}

/** The dominant category of a search result set and its aspect distributions. */
export interface Refinement {
  readonly aspectDistributions?: readonly AspectDistribution[];
  readonly dominantCategoryId?: string;
}

/** A name/value pair describing an error condition. */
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

/** Full details of a catalog product. */
export interface Product {
  readonly additionalImages?: readonly Image[];
  readonly aspects?: readonly Aspect[];
  readonly brand?: string;
  readonly description?: string;
  readonly ean?: readonly string[];
  readonly epid?: string;
  readonly gtin?: readonly string[];
  readonly image?: Image;
  readonly isbn?: readonly string[];
  readonly mpn?: readonly string[];
  readonly otherApplicableCategoryIds?: readonly string[];
  readonly primaryCategoryId?: string;
  readonly productWebUrl?: string;
  readonly title?: string;
  readonly upc?: readonly string[];
  readonly version?: string;
}

/** Summary of a catalog product returned by `search`. */
export interface ProductSummary {
  readonly additionalImages?: readonly Image[];
  readonly aspects?: readonly Aspect[];
  readonly brand?: string;
  readonly ean?: readonly string[];
  readonly epid?: string;
  readonly gtin?: readonly string[];
  readonly image?: Image;
  readonly isbn?: readonly string[];
  readonly mpn?: readonly string[];
  readonly productHref?: string;
  readonly productWebUrl?: string;
  readonly title?: string;
  readonly upc?: readonly string[];
}

/** Result set of a `search` call. */
export interface ProductSearchResponse {
  readonly href?: string;
  readonly limit?: number;
  readonly next?: string;
  readonly offset?: number;
  readonly prev?: string;
  readonly productSummaries?: readonly ProductSummary[];
  readonly refinement?: Refinement;
  readonly total?: number;
}

/** Arguments of `getProduct`. */
export interface GetProductParams {
  /** The eBay product identifier (ePID) of the requested product. */
  readonly epid: string;
  /** Marketplace identifier, e.g. `EBAY_US` (the default). */
  readonly marketplaceId?: string;
}

/** Arguments of `search`. */
export interface SearchParams {
  readonly marketplaceId?: string;
  readonly aspectFilter?: string;
  readonly categoryIds?: string;
  readonly fieldgroups?: string;
  readonly gtin?: string;
  readonly limit?: string;
  readonly mpn?: string;
  readonly offset?: string;
  readonly q?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 application or user access token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://api.ebay.com/commerce/catalog/v1_beta";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function marketplaceHeaders(marketplaceId: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {};
  if (marketplaceId !== undefined) {
    headers["X-EBAY-C-MARKETPLACE-ID"] = marketplaceId;
  }
  return headers;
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
 * Typed client for the eBay Catalog API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.EBAY_TOKEN });
 * const product = await client.getProduct({ epid: "123456789" });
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

  /** `GET /product/{epid}` — retrieve the full details of one catalog product. */
  async getProduct(params: GetProductParams, options: RequestOptions = {}): Promise<Product> {
    const path = `/product/${encodeURIComponent(params.epid)}`;
    return this.request<Product>("GET", path, {}, options, marketplaceHeaders(params.marketplaceId));
  }

  /** `GET /product_summary/search` — search the catalog for matching product summaries. */
  async search(params: SearchParams = {}, options: RequestOptions = {}): Promise<ProductSearchResponse> {
    const query: Record<string, QueryValue> = {
      aspect_filter: params.aspectFilter,
      category_ids: params.categoryIds,
      fieldgroups: params.fieldgroups,
      gtin: params.gtin,
      limit: params.limit,
      mpn: params.mpn,
      offset: params.offset,
      q: params.q,
    };
    return this.request<ProductSearchResponse>(
      "GET",
      "/product_summary/search",
      query,
      options,
      marketplaceHeaders(params.marketplaceId)
    );
  }

  /** Execute a request against a known endpoint path with retries and timeouts. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {},
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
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
