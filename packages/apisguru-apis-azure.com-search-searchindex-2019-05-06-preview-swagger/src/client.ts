/**
 * Zero-dependency TypeScript SDK for the Azure Cognitive Search index data plane
 * (`apisguru-apis-azure.com-search-searchindex-2019-05-06-preview-swagger`).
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
export type QueryValue = string | number | boolean | null | undefined;

/** A single field value inside a search document. */
export type DocumentValue = string | number | boolean | null;

/** A search document: an open bag of field values. */
export interface SearchDocument {
  readonly [field: string]: DocumentValue | readonly DocumentValue[] | undefined;
}

/** Query syntax used by search requests. */
export type QueryType = "simple" | "full";

/** Whether any or all terms must match. */
export type SearchMode = "any" | "all";

/** Autocomplete behaviour mode. */
export type AutocompleteMode = "oneTerm" | "twoTerms" | "oneTermWithContext";

/** Action applied to one document in an index batch. */
export type IndexActionType = "upload" | "merge" | "mergeOrUpload" | "delete";

/** An index action operating on one document. */
export interface IndexAction {
  readonly "@search.action": IndexActionType;
  readonly [field: string]: DocumentValue | readonly DocumentValue[] | undefined;
}

/** A batch of document write actions. */
export interface IndexBatch {
  readonly value: readonly IndexAction[];
}

/** Status of an indexing operation for a single document. */
export interface IndexingResult {
  readonly key?: string;
  readonly status?: boolean;
  readonly errorMessage?: string;
  readonly statusCode?: number;
}

/** Response for an index batch. */
export interface DocumentIndexResult {
  readonly value?: readonly IndexingResult[];
}

/** One facet bucket of a search response. */
export interface FacetResult {
  readonly count?: number;
  readonly [field: string]: DocumentValue | readonly DocumentValue[] | undefined;
}

/** A document returned by a search query plus its metadata. */
export interface SearchResult {
  readonly "@search.score"?: number;
  readonly "@search.highlights"?: Record<string, readonly string[]>;
  readonly [field: string]: DocumentValue | readonly DocumentValue[] | Record<string, readonly string[]> | undefined;
}

/** Parameters echoed back by the service for the next result page. */
export interface SearchRequest {
  readonly search?: string;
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
  readonly searchFields?: string;
  readonly searchMode?: SearchMode;
  readonly select?: string;
  readonly skip?: number;
  readonly top?: number;
}

/** Response containing search hits. */
export interface DocumentSearchResult {
  readonly "@odata.count"?: number;
  readonly "@odata.nextLink"?: string;
  readonly "@search.coverage"?: number;
  readonly "@search.facets"?: Record<string, readonly FacetResult[]>;
  readonly "@search.nextPageParameters"?: SearchRequest;
  readonly value?: readonly SearchResult[];
}

/** A suggested document plus metadata. */
export interface SuggestResult {
  readonly "@search.text"?: string;
  readonly [field: string]: DocumentValue | readonly DocumentValue[] | undefined;
}

/** Response containing suggestion hits. */
export interface DocumentSuggestResult {
  readonly "@search.coverage"?: number;
  readonly value?: readonly SuggestResult[];
}

/** One autocomplete suggestion. */
export interface AutocompleteItem {
  readonly text?: string;
  readonly queryPlusText?: string;
}

/** Response containing autocomplete suggestions. */
export interface AutocompleteResult {
  readonly value?: readonly AutocompleteItem[];
}

/** Body of a POST autocomplete request. */
export interface AutocompleteRequest {
  readonly search?: string;
  readonly autocompleteMode?: AutocompleteMode;
  readonly filter?: string;
  readonly fuzzy?: boolean;
  readonly highlightPostTag?: string;
  readonly highlightPreTag?: string;
  readonly minimumCoverage?: number;
  readonly searchFields?: string;
  readonly suggesterName?: string;
  readonly top?: number;
}

/** Body of a POST suggest request. */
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** API key sent as the `api-key` header. */
  apiKey?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** `client-request-id` header used for request tracing. */
  clientRequestId?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of `Documents_SearchGet`. */
