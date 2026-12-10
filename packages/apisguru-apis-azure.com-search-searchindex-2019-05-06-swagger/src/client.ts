/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Search index data plane
 * (`apisguru-apis-azure.com-search-searchindex-2019-05-06-swagger`).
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

/** Query type accepted by the search endpoints. */
export type QueryType = "simple" | "full";

/** Search-term matching mode. */
export type SearchMode = "any" | "all";

/** Autocomplete mode. */
export type AutocompleteMode = "oneTerm" | "twoTerms" | "oneTermWithContext";

/** Write action applied to one document in an indexing batch. */
export type IndexActionType = "upload" | "merge" | "mergeOrUpload" | "delete";

/** A single facet bucket returned by a search. */
export interface FacetResult {
  readonly count?: number;
  readonly [property: string]: unknown;
}

/** A document returned by a search query plus its metadata. */
export interface SearchResult {
  readonly "@search.score"?: number;
  readonly "@search.highlights"?: Record<string, readonly string[]>;
  readonly [property: string]: unknown;
}

/** A document returned by a suggest query plus its metadata. */
export interface SuggestResult {
  readonly "@search.text"?: string;
  readonly [property: string]: unknown;
}

/** One completed term returned by an autocomplete query. */
export interface AutocompleteItem {
  readonly text?: string;
  readonly queryPlusText?: string;
}

/** Result of an autocomplete query. */
export interface AutocompleteResult {
  readonly value?: readonly AutocompleteItem[];
}

/** Status of one document write action. */
export interface IndexingResult {
  readonly key?: string;
  readonly status?: boolean;
  readonly errorMessage?: string;
  readonly statusCode?: number;
}

/** Result of an indexing batch. */
export interface DocumentIndexResult {
  readonly value?: readonly IndexingResult[];
}

/** Parameters for filtering, sorting, faceting, paging and other search behaviors. */
export interface SearchRequest {
  readonly count?: boolean;
  readonly facets?: readonly string[];
  readonly filter?: string;
  readonly highlight?: string;
  readonly highlightPostTag?: string;
  readonly highlightPreTag?: string;
  readonly minimumCoverage?: number;
  readonly orderby?: string;
  readonly queryType?: QueryType;
  readonly scoringParameters?: readonly string[];
  readonly scoringProfile?: string;
  readonly search?: string;
  readonly searchFields?: string;
  readonly searchMode?: SearchMode;
  readonly select?: string;
  readonly skip?: number;
  readonly top?: number;
}

/** Result payload of a search query. */
export interface DocumentSearchResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly "@search.coverage"?: number;
  readonly "@search.facets"?: Record<string, readonly FacetResult[]>;
  readonly "@search.nextPageParameters"?: SearchRequest;
  readonly value?: readonly SearchResult[];
}

/** Result payload of a suggest query. */
export interface DocumentSuggestResult {
  readonly "@search.coverage"?: number;
  readonly value?: readonly SuggestResult[];
}

/** Parameters for filtering, sorting, fuzzy matching and other suggestion behaviors. */
export interface SuggestRequest {
  readonly filter?: string;
  readonly fuzzy?: boolean;
  readonly highlightPostTag?: string;
  readonly highlightPreTag?: string;
  readonly minimumCoverage?: number;
  readonly orderby?: string;
  readonly search?: string;
  readonly searchFields?: string;
  readonly select?: string;
  readonly suggesterName?: string;
  readonly top?: number;
}

/** Parameters for fuzzy matching and other autocomplete behaviors. */
export interface AutocompleteRequest {
  readonly autocompleteMode?: AutocompleteMode;
  readonly filter?: string;
  readonly fuzzy?: boolean;
  readonly highlightPostTag?: string;
  readonly highlightPreTag?: string;
  readonly minimumCoverage?: number;
  readonly search?: string;
  readonly searchFields?: string;
  readonly suggesterName?: string;
  readonly top?: number;
}

/** One write action in an indexing batch. */
export interface IndexAction {
  readonly "@search.action"?: IndexActionType;
  readonly [property: string]: unknown;
}

/** A batch of document write actions. */
export interface IndexBatch {
  readonly value: readonly IndexAction[];
}

/** Parameters shared by the GET search / suggest / autocomplete endpoints. */
export interface SearchQueryParams {
  readonly search?: string;
  readonly count?: boolean;
  readonly facets?: readonly string[];
  readonly filter?: string;
  readonly highlight?: readonly string[];
  readonly highlightPostTag?: string;
  readonly highlightPreTag?: string;
  readonly minimumCoverage?: number;
  readonly orderby?: readonly string[];
  readonly queryType?: QueryType;
  readonly scoringParameters?: readonly string[];
  readonly scoringProfile?: string;
  readonly searchFields?: readonly string[];
  readonly searchMode?: SearchMode;
  readonly select?: readonly string[];
  readonly skip?: number;
  readonly top?: number;
}

/** Parameters shared by the GET suggest endpoint. */
export interface SuggestQueryParams {
  readonly search: string;
  readonly suggesterName: string;
  readonly filter?: string;
  readonly fuzzy?: boolean;
  readonly highlightPostTag?: string;
  readonly highlightPreTag?: string;
  readonly minimumCoverage?: number;
  readonly orderby?: readonly string[];
  readonly searchFields?: readonly string[];
  readonly select?: readonly string[];
  readonly top?: number;
}

