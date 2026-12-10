/**
 * Zero-dependency TypeScript SDK for the Azure Search Index API
 * (`apisguru-apis-azure.com-search-searchindex-2017-11-11-preview-swagger`).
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
  { method: "GET", path: "/docs", operationId: "Documents_SearchGet" },
  { method: "GET", path: "/docs('{key}')", operationId: "Documents_Get" },
  { method: "GET", path: "/docs/$count", operationId: "Documents_Count" },
  { method: "GET", path: "/docs/search.autocomplete", operationId: "Documents_AutocompleteGet" },
  { method: "POST", path: "/docs/search.index", operationId: "Documents_Index" },
  { method: "POST", path: "/docs/search.post.autocomplete", operationId: "Documents_AutocompletePost" },
  { method: "POST", path: "/docs/search.post.search", operationId: "Documents_SearchPost" },
  { method: "POST", path: "/docs/search.post.suggest", operationId: "Documents_SuggestPost" },
  { method: "GET", path: "/docs/search.suggest", operationId: "Documents_SuggestGet" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** API version sent with every request by default. */
export const API_VERSION = "2017-11-11-Preview";

/** Search query syntax. */
export type QueryType = "simple" | "full";

/** Whether any or all search terms must match. */
export type SearchMode = "any" | "all";

/** Autocomplete mode. */
export type AutocompleteMode = "oneTerm" | "twoTerms" | "oneTermWithContext";

/** Index action applied to one document. */
export type IndexActionType = "upload" | "merge" | "mergeOrUpload" | "delete";

/** Shared paging / highlighting query parameters. */
export interface SearchParameters {
  /** Whether to fetch the total count of results. */
  count?: boolean;
  /** Facet expressions, e.g. `category,count:10,sort:count` (repeated parameter). */
  facets?: readonly string[];
  /** OData `$filter` expression. */
  filter?: string;
  /** Field names used for hit highlights. */
  highlightFields?: readonly string[];
  highlightPostTag?: string;
  highlightPreTag?: string;
  /** Minimum index coverage percentage (0-100). */
  minimumCoverage?: number;
  /** OData `$orderby` expressions. */
  orderBy?: readonly string[];
  queryType?: QueryType;
  scoringParameters?: readonly string[];
  scoringProfile?: string;
  searchFields?: readonly string[];
  searchMode?: SearchMode;
  /** Fields to retrieve. */
  select?: readonly string[];
  skip?: number;
  top?: number;
}

/** Parameters of `GET /docs`. */
export interface SearchGetParams extends SearchParameters {
  /** Full-text search expression; `*` matches all documents. */
  searchText?: string;
}

/** Parameters of `GET /docs('{key}')`. */
export interface GetDocumentParams {
  /** List of field names to retrieve. */
  selectedFields?: readonly string[];
}

/** Parameters of `GET /docs/search.autocomplete`. */
export interface AutocompleteGetParams {
  searchText: string;
  suggesterName: string;
  autocompleteMode?: AutocompleteMode;
  filter?: string;
  useFuzzyMatching?: boolean;
  highlightPostTag?: string;
  highlightPreTag?: string;
  minimumCoverage?: number;
  searchFields?: readonly string[];
  top?: number;
}

/** Parameters of `GET /docs/search.suggest`. */
export interface SuggestGetParams {
  searchText: string;
  suggesterName: string;
  filter?: string;
  useFuzzyMatching?: boolean;
  highlightPostTag?: string;
  highlightPreTag?: string;
  minimumCoverage?: number;
  orderBy?: readonly string[];
  searchFields?: readonly string[];
  select?: readonly string[];
  top?: number;
}

/** Body of `POST /docs/search.post.search`. */
export interface SearchRequest {
  count?: boolean;
  facets?: readonly string[];
  filter?: string;
  highlight?: string;
  highlightPostTag?: string;
  highlightPreTag?: string;
  minimumCoverage?: number;
  orderby?: string;
  queryType?: QueryType;
  scoringParameters?: readonly string[];
  scoringProfile?: string;
  search?: string;
  searchFields?: string;
  searchMode?: SearchMode;
  select?: string;
  skip?: number;
  top?: number;
}

/** Body of `POST /docs/search.post.autocomplete`. */
export interface AutocompleteRequest {
  autocompleteMode?: AutocompleteMode;
  filter?: string;
  fuzzy?: boolean;
  highlightPostTag?: string;
  highlightPreTag?: string;
  minimumCoverage?: number;
  search?: string;
  searchFields?: string;
  suggesterName?: string;
  top?: number;
}

/** Body of `POST /docs/search.post.suggest`. */
export interface SuggestRequest {
  filter?: string;
  fuzzy?: boolean;
  highlightPostTag?: string;
  highlightPreTag?: string;
  minimumCoverage?: number;
  orderby?: string;
  search?: string;
  searchFields?: string;
  select?: string;
  suggesterName?: string;
  top?: number;
}

/** A single index action operating on a document. */
export interface IndexAction {
  "@search.action"?: IndexActionType;
  [field: string]: unknown;
}

/** Body of `POST /docs/search.index`. */
export interface IndexBatch {
  value: readonly IndexAction[];
}

/** A document found by a search query plus metadata. */
export interface SearchResult {
  "@search.score"?: number;
  "@search.highlights"?: Record<string, readonly string[]>;
  [field: string]: unknown;
}

/** A single facet bucket. */
export interface FacetResult {
  count?: number;
  [field: string]: unknown;
}