export interface SearchGetParams extends CommonParams {
  /** Full-text query expression; use `*` or omit to match all documents. */
  search?: string;
  /** Whether to fetch the total count of results. */
  count?: boolean;
  /** Facet expressions applied to the query. */
  facet?: readonly string[];
  /** OData `$filter` expression. */
  filter?: string;
  /** Field names used for hit highlights. */
  highlight?: readonly string[];
  /** Tag appended to hit highlights. */
  highlightPostTag?: string;
  /** Tag prepended to hit highlights. */
  highlightPreTag?: string;
  /** Percentage of the index that must be covered for success. */
  minimumCoverage?: number;
  /** OData `$orderby` expressions. */
  orderby?: readonly string[];
  /** Query syntax, `simple` (default) or `full`. */
  queryType?: QueryType;
  /** Scoring function parameter values formatted as `name-values`. */
  scoringParameter?: readonly string[];
  /** Name of the scoring profile. */
  scoringProfile?: string;
  /** Field names to scope the full-text search. */
  searchFields?: readonly string[];
  /** Whether any or all terms must match. */
  searchMode?: SearchMode;
  /** Fields to retrieve. */
  select?: readonly string[];
  /** Number of results to skip. */
  skip?: number;
  /** Number of results to retrieve. */
  top?: number;
}

/** Parameters of `Documents_Get`. */
export interface GetDocumentParams extends CommonParams {
  /** The key of the document to retrieve. */
  key: string;
  /** Field names to retrieve. */
  select?: readonly string[];
}

/** Parameters of `Documents_Count`. */
export type CountParams = CommonParams;

/** Parameters of `Documents_AutocompleteGet`. */
export interface AutocompleteGetParams extends CommonParams {
  /** The incomplete term to auto-complete. */
  search: string;
  /** Name of the suggester defined in the index. */
  suggesterName: string;
  /** Autocomplete mode. */
  autocompleteMode?: AutocompleteMode;
  /** OData expression filtering the documents used for completion. */
  filter?: string;
  /** Whether to use fuzzy matching. */
  fuzzy?: boolean;
  /** Tag appended to hit highlights. */
  highlightPostTag?: string;
  /** Tag prepended to hit highlights. */
  highlightPreTag?: string;
  /** Percentage of the index that must be covered for success. */
  minimumCoverage?: number;
  /** Field names to consider when completing terms. */
  searchFields?: readonly string[];
  /** Number of auto-completed terms to retrieve. */
  top?: number;
}

/** Parameters of `Documents_Index`. */
export interface IndexParams extends CommonParams {
  /** The batch of index actions. */
  body: IndexBatch;
}

/** Parameters of `Documents_AutocompletePost`. */
export interface AutocompletePostParams extends CommonParams {
  /** The autocomplete request definition. */
  body: AutocompleteRequest;
}

/** Parameters of `Documents_SearchPost`. */
export interface SearchPostParams extends CommonParams {
  /** The search request definition. */
  body: SearchRequest;
}

/** Parameters of `Documents_SuggestPost`. */
export interface SuggestPostParams extends CommonParams {
  /** The suggest request definition. */
  body: SuggestRequest;
}

