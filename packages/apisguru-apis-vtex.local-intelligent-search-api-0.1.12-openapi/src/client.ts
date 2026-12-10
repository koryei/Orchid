/**
 * Zero-dependency TypeScript SDK for the VTEX Intelligent Search API
 * (`apisguru-apis-vtex.local-intelligent-search-api-0.1.12-openapi`).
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
  { method: "GET", path: "/autocomplete_suggestions", operationId: "autocompleteSuggestions" },
  { method: "GET", path: "/banners/{facets}", operationId: "banners" },
  { method: "GET", path: "/correction_search", operationId: "correctionSearch" },
  { method: "GET", path: "/facets/{facets}", operationId: "facets" },
  { method: "GET", path: "/product_search/{facets}", operationId: "productSearch" },
  { method: "GET", path: "/search_suggestions", operationId: "searchSuggestions" },
  { method: "GET", path: "/top_searches", operationId: "topSearches" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sort strategies accepted by the product search endpoint. */
export type SortOrder =
  | "price:desc"
  | "price:asc"
  | "orders:desc"
  | "name:desc"
  | "name:asc"
  | "release:desc"
  | "discount:desc";

/** Simulation strategy accepted by the product search endpoint. */
export type SimulationBehavior = "default" | "skip" | "only1P";

/** One facet attribute suggested for a search term. */
export interface SuggestedAttribute {
  readonly key?: string;
  readonly labelKey?: string;
  readonly labelValue?: string;
  readonly value?: string;
}

/** One suggested search entry with the facets it can be searched in. */
export interface AutocompleteSuggestion {
  readonly attributes?: readonly SuggestedAttribute[];
  readonly count?: number;
  readonly term?: string;
}

/** Payload of `GET /autocomplete_suggestions`. */
export interface AutocompleteSearchSuggestions {
  readonly searches?: readonly AutocompleteSuggestion[];
}

/** One banner registered for a query. */
export interface Banner {
  readonly area?: string;
  readonly html?: string;
  readonly id?: string;
  readonly name?: string;
}

/** Payload of `GET /banners/{facets}`. */
export interface Banners {
  readonly banners?: readonly Banner[];
}

/** Correction attempt for a misspelled term. */
export interface CorrectionEntry {
  readonly correction?: boolean;
  readonly highlighted?: string;
  readonly misspelled?: boolean;
  readonly text?: string;
}

/** Payload of `GET /correction_search`. */
export interface Correction {
  readonly correction?: CorrectionEntry;
}

/** One breadcrumb entry of a facet query. */
export interface Breadcrumb {
  readonly href?: string;
  readonly name?: string;
}

/** One value of a facet. */
export interface FacetValue {
  readonly id?: string;
  readonly key?: string;
  readonly name?: string;
  readonly quantity?: number;
  readonly selected?: boolean;
  readonly value?: string;
}

/** Facet type discriminator. */
export type FacetType = "TEXT" | "PRICERANGE";

/** One facet of a query. */
export interface Facet {
  readonly hidden?: boolean;
  readonly name?: string;
  readonly quantity?: number;
  readonly type?: FacetType;
  readonly values?: readonly FacetValue[];
}

/** One selected facet of the query arguments. */
export interface SelectedFacet {
  readonly key?: string;
  readonly value?: string;
}

/** Arguments echoed back by the facets endpoint. */
export interface QueryArgs {
  readonly query?: string;
  readonly selectedFacets?: readonly SelectedFacet[];
}

/** Payload of `GET /facets/{facets}`. */
export interface Facets {
  readonly breadcrumb?: readonly Breadcrumb[];
  readonly facets?: readonly Facet[];
  readonly queryArgs?: QueryArgs;
  readonly sampling?: boolean;
}

/** Correction information attached to a product search. */
export interface ProductSearchCorrection {
  readonly misspelled?: boolean;
}

/** Operator used by the search engine for multi-word queries. */
export type SearchOperator = "and" | "or";

/** A product of the product search payload. */
export type Product = Record<string, unknown>;

/** Payload of `GET /product_search/{facets}`. */
export interface ProductSearch {
  readonly correction?: ProductSearchCorrection;
  readonly fuzzy?: string;
  readonly operator?: SearchOperator;
  readonly products?: readonly Product[];
  readonly recordsFiltered?: number;
  readonly translated?: boolean;
}

/** One suggested term. */
export interface SuggestedTerm {
  readonly count?: number;
  readonly term?: string;
}

/** Payload of `GET /search_suggestions`. */
export interface SearchSuggestions {
  readonly searches?: readonly SuggestedTerm[];
}

/** Payload of `GET /top_searches`. */
export interface TopSearches {
  readonly searches?: readonly SuggestedTerm[];
}

