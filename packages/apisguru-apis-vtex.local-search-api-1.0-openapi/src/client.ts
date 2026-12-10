/**
 * Zero-dependency TypeScript SDK for the VTEX Legacy Search API v1
 * (`apisguru-apis-vtex.local-search-api-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON primitive value. */
export type JsonPrimitive = string | number | boolean | null;

/** A JSON value accepted or returned by the API. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/api/catalog_system/pub/facets/category/{categoryId}",
    operationId: "Facetscategory",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/facets/search/{term}",
    operationId: "Facetscategory_search",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/crossselling/accessories/{productId}",
    operationId: "ProductSearchAccessories",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/crossselling/showtogether/{productId}",
    operationId: "ProductSearchShowTogether",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/crossselling/similars/{productId}",
    operationId: "ProductSearchSimilars",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/crossselling/suggestions/{productId}",
    operationId: "ProductSearchSuggestions",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/crossselling/whoboughtalsobought/{productId}",
    operationId: "ProductSearchWhoBoughtAlsoBought",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/crossselling/whosawalsobought/{productId}",
    operationId: "ProductSearchWhoSawAlsoBought",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/crossselling/whosawalsosaw/{productId}",
    operationId: "ProductSearchWhoSawAlsoSaw",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/offers/{productId}",
    operationId: "ProductOffers",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/offers/{productId}/sku/{skuId}",
    operationId: "SkuOffers",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/search",
    operationId: "ProductSearchFilteredandOrdered",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/search/{product-text-link}/p",
    operationId: "Searchbyproducturl",
  },
  {
    method: "GET",
    path: "/api/catalog_system/pub/products/search/{search}",
    operationId: "ProductSearch",
  },
  {
    method: "GET",
    path: "/buscaautocomplete",
    operationId: "AutoComplete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** One facet entry returned by the facets endpoints. */
export interface FacetEntry {
  readonly Id?: number;
  readonly Quantity?: number;
  readonly Position?: number | null;
  readonly Name?: string;
  readonly Link?: string;
  readonly LinkEncoded?: string;
  readonly Map?: string;
  readonly Value?: string;
  readonly Children?: readonly FacetEntry[];
}

/** Response of `GET /api/catalog_system/pub/facets/search/{term}`. */
export interface FacetSearchResponse {
  readonly Departments?: readonly FacetEntry[];
  readonly Brands?: readonly FacetEntry[];
  readonly CategoriesTrees?: readonly FacetEntry[];
  readonly PriceRanges?: readonly FacetEntry[];
  readonly SpecificationFilters?: { readonly [key: string]: unknown };
  readonly Summary?: { readonly [key: string]: unknown };
}

/** A product returned by the search and cross-selling endpoints. */
export interface Product {
  readonly productId?: string;
  readonly productName?: string;
  readonly brand?: string;
  readonly brandId?: number;
  readonly linkText?: string;
  readonly link?: string;
  readonly description?: string | null;
  readonly categories?: readonly string[];
  readonly categoriesIds?: readonly string[];
  readonly categoryId?: string;
  readonly items?: readonly unknown[];
  readonly [key: string]: unknown;
}

/** A SKU offer returned by the offers endpoints. */
export interface SkuOffer {
  readonly SkuId?: string;
  readonly ProductId?: string;
  readonly EanId?: string;
  readonly RefId?: string;
  readonly Name?: string;
  readonly NameComplete?: string;
  readonly IsActive?: boolean;
  readonly LastModified?: string;
  readonly Offers?: readonly unknown[];
  readonly MainImage?: unknown;
  readonly [key: string]: unknown;
}

/** One autocomplete suggestion returned by `GET /buscaautocomplete`. */
export interface AutocompleteItem {
  readonly criteria?: string | null;
  readonly href?: string;
  readonly name?: string;
  readonly thumb?: string;
  readonly thumbUrl?: string | null;
  readonly items?: readonly unknown[];
}

/** Response of `GET /buscaautocomplete`. */
export interface AutocompleteResponse {
  readonly itemsReturned?: readonly AutocompleteItem[];
}

/** Constructor options for {@link VtexSearchClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** VTEX application key, sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token, sent as `X-VTEX-API-AppToken`. */
  appToken?: string;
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

const DEFAULT_BASE_URL = "https://vtex.local";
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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the VTEX Legacy Search API.
 *
 * @example
 * const client = new VtexSearchClient();
 * const products = await client.searchProducts({ ft: "television" });
 */