/** Parameters of `Documents_SuggestGet`. */
export interface SuggestGetParams extends CommonParams {
  /** The search text to suggest documents for. */
  search: string;
  /** Name of the suggester defined in the index. */
  suggesterName: string;
  /** OData expression filtering the candidate documents. */
  filter?: string;
  /** Whether to use fuzzy matching. */
  fuzzy?: boolean;
  /** Tag appended to hit highlights. */
  highlightPostTag?: string;
  /** Tag prepended to hit highlights. */
  highlightPreTag?: string;
  /** Percentage of the index that must be covered for success. */
  minimumCoverage?: number;
  /** OData `$orderby` expressions. */
  orderby?: readonly string[];
  /** Field names to search for the given text. */
  searchFields?: readonly string[];
  /** Fields to retrieve. */
  select?: readonly string[];
  /** Number of suggestions to retrieve. */
  top?: number;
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
const DEFAULT_API_VERSION = "2019-05-06-Preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function joinList(values: readonly string[] | undefined): string | undefined {
  if (values === undefined || values.length === 0) {
    return undefined;
  }
  return values.join(",");
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Cognitive Search index data plane.
 *
 * @example
 * const client = new OrchidClient({ apiKey: key });
 * const hits = await client.searchDocuments({ search: "nice hotels", top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /docs` — searches for documents in the index. */
  async searchDocuments(params: SearchGetParams = {}): Promise<DocumentSearchResult> {
    return this.request<DocumentSearchResult>("GET", "/docs", {
      query: {
        search: params.search,
        $count: params.count,
        facet: joinList(params.facet),
        $filter: params.filter,
        highlight: joinList(params.highlight),
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        $orderby: joinList(params.orderby),
        queryType: params.queryType,
        scoringParameter: joinList(params.scoringParameter),
        scoringProfile: params.scoringProfile,
        searchFields: joinList(params.searchFields),
        searchMode: params.searchMode,
        $select: joinList(params.select),
        $skip: params.skip,
        $top: params.top,
      },
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `GET /docs('{key}')` — retrieves a document from the index. */
  async getDocument(params: GetDocumentParams): Promise<SearchDocument> {
    const path = `/docs('${encodeSegment(params.key, "key")}')`;
    return this.request<SearchDocument>("GET", path, {
      query: { $select: joinList(params.select) },
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `GET /docs/$count` — queries the number of documents in the index. */
  async countDocuments(params: CountParams = {}): Promise<number> {
    return this.request<number>("GET", "/docs/$count", {
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `GET /docs/search.autocomplete` — autocompletes incomplete query terms. */
  async autocompleteGet(params: AutocompleteGetParams): Promise<AutocompleteResult> {
    return this.request<AutocompleteResult>("GET", "/docs/search.autocomplete", {
      query: {
        search: params.search,
        suggesterName: params.suggesterName,
        autocompleteMode: params.autocompleteMode,
        $filter: params.filter,
        fuzzy: params.fuzzy,
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        searchFields: joinList(params.searchFields),
        $top: params.top,
      },
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `POST /docs/search.index` — sends a batch of document write actions. */
  async indexDocuments(params: IndexParams): Promise<DocumentIndexResult> {
    return this.request<DocumentIndexResult>("POST", "/docs/search.index", {
      body: params.body,
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `POST /docs/search.post.autocomplete` — autocompletes via a JSON request body. */
  async autocompletePost(params: AutocompletePostParams): Promise<AutocompleteResult> {
    return this.request<AutocompleteResult>("POST", "/docs/search.post.autocomplete", {
      body: params.body,
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `POST /docs/search.post.search` — searches via a JSON request body. */
  async searchPost(params: SearchPostParams): Promise<DocumentSearchResult> {
    return this.request<DocumentSearchResult>("POST", "/docs/search.post.search", {
      body: params.body,
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `POST /docs/search.post.suggest` — suggests documents via a JSON request body. */
  async suggestPost(params: SuggestPostParams): Promise<DocumentSuggestResult> {
    return this.request<DocumentSuggestResult>("POST", "/docs/search.post.suggest", {
      body: params.body,
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  /** `GET /docs/search.suggest` — suggests documents matching partial text. */
  async suggestGet(params: SuggestGetParams): Promise<DocumentSuggestResult> {
    return this.request<DocumentSuggestResult>("GET", "/docs/search.suggest", {
      query: {
        search: params.search,
        suggesterName: params.suggesterName,
        $filter: params.filter,
        fuzzy: params.fuzzy,
        highlightPostTag: params.highlightPostTag,
        highlightPreTag: params.highlightPreTag,
        minimumCoverage: params.minimumCoverage,
        $orderby: joinList(params.orderby),
        searchFields: joinList(params.searchFields),
        $select: joinList(params.select),
        $top: params.top,
      },
      apiVersion: params.apiVersion,
      clientRequestId: params.clientRequestId,
      signal: params.signal,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    options: {
      query?: Record<string, QueryValue>;
      body?: unknown;
      apiVersion?: string;
      clientRequestId?: string;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const query: Record<string, QueryValue> = {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...(options.query ?? {}),
    };
    const response = await this.send(method, path, query, options.clientRequestId, options.body, options.signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    clientRequestId: string | undefined,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (clientRequestId !== undefined && clientRequestId !== "") {
          headers.set("client-request-id", sanitizeHeaderValue(clientRequestId));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