/** Response of search operations. */
export interface DocumentSearchResult {
  "@odata.count"?: number;
  "@odata.nextLink"?: string;
  "@search.coverage"?: number;
  "@search.facets"?: Record<string, readonly FacetResult[]>;
  "@search.nextPageParameters"?: SearchRequest;
  value?: readonly SearchResult[];
}

/** A document found by a suggestion query plus metadata. */
export interface SuggestResult {
  "@search.text"?: string;
  [field: string]: unknown;
}

/** Response of suggest operations. */
export interface DocumentSuggestResult {
  "@search.coverage"?: number;
  value?: readonly SuggestResult[];
}

/** One autocomplete suggestion. */
export interface AutocompleteItem {
  queryPlusText?: string;
  text?: string;
}

/** Response of autocomplete operations. */
export interface AutocompleteResult {
  value?: readonly AutocompleteItem[];
}

/** Status of one indexed document. */
export interface IndexingResult {
  errorMessage?: string;
  key?: string;
  status?: boolean;
  statusCode?: number;
}

/** Response of `POST /docs/search.index`. */
export interface DocumentIndexResult {
  value?: readonly IndexingResult[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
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
  /** Tracking id sent as the `client-request-id` header (UUID). */
  clientRequestId?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
 * Join a list into the comma-separated form used by OpenAPI parameters with
 * `style: form, explode: false`.
 */
export function joinList(values: readonly string[] | undefined): string | undefined {
  if (values === undefined || values.length === 0) {
    return undefined;
  }
  return values.join(",");
}

function assignQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, item);
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Azure Search Index API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://svc.search.windows.net/indexes('idx')" });
 * const result = await client.search({ searchText: "hotel" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assignQuery(url, query ?? {});
    return url;
  }

  /** `GET /docs` — search the index with a full-text query. */
  async search(params: SearchGetParams = {}, options: RequestOptions = {}): Promise<DocumentSearchResult> {
    return this.request<DocumentSearchResult>(
      "GET",
      "/docs",
      {
        search: params.searchText,
        "$count": params.count,
        facet: params.facets,
        "$filter": params.filter,
        highlight: joinList(params.highlightFields),
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        "$orderby": joinList(params.orderBy),
        queryType: params.queryType,
        scoringParameter: params.scoringParameters,
        scoringProfile: params.scoringProfile,
        searchFields: joinList(params.searchFields),
        searchMode: params.searchMode,
        "$select": joinList(params.select),
        "$skip": params.skip,
        "$top": params.top,
      },
      undefined,
      options
    );
  }

  /** `GET /docs('{key}')` — retrieve one document by key. */
  async getDocument(
    key: string,
    params: GetDocumentParams = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    const path = `/docs('${encodeURIComponent(key)}')`;
    return this.request<Record<string, unknown>>(
      "GET",
      path,
      { "$select": joinList(params.selectedFields) },
      undefined,
      options
    );
  }

  /** `GET /docs/$count` — number of documents in the index. */
  async count(options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", "/docs/$count", {}, undefined, options);
  }

  /** `GET /docs/search.autocomplete` — autocomplete query terms. */
  async autocomplete(params: AutocompleteGetParams, options: RequestOptions = {}): Promise<AutocompleteResult> {
    return this.request<AutocompleteResult>(
      "GET",
      "/docs/search.autocomplete",
      {
        search: params.searchText,
        suggesterName: params.suggesterName,
        autocompleteMode: params.autocompleteMode,
        "$filter": params.filter,
        fuzzy: params.useFuzzyMatching,
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        searchFields: joinList(params.searchFields),
        "$top": params.top,
      },
      undefined,
      options
    );
  }

  /** `POST /docs/search.index` — send a batch of document write actions. */
  async index(batch: IndexBatch, options: RequestOptions = {}): Promise<DocumentIndexResult> {
    return this.request<DocumentIndexResult>("POST", "/docs/search.index", {}, batch, options);
  }

  /** `POST /docs/search.post.autocomplete` — autocomplete with a JSON body. */
  async autocompletePost(body: AutocompleteRequest, options: RequestOptions = {}): Promise<AutocompleteResult> {
    return this.request<AutocompleteResult>("POST", "/docs/search.post.autocomplete", {}, body, options);
  }

  /** `POST /docs/search.post.search` — search with a JSON body. */
  async searchPost(body: SearchRequest, options: RequestOptions = {}): Promise<DocumentSearchResult> {
    return this.request<DocumentSearchResult>("POST", "/docs/search.post.search", {}, body, options);
  }

  /** `POST /docs/search.post.suggest` — suggest with a JSON body. */
  async suggestPost(body: SuggestRequest, options: RequestOptions = {}): Promise<DocumentSuggestResult> {
    return this.request<DocumentSuggestResult>("POST", "/docs/search.post.suggest", {}, body, options);
  }

  /** `GET /docs/search.suggest` — suggest documents for partial input. */
  async suggest(params: SuggestGetParams, options: RequestOptions = {}): Promise<DocumentSuggestResult> {
    return this.request<DocumentSuggestResult>(
      "GET",
      "/docs/search.suggest",
      {
        search: params.searchText,
        suggesterName: params.suggesterName,
        "$filter": params.filter,
        fuzzy: params.useFuzzyMatching,
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        "$orderby": joinList(params.orderBy),
        searchFields: joinList(params.searchFields),
        "$select": joinList(params.select),
        "$top": params.top,
      },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (options.clientRequestId !== undefined) {
          if (!UUID_PATTERN.test(options.clientRequestId)) {
            throw new Error("client-request-id must be a UUID");
          }
          headers.set("client-request-id", options.clientRequestId);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