/** Error envelope returned by the API for server failures. */
export interface ApiErrorBody {
  readonly message?: string;
  readonly stack?: string;
}

/** Parameters accepted by endpoints that only take a term and a locale. */
export interface TermParams {
  /** Search term. It can contain any character. */
  query?: string;
  /** Target language as a BCP 47 language code, e.g. `en-US`. */
  locale?: string;
}

/** Parameters accepted by {@link OrchidClient.banners}. */
export interface BannersParams extends TermParams {
  /** Facet path in the form `/${facetKey}/${facetValue}/...`. */
  facets: string;
}

/** Parameters accepted by {@link OrchidClient.facets}. */
export interface FacetsParams extends TermParams {
  /** Facet path in the form `/${facetKey}/${facetValue}/...`. */
  facets: string;
  /** Whether unavailable items should be hidden. */
  hideUnavailableItems?: boolean;
}

/** Parameters accepted by {@link OrchidClient.productSearch}. */
export interface ProductSearchParams extends FacetsParams {
  /** Simulation behavior. */
  simulationBehavior?: SimulationBehavior;
  /** Number of products per page (default 24). */
  count?: number;
  /** Current search page (default 1). */
  page?: number;
  /** Sort strategy; relevance is used when omitted. */
  sort?: SortOrder;
}

/** Parameters accepted by {@link OrchidClient.topSearches}. */
export interface TopSearchesParams {
  /** Target language as a BCP 47 language code, e.g. `en-US`. */
  locale?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://vtex.local";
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
 * Encode a facet path preserving its `/` separators while rejecting traversal.
 */
function encodeFacets(facets: string): string {
  const segments = facets.split("/").filter((segment) => segment.length > 0);
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Invalid facet path segment");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.length === 0 ? "/" : `/${encoded.join("/")}`;
}

/**
 * Typed client for the VTEX Intelligent Search API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://acme.vtexcommercestable.com.br/api/io/_v/api/intelligent-search" });
 * const top = await client.topSearches({ locale: "en-US" });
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

  /** `GET /autocomplete_suggestions` — suggested terms and attributes. */
  async autocompleteSuggestions(
    params: TermParams = {},
    options: RequestOptions = {}
  ): Promise<AutocompleteSearchSuggestions> {
    return this.request<AutocompleteSearchSuggestions>(
      "GET",
      "/autocomplete_suggestions",
      { query: params.query, locale: params.locale },
      options
    );
  }

  /** `GET /banners/{facets}` — banners registered for a query. */
  async banners(params: BannersParams, options: RequestOptions = {}): Promise<Banners> {
    return this.request<Banners>(
      "GET",
      `/banners${encodeFacets(params.facets)}`,
      { query: params.query, locale: params.locale },
      options
    );
  }

  /** `GET /correction_search` — correction attempt for a misspelled term. */
  async correctionSearch(params: TermParams = {}, options: RequestOptions = {}): Promise<Correction> {
    return this.request<Correction>(
      "GET",
      "/correction_search",
      { query: params.query, locale: params.locale },
      options
    );
  }

  /** `GET /facets/{facets}` — possible facets for a query. */
  async facets(params: FacetsParams, options: RequestOptions = {}): Promise<Facets> {
    return this.request<Facets>(
      "GET",
      `/facets${encodeFacets(params.facets)}`,
      {
        query: params.query,
        locale: params.locale,
        hideUnavailableItems: params.hideUnavailableItems,
      },
      options
    );
  }

  /** `GET /product_search/{facets}` — products for a query. */
  async productSearch(params: ProductSearchParams, options: RequestOptions = {}): Promise<ProductSearch> {
    return this.request<ProductSearch>(
      "GET",
      `/product_search${encodeFacets(params.facets)}`,
      {
        query: params.query,
        simulationBehavior: params.simulationBehavior,
        count: params.count,
        page: params.page,
        sort: params.sort,
        locale: params.locale,
        hideUnavailableItems: params.hideUnavailableItems,
      },
      options
    );
  }

  /** `GET /search_suggestions` — suggested terms similar to the term. */
  async searchSuggestions(
    params: TermParams = {},
    options: RequestOptions = {}
  ): Promise<SearchSuggestions> {
    return this.request<SearchSuggestions>(
      "GET",
      "/search_suggestions",
      { query: params.query, locale: params.locale },
      options
    );
  }

  /** `GET /top_searches` — the 10 most searched terms. */
  async topSearches(params: TopSearchesParams = {}, options: RequestOptions = {}): Promise<TopSearches> {
    return this.request<TopSearches>("GET", "/top_searches", { locale: params.locale }, options);
  }

  private async request<T>(
    method: string,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
