/**
 * Zero-dependency TypeScript SDK for the NSIDC Web Service Documentation Index
 * (`apisguru-apis-nsidc.org-1.0.0-openapi`).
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
  { method: "GET", path: "/Facets", operationId: "facets" },
  { method: "GET", path: "/OpenSearch", operationId: "open search" },
  { method: "GET", path: "/OpenSearchDescription", operationId: "opensearch description" },
  { method: "GET", path: "/suggest", operationId: "id" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sort orders supported by the OpenSearch SRU subset of the service. */
export type SortKey =
  | "score,,desc"
  | "spatial_area,,asc"
  | "spatial_area,,desc"
  | "temporal_duration,,asc"
  | "temporal_duration,,desc"
  | "updated,,desc";

/** Data source backing a search: NSIDC itself or the Arctic Data Explorer. */
export type Source = "NSIDC" | "ADE";

/** Response media types returned by each operation. */
export const MEDIA_TYPES = {
  facets: "application/nsidcfacets+xml",
  openSearch: "application/atom+xml",
  openSearchDescription: "application/opensearchdescription+xml",
  suggest: "application/x-suggestions+json",
} as const;

/** Parameters shared by `/Facets` and `/OpenSearch` (OpenSearch 1.1 + Geo + SRU). */
export interface SearchParams {
  /** URL-encoded keyword or keywords desired by the client; OpenSearch 1.1. */
  searchTerms?: string;
  /** The number of search results per page desired by the client (default 25). */
  count?: number;
  /** First search result desired by the search client (default 1). */
  startIndex?: number;
  /** 4 comma separated values - W, S, E, N; OpenSearch-Geo 1.0 "box" parameter. */
  spatial?: string;
  /** Sort the results by relevance, spatial area, temporal duration or update time. */
  sortKeys?: SortKey;
  /** The start date in yyyy-mm-dd format. */
  startDate?: string;
  /** The end date in yyyy-mm-dd format. */
  endDate?: string;
  /** URL-encoded JSON object mapping facet names to arrays of selected values. */
  facetFilters?: string;
  /** Which source to query; ADE aggregates many sources (default NSIDC). */
  source?: Source;
}

/** Parameters accepted by `/suggest` (OpenSearch Suggestions 1.0). */
export interface SuggestParams {
  /** Search terms typed into the interface (minimum two characters). */
  q: string;
  /** Which source to query: NSIDC or the Arctic Data Explorer. */
  source: Source;
}

/** Constructor options for {@link NsidcClient}. */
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

/** Default API root taken from `servers[0].url` of the OpenAPI document. */
export const DEFAULT_BASE_URL = "http://nsidc.org/api/dataset/2";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafePath(path: string): void {
  if (path.includes("..") || path.includes("\\")) {
    throw new Error(`Unsafe endpoint path: ${path}`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the NSIDC search / OpenSearch / suggestions API.
 *
 * @example
 * const client = new NsidcClient();
 * const xml = await client.openSearch({ searchTerms: "sea ice" });
 */
export class NsidcClient {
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
    assertSafePath(path);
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

  /** `GET /Facets` — facet information corresponding to a search (XML). */
  async facets(params: SearchParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/Facets", searchQuery(params), options);
  }

  /** `GET /OpenSearch` — search documents using OpenSearch 1.1 (Atom XML). */
  async openSearch(params: SearchParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/OpenSearch", searchQuery(params), options);
  }

  /** `GET /OpenSearchDescription` — describes the search engine's web interface (XML). */
  async openSearchDescription(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/OpenSearchDescription", {}, options);
  }

  /** `GET /suggest` — suggest search terms based on a partial query (JSON). */
  async suggest(params: SuggestParams, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/suggest", { q: params.q, source: params.source }, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<string> {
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
        headers.set("Accept", "*/*");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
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

function searchQuery(params: SearchParams): Record<string, QueryValue> {
  return {
    searchTerms: params.searchTerms,
    count: params.count,
    startIndex: params.startIndex,
    spatial: params.spatial,
    sortKeys: params.sortKeys,
    startDate: params.startDate,
    endDate: params.endDate,
    facetFilters: params.facetFilters,
    source: params.source,
  };
}

/** Convenience factory mirroring `new NsidcClient(options)`. */
export function createClient(options: ClientOptions = {}): NsidcClient {
  return new NsidcClient(options);
}