/** Parameters shared by the GET autocomplete endpoint. */
export interface AutocompleteQueryParams {
  readonly search: string;
  readonly suggesterName: string;
  readonly autocompleteMode?: AutocompleteMode;
  readonly filter?: string;
  readonly fuzzy?: boolean;
  readonly highlightPostTag?: string;
  readonly highlightPreTag?: string;
  readonly minimumCoverage?: number;
  readonly searchFields?: readonly string[];
  readonly top?: number;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Index root URL, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** API key sent in the `api-key` header (Azure Cognitive Search admin/query key). */
  apiKey?: string | (() => string | Promise<string>);
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
  readonly clientRequestId?: string;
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
const DEFAULT_API_VERSION = "2019-05-06";
const DOCS_PATH = "/docs";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function joinList(value: string | readonly string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : value.join(",");
}

/**
 * Typed client for the Azure Cognitive Search index data plane.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SEARCH_KEY, baseUrl: indexUrl });
 * const results = await client.searchGet({ search: "nice hotels", top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly apiKey: ClientOptions["apiKey"];
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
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

  /** `GET /docs` (Documents_SearchGet) — search for documents using query parameters. */
  async searchGet(params: SearchQueryParams = {}, options: RequestOptions = {}): Promise<DocumentSearchResult> {
    return this.request<DocumentSearchResult>(
      "GET",
      DOCS_PATH,
      {},
      undefined,
      options,
      {
        search: params.search,
        "$count": params.count,
        facet: joinList(params.facets),
        "$filter": params.filter,
        highlight: joinList(params.highlight),
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        "$orderby": joinList(params.orderby),
        queryType: params.queryType,
        scoringParameter: joinList(params.scoringParameters),
        scoringProfile: params.scoringProfile,
        searchFields: joinList(params.searchFields),
        searchMode: params.searchMode,
        "$select": joinList(params.select),
        "$skip": params.skip,
        "$top": params.top,
      }
    );
  }

  /** `GET /docs('{key}')` (Documents_Get) — retrieve one document by key. */
  async getDocument(key: string, selectedFields?: readonly string[], options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(
      "GET",
      `${DOCS_PATH}('{key}')`,
      { key },
      undefined,
      options,
      { "$select": joinList(selectedFields) }
    );
  }

  /** `GET /docs/$count` (Documents_Count) — number of documents in the index. */
  async countDocuments(options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", `${DOCS_PATH}/$count`, {}, undefined, options);
  }

  /** `GET /docs/search.autocomplete` (Documents_AutocompleteGet) — autocomplete incomplete terms. */
  async autocompleteGet(
    params: AutocompleteQueryParams,
    options: RequestOptions = {}
  ): Promise<AutocompleteResult> {
    return this.request<AutocompleteResult>(
      "GET",
      `${DOCS_PATH}/search.autocomplete`,
      {},
      undefined,
      options,
      {
        search: params.search,
        suggesterName: params.suggesterName,
        autocompleteMode: params.autocompleteMode,
        "$filter": params.filter,
        fuzzy: params.fuzzy,
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        searchFields: joinList(params.searchFields),
        "$top": params.top,
      }
    );
  }

  /** `POST /docs/search.index` (Documents_Index) — send a batch of write actions. */
  async indexDocuments(batch: IndexBatch, options: RequestOptions = {}): Promise<DocumentIndexResult> {
    return this.request<DocumentIndexResult>("POST", `${DOCS_PATH}/search.index`, {}, batch, options);
  }

  /** `POST /docs/search.post.autocomplete` (Documents_AutocompletePost) — autocomplete via a body. */
  async autocompletePost(
    request: AutocompleteRequest,
    options: RequestOptions = {}
  ): Promise<AutocompleteResult> {
    return this.request<AutocompleteResult>(
      "POST",
      `${DOCS_PATH}/search.post.autocomplete`,
      {},
      request,
      options
    );
  }

  /** `POST /docs/search.post.search` (Documents_SearchPost) — search for documents via a body. */
  async searchPost(request: SearchRequest, options: RequestOptions = {}): Promise<DocumentSearchResult> {
    return this.request<DocumentSearchResult>("POST", `${DOCS_PATH}/search.post.search`, {}, request, options);
  }

  /** `POST /docs/search.post.suggest` (Documents_SuggestPost) — suggest documents via a body. */
  async suggestPost(request: SuggestRequest, options: RequestOptions = {}): Promise<DocumentSuggestResult> {
    return this.request<DocumentSuggestResult>("POST", `${DOCS_PATH}/search.post.suggest`, {}, request, options);
  }

  /** `GET /docs/search.suggest` (Documents_SuggestGet) — suggest documents using query parameters. */
  async suggestGet(params: SuggestQueryParams, options: RequestOptions = {}): Promise<DocumentSuggestResult> {
    return this.request<DocumentSuggestResult>(
      "GET",
      `${DOCS_PATH}/search.suggest`,
      {},
      undefined,
      options,
      {
        search: params.search,
        suggesterName: params.suggesterName,
        "$filter": params.filter,
        fuzzy: params.fuzzy,
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        "$orderby": joinList(params.orderby),
        searchFields: joinList(params.searchFields),
        "$select": joinList(params.select),
        "$top": params.top,
      }
    );
  }

  private async resolveSecret(value: ClientOptions["apiKey"]): Promise<string | undefined> {
    if (typeof value === "function") {
      return await value();
    }
    return value;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (options.clientRequestId) {
          headers.set("client-request-id", sanitizeHeaderValue(options.clientRequestId));
        }
        const apiKey = await this.resolveSecret(this.apiKey);
        if (apiKey) {
          headers.set("api-key", sanitizeHeaderValue(apiKey));
        }
        const token = await this.resolveSecret(this.accessToken);
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