export class VtexSearchClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.appKey !== undefined) {
      headers["X-VTEX-API-AppKey"] = options.appKey;
    }
    if (options.appToken !== undefined) {
      headers["X-VTEX-API-AppToken"] = options.appToken;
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
    query: Record<string, QueryValue> = {}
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/catalog_system/pub/facets/category/{categoryId}` */
  async getCategoryFacets(
    params: {
      categoryId: PathValue;
      _from?: QueryValue;
      _to?: QueryValue;
      accept?: string;
      contentType?: string;
    },
    options: RequestOptions = {}
  ): Promise<readonly FacetEntry[]> {
    return this.request<readonly FacetEntry[]>(
      "GET",
      "/api/catalog_system/pub/facets/category/{categoryId}",
      { categoryId: params.categoryId },
      { _from: params._from, _to: params._to },
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  /** `GET /api/catalog_system/pub/facets/search/{term}` */
  async searchFacets(
    params: {
      term: PathValue;
      map: string;
      _from?: QueryValue;
      _to?: QueryValue;
      accept?: string;
      contentType?: string;
    },
    options: RequestOptions = {}
  ): Promise<FacetSearchResponse> {
    if (params.map.trim().length === 0) {
      throw new Error("map must be a non-empty string");
    }
    return this.request<FacetSearchResponse>(
      "GET",
      "/api/catalog_system/pub/facets/search/{term}",
      { term: params.term },
      { map: params.map, _from: params._from, _to: params._to },
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  /** `GET /api/catalog_system/pub/products/crossselling/accessories/{productId}` */
  async productSearchAccessories(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.crossSelling("accessories", params, options);
  }

  /** `GET /api/catalog_system/pub/products/crossselling/showtogether/{productId}` */
  async productSearchShowTogether(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.crossSelling("showtogether", params, options);
  }

  /** `GET /api/catalog_system/pub/products/crossselling/similars/{productId}` */
  async productSearchSimilars(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.crossSelling("similars", params, options);
  }

  /** `GET /api/catalog_system/pub/products/crossselling/suggestions/{productId}` */
  async productSearchSuggestions(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.crossSelling("suggestions", params, options);
  }

  /** `GET /api/catalog_system/pub/products/crossselling/whoboughtalsobought/{productId}` */
  async productSearchWhoBoughtAlsoBought(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.crossSelling("whoboughtalsobought", params, options);
  }

  /** `GET /api/catalog_system/pub/products/crossselling/whosawalsobought/{productId}` */
  async productSearchWhoSawAlsoBought(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.crossSelling("whosawalsobought", params, options);
  }

  /** `GET /api/catalog_system/pub/products/crossselling/whosawalsosaw/{productId}` */
  async productSearchWhoSawAlsoSaw(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.crossSelling("whosawalsosaw", params, options);
  }

  /** `GET /api/catalog_system/pub/products/offers/{productId}` */
  async searchProductOffers(
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly SkuOffer[]> {
    return this.request<readonly SkuOffer[]>(
      "GET",
      "/api/catalog_system/pub/products/offers/{productId}",
      { productId: params.productId },
      {},
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  /** `GET /api/catalog_system/pub/products/offers/{productId}/sku/{skuId}` */
  async searchSkuOffers(
    params: { productId: PathValue; skuId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly SkuOffer[]> {
    return this.request<readonly SkuOffer[]>(
      "GET",
      "/api/catalog_system/pub/products/offers/{productId}/sku/{skuId}",
      { productId: params.productId, skuId: params.skuId },
      {},
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  /** `GET /api/catalog_system/pub/products/search` */
  async searchProducts(
    params: {
      _from?: QueryValue;
      _to?: QueryValue;
      ft?: QueryValue;
      fq?: QueryValue;
      O?: QueryValue;
      accept?: string;
      contentType?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.request<readonly Product[]>(
      "GET",
      "/api/catalog_system/pub/products/search",
      {},
      { _from: params._from, _to: params._to, ft: params.ft, fq: params.fq, O: params.O },
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  /** `GET /api/catalog_system/pub/products/search/{product-text-link}/p` */
  async searchProductByUrl(
    params: { productTextLink: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.request<readonly Product[]>(
      "GET",
      "/api/catalog_system/pub/products/search/{product-text-link}/p",
      { "product-text-link": params.productTextLink },
      {},
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  /** `GET /api/catalog_system/pub/products/search/{search}` */
  async searchProductByTerm(
    params: { search: PathValue; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<readonly Product[]> {
    return this.request<readonly Product[]>(
      "GET",
      "/api/catalog_system/pub/products/search/{search}",
      { search: params.search },
      {},
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  /** `GET /buscaautocomplete` */
  async autoComplete(
    params: { productNameContains: string; accept?: string; contentType?: string },
    options: RequestOptions = {}
  ): Promise<AutocompleteResponse> {
    if (params.productNameContains.trim().length === 0) {
      throw new Error("productNameContains must be a non-empty string");
    }
    return this.request<AutocompleteResponse>(
      "GET",
      "/buscaautocomplete",
      {},
      { productNameContains: params.productNameContains },
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  private async crossSelling(
    relation: string,
    params: { productId: PathValue; accept?: string; contentType?: string },
    options: RequestOptions
  ): Promise<readonly Product[]> {
    return this.request<readonly Product[]>(
      "GET",
      `/api/catalog_system/pub/products/crossselling/${relation}/{productId}`,
      { productId: params.productId },
      {},
      { accept: params.accept, contentType: params.contentType },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    headerOverrides: { accept?: string; contentType?: string },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        headers.set("Accept", sanitizeHeaderValue(headerOverrides.accept ?? "application/json"));
        headers.set(
          "Content-Type",
          sanitizeHeaderValue(headerOverrides.contentType ?? "application/json")
        );

        const response = await this.fetchFn(url, {
          method,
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

/** Convenience factory mirroring `new VtexSearchClient(options)`. */
export function createClient(options: ClientOptions = {}): VtexSearchClient {
  return new VtexSearchClient(options);
}
