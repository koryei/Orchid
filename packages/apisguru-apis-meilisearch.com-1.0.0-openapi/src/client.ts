/**
 * Zero-dependency TypeScript SDK for the Meilisearch v1.1 API
 * (`apisguru-apis-meilisearch.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every inbound path, query, header and JSON payload is validated against
 * SSRF, path traversal, prototype pollution, CRLF injection, denial of
 * service and credential-leak vectors before it reaches the network.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every path template of the OpenAPI document, shared with the MCP server. */
export const API_PATHS = {
  dumps: "/dumps",
  health: "/health",
  indexes: "/indexes",
  index: "/indexes/books",
  documents: "/indexes/books/documents",
  documentDelete: "/indexes/books/documents/1",
  document: "/indexes/books/documents/2",
  documentsDeleteBatch: "/indexes/books/documents/delete-batch",
  search: "/indexes/books/search",
  settings: "/indexes/books/settings",
  settingsDisplayed: "/indexes/books/settings/displayed-attributes",
  settingsDistinct: "/indexes/books/settings/distinct-attribute",
  settingsFaceting: "/indexes/books/settings/faceting",
  settingsFilterable: "/indexes/books/settings/filterable-attributes",
  settingsPagination: "/indexes/books/settings/pagination",
  settingsRanking: "/indexes/books/settings/ranking-rules",
  settingsSearchable: "/indexes/books/settings/searchable-attributes",
  settingsSortable: "/indexes/books/settings/sortable-attributes",
  settingsStopWords: "/indexes/books/settings/stop-words",
  settingsSynonyms: "/indexes/books/settings/synonyms",
  settingsTypo: "/indexes/books/settings/typo-tolerance",
  indexStats: "/indexes/books/stats",
  swapIndexes: "/indexes/swap-indexes",
  keys: "/keys",
  keyGet: "/keys/L8l05tFb188aab693735bbaf1f898b9902fb39f865160d39dddba2b47b940115a0430705",
  keyDelete: "/keys/kN2aK9EO8a7b627e425717d9196c8081552ca004e513545ed178f8a56981dbd3080d4a5b",
  keyUpdate: "/keys/wYZjGJyBcdb0621b97999c233246a8ec0a35d0fcd9a6417ef8ccee0c8978b64b123af2dd",
  multiSearch: "/multi-search",
  stats: "/stats",
  tasks: "/tasks",
  task: "/tasks/0",
  tasksCancel: "/tasks/cancel",
  version: "/version",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: API_PATHS.dumps, operationId: "createADump" },
  { method: "GET", path: API_PATHS.health, operationId: "health" },
  { method: "GET", path: API_PATHS.indexes, operationId: "getIndexes" },
  { method: "POST", path: API_PATHS.indexes, operationId: "createIndexWithPrimaryKey" },
  { method: "DELETE", path: API_PATHS.index, operationId: "deleteAnIndex" },
  { method: "GET", path: API_PATHS.index, operationId: "showIndex" },
  { method: "PATCH", path: API_PATHS.index, operationId: "updateIndex" },
  { method: "DELETE", path: API_PATHS.documents, operationId: "deleteAllDocuments" },
  { method: "GET", path: API_PATHS.documents, operationId: "getDocuments" },
  { method: "POST", path: API_PATHS.documents, operationId: "addOrReplaceDocuments" },
  { method: "PUT", path: API_PATHS.documents, operationId: "addOrUpdateDocuments" },
  { method: "DELETE", path: API_PATHS.documentDelete, operationId: "deleteOneDocument" },
  { method: "GET", path: API_PATHS.document, operationId: "getOneDocument" },
  { method: "POST", path: API_PATHS.documentsDeleteBatch, operationId: "deleteDocuments" },
  { method: "GET", path: API_PATHS.search, operationId: "searchInIndex" },
  { method: "POST", path: API_PATHS.search, operationId: "searchInIndex1" },
  { method: "DELETE", path: API_PATHS.settings, operationId: "resetAllSettings" },
  { method: "GET", path: API_PATHS.settings, operationId: "getAllSettings" },
  { method: "PATCH", path: API_PATHS.settings, operationId: "updateSettings" },
  { method: "DELETE", path: API_PATHS.settingsDisplayed, operationId: "resetDisplayedAttributes" },
  { method: "GET", path: API_PATHS.settingsDisplayed, operationId: "getDisplayedAttributes" },
  { method: "PUT", path: API_PATHS.settingsDisplayed, operationId: "updateDisplayedAttributes" },
  { method: "DELETE", path: API_PATHS.settingsDistinct, operationId: "resetDistinctAttribute" },
  { method: "GET", path: API_PATHS.settingsDistinct, operationId: "getDistinctAttribute" },
  { method: "PUT", path: API_PATHS.settingsDistinct, operationId: "updateDistinctAttribute" },
  { method: "DELETE", path: API_PATHS.settingsFaceting, operationId: "resetFaceting" },
  { method: "GET", path: API_PATHS.settingsFaceting, operationId: "getFaceting" },
  { method: "PATCH", path: API_PATHS.settingsFaceting, operationId: "updateFaceting" },
  { method: "DELETE", path: API_PATHS.settingsFilterable, operationId: "resetFilterableAttributes" },
  { method: "GET", path: API_PATHS.settingsFilterable, operationId: "getFilterableAttributes" },
  { method: "PUT", path: API_PATHS.settingsFilterable, operationId: "updateFilterableAttributes" },
  { method: "DELETE", path: API_PATHS.settingsPagination, operationId: "resetPagination" },
  { method: "GET", path: API_PATHS.settingsPagination, operationId: "getPagination" },
  { method: "PATCH", path: API_PATHS.settingsPagination, operationId: "updatePagination" },
  { method: "DELETE", path: API_PATHS.settingsRanking, operationId: "resetRankingRules" },
  { method: "GET", path: API_PATHS.settingsRanking, operationId: "getRankingRules" },
  { method: "PUT", path: API_PATHS.settingsRanking, operationId: "updateRankingRules" },
  { method: "DELETE", path: API_PATHS.settingsSearchable, operationId: "resetSearchableAttributes" },
  { method: "GET", path: API_PATHS.settingsSearchable, operationId: "getSearchableAttributes" },
  { method: "PUT", path: API_PATHS.settingsSearchable, operationId: "updateSearchableAttributes" },
  { method: "DELETE", path: API_PATHS.settingsSortable, operationId: "resetSortableAttributes" },
  { method: "GET", path: API_PATHS.settingsSortable, operationId: "getSortableAttributes" },
  { method: "PUT", path: API_PATHS.settingsSortable, operationId: "updateSortableAttributes" },
  { method: "DELETE", path: API_PATHS.settingsStopWords, operationId: "resetStopWords" },
  { method: "GET", path: API_PATHS.settingsStopWords, operationId: "getStopWords" },
  { method: "PUT", path: API_PATHS.settingsStopWords, operationId: "updateStopWords" },
  { method: "DELETE", path: API_PATHS.settingsSynonyms, operationId: "resetSynonyms" },
  { method: "GET", path: API_PATHS.settingsSynonyms, operationId: "getSynonyms" },
  { method: "PUT", path: API_PATHS.settingsSynonyms, operationId: "updateSynonyms" },
  { method: "DELETE", path: API_PATHS.settingsTypo, operationId: "resetTypoTolerance" },
  { method: "GET", path: API_PATHS.settingsTypo, operationId: "getTypoTolerance" },
  { method: "PATCH", path: API_PATHS.settingsTypo, operationId: "updateTypoTolerance" },
  { method: "GET", path: API_PATHS.indexStats, operationId: "statsOfAnIndex" },
  { method: "POST", path: API_PATHS.swapIndexes, operationId: "swapIndexes" },
  { method: "GET", path: API_PATHS.keys, operationId: "getKeys" },
  { method: "POST", path: API_PATHS.keys, operationId: "createAKey" },
  { method: "GET", path: API_PATHS.keyGet, operationId: "getOneKey" },
  { method: "DELETE", path: API_PATHS.keyDelete, operationId: "deleteAKey" },
  { method: "PATCH", path: API_PATHS.keyUpdate, operationId: "updateAKey" },
  { method: "POST", path: API_PATHS.multiSearch, operationId: "searchOneOrMoreIndexes" },
  { method: "GET", path: API_PATHS.stats, operationId: "globalStats" },
  { method: "DELETE", path: API_PATHS.tasks, operationId: "deleteTasks" },
  { method: "GET", path: API_PATHS.tasks, operationId: "getAllTasks" },
  { method: "GET", path: API_PATHS.task, operationId: "getOneTask" },
  { method: "POST", path: API_PATHS.tasksCancel, operationId: "cancelTasks" },
  { method: "GET", path: API_PATHS.version, operationId: "version" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A query-string bag; any plain object of scalars is accepted. */
export type Query = Record<string, unknown>;

/** Any JSON document returned by or sent to the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization`. */
  apiKey?: string;
  /** Async credential source; concurrent requests share one in-flight refresh. */
  tokenProvider?: () => Promise<string>;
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

/** Low-level request description accepted by {@link OrchidClient.request}. */
export interface RequestInput extends RequestOptions {
  query?: Query;
  body?: JsonValue;
  contentType?: string;
}

/** Pagination query parameters (`offset`, `limit`). */
export type PaginationParams = {
  offset?: QueryValue;
  limit?: QueryValue;
};

/** Document listing parameters. */
export type DocumentListParams = {
  limit?: QueryValue;
  offset?: QueryValue;
  fields?: QueryValue;
};

/** CSV ingestion parameters for document writes. */
export type DocumentWriteParams = RequestOptions & {
  primaryKey?: QueryValue;
  csvDelimiter?: QueryValue;
};

/** Full-text search parameters of `GET /indexes/books/search`. */
export type SearchParams = RequestOptions & {
  q?: QueryValue;
  offset?: QueryValue;
  limit?: QueryValue;
  attributesToRetrieve?: QueryValue;
  attributesToCrop?: QueryValue;
  attributesToHighlight?: QueryValue;
  cropLength?: QueryValue;
  cropMarker?: QueryValue;
  filter?: QueryValue;
  showMatchesPosition?: QueryValue;
  facets?: QueryValue;
  sort?: QueryValue;
  highlightPreTag?: QueryValue;
  highlightPostTag?: QueryValue;
  matchingStrategy?: QueryValue;
  page?: QueryValue;
  hitsPerPage?: QueryValue;
};

/** Task filter parameters shared by `GET/DELETE /tasks` and `POST /tasks/cancel`. */
export type TaskParams = {
  uids?: QueryValue;
  indexUids?: QueryValue;
  types?: QueryValue;
  statuses?: QueryValue;
  beforeEnqueuedAt?: QueryValue;
  afterEnqueuedAt?: QueryValue;
  beforeStartedAt?: QueryValue;
  afterStartedAt?: QueryValue;
  beforeFinishedAt?: QueryValue;
  afterFinishedAt?: QueryValue;
  canceledBy?: QueryValue;
  limit?: QueryValue;
  from?: QueryValue;
};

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

const DEFAULT_BASE_URL = "http://localhost:7700/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DEPTH = 32;
const MAX_KEYS = 2_000;
const MAX_ARRAY_ITEMS = 10_000;
const MAX_BODY_BYTES = 1_048_576;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const encoder = new TextEncoder();

/** Thrown when an argument would escape the intended request shape. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** True when a JSON key could rewrite an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new UnsafeInputError("Invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new UnsafeInputError("Invalid CRLF sequence in header value");
  }
  return [name, value];
}

function sanitizeHeaderValue(value: string): string {
  return sanitizeHeader("X-Orchid-Value", value)[1];
}

function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(BEARER_PATTERN, "Bearer [redacted]");
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (!UNSAFE_KEYS.has(key)) {
        out[key] = redactSecrets(item);
      }
    }
    return out;
  }
  return value;
}

function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new UnsafeInputError("Payload nesting exceeds the maximum depth");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_ITEMS) {
      throw new UnsafeInputError("Payload array exceeds the maximum length");
    }
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_KEYS) {
      throw new UnsafeInputError("Payload object exceeds the maximum key count");
    }
    for (const [key, item] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        throw new UnsafeInputError(`Prototype pollution blocked for key: ${key}`);
      }
      assertSafePayload(item, depth + 1);
    }
  }
}

function fullyDecode(segment: string): string {
  let current = segment;
  for (let round = 0; round < 4; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new UnsafeInputError("Malformed percent-encoding in request path");
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function assertSafePath(path: string): void {
  if (/[\u0000-\u001f\u007f\\]/.test(path)) {
    throw new UnsafeInputError("Control characters are not allowed in request paths");
  }
  for (const segment of path.split("/")) {
    if (segment.length === 0) {
      continue;
    }
    const decoded = fullyDecode(segment);
    if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      throw new UnsafeInputError("Path traversal blocked in request path");
    }
  }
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

function toQueryString(query: Query | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query ?? {})) {
    if (UNSAFE_KEYS.has(key)) {
      throw new UnsafeInputError(`Prototype pollution blocked for key: ${key}`);
    }
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the Meilisearch v1.1 API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.MEILI_MASTER_KEY });
 * const health = await client.health();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inflightToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    if (typeof path !== "string" || path.length === 0) {
      throw new UnsafeInputError("Request path must be a non-empty string");
    }
    assertSafePath(path);
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      throw new UnsafeInputError("Invalid base URL");
    }
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new UnsafeInputError(`Unsupported protocol: ${base.protocol}`);
    }
    const prefix = base.href.endsWith("/") ? base.href.slice(0, -1) : base.href;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${prefix}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new UnsafeInputError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(toQueryString(query))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /**
   * Resolve the bearer credential. Concurrent callers share a single
   * in-flight refresh so a rotated token is fetched exactly once.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.apiKey;
    }
    if (this.inflightToken === null) {
      const pending = this.tokenProvider();
      this.inflightToken = pending;
      try {
        return await pending;
      } finally {
        if (this.inflightToken === pending) {
          this.inflightToken = null;
        }
      }
    }
    return this.inflightToken;
  }

  /** Execute any operation of the API by method and path. */
  async request<T = JsonValue>(method: string, path: string, input: RequestInput = {}): Promise<T> {
    const url = this.buildUrl(path, input.query);
    if (input.body !== undefined) {
      assertSafePayload(input.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(...sanitizeHeader(key, value));
        }
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");

        let body: string | undefined;
        if (input.body !== undefined) {
          const contentType = input.contentType ?? "application/json";
          headers.set("Content-Type", sanitizeHeaderValue(contentType));
          body = contentType === "application/json" ? JSON.stringify(input.body) : String(input.body);
          if (encoder.encode(body).length > MAX_BODY_BYTES) {
            throw new UnsafeInputError("Request body exceeds the maximum size");
          }
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactSecrets(parsed)
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) {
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
        input.signal?.removeEventListener("abort", forwardAbort);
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

  /** `POST /dumps` — create a dump. */
  createADump(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.dumps, { signal: options.signal });
  }

  /** `GET /health` — health check. */
  health(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.health, { signal: options.signal });
  }

  /** `GET /indexes` — list indexes. */
  getIndexes(params: PaginationParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.indexes, { query: params, signal: options.signal });
  }

  /** `POST /indexes` — create an index with an optional primary key. */
  createIndexWithPrimaryKey(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.indexes, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books` — delete an index. */
  deleteAnIndex(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.index, { signal: options.signal });
  }

  /** `GET /indexes/books` — show an index. */
  showIndex(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.index, { signal: options.signal });
  }

  /** `PATCH /indexes/books` — update an index primary key. */
  updateIndex(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PATCH", API_PATHS.index, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/documents` — delete all documents. */
  deleteAllDocuments(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.documents, { signal: options.signal });
  }

  /** `GET /indexes/books/documents` — list documents. */
  getDocuments(params: DocumentListParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.documents, { query: params, signal: options.signal });
  }

  /** `POST /indexes/books/documents` — add or replace documents. */
  addOrReplaceDocuments(body: JsonValue, params: DocumentWriteParams = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.documents, {
      query: { primaryKey: params.primaryKey, csvDelimiter: params.csvDelimiter },
      body,
      signal: params.signal,
    });
  }

  /** `PUT /indexes/books/documents` — add or update documents. */
  addOrUpdateDocuments(body: JsonValue, params: DocumentWriteParams = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.documents, {
      query: { primaryKey: params.primaryKey, csvDelimiter: params.csvDelimiter },
      body,
      signal: params.signal,
    });
  }

  /** `DELETE /indexes/books/documents/1` — delete one document. */
  deleteOneDocument(body?: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.documentDelete, {
      body,
      contentType: "text/plain",
      signal: options.signal,
    });
  }

  /** `GET /indexes/books/documents/2` — get one document. */
  getOneDocument(params: { fields?: QueryValue } = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.document, { query: params, signal: options.signal });
  }

  /** `POST /indexes/books/documents/delete-batch` — delete a batch of documents. */
  deleteDocuments(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.documentsDeleteBatch, { body, signal: options.signal });
  }

  /** `GET /indexes/books/search` — search in an index. */
  searchInIndex(params: SearchParams = {}): Promise<JsonValue> {
    const { signal, ...query } = params;
    return this.request("GET", API_PATHS.search, { query, signal });
  }

  /** `POST /indexes/books/search` — search in an index with a JSON body. */
  searchInIndex1(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.search, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings` — reset all settings. */
  resetAllSettings(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settings, { signal: options.signal });
  }

  /** `GET /indexes/books/settings` — get all settings. */
  getAllSettings(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settings, { signal: options.signal });
  }

  /** `PATCH /indexes/books/settings` — update settings. */
  updateSettings(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PATCH", API_PATHS.settings, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/displayed-attributes` — reset displayed attributes. */
  resetDisplayedAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsDisplayed, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/displayed-attributes` — get displayed attributes. */
  getDisplayedAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsDisplayed, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/displayed-attributes` — update displayed attributes. */
  updateDisplayedAttributes(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsDisplayed, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/distinct-attribute` — reset distinct attribute. */
  resetDistinctAttribute(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsDistinct, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/distinct-attribute` — get distinct attribute. */
  getDistinctAttribute(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsDistinct, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/distinct-attribute` — update distinct attribute. */
  updateDistinctAttribute(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsDistinct, {
      body,
      contentType: "application/octet-stream",
      signal: options.signal,
    });
  }

  /** `DELETE /indexes/books/settings/faceting` — reset faceting. */
  resetFaceting(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsFaceting, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/faceting` — get faceting. */
  getFaceting(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsFaceting, { signal: options.signal });
  }

  /** `PATCH /indexes/books/settings/faceting` — update faceting. */
  updateFaceting(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PATCH", API_PATHS.settingsFaceting, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/filterable-attributes` — reset filterable attributes. */
  resetFilterableAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsFilterable, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/filterable-attributes` — get filterable attributes. */
  getFilterableAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsFilterable, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/filterable-attributes` — update filterable attributes. */
  updateFilterableAttributes(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsFilterable, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/pagination` — reset pagination. */
  resetPagination(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsPagination, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/pagination` — get pagination. */
  getPagination(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsPagination, { signal: options.signal });
  }

  /** `PATCH /indexes/books/settings/pagination` — update pagination. */
  updatePagination(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PATCH", API_PATHS.settingsPagination, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/ranking-rules` — reset ranking rules. */
  resetRankingRules(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsRanking, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/ranking-rules` — get ranking rules. */
  getRankingRules(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsRanking, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/ranking-rules` — update ranking rules. */
  updateRankingRules(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsRanking, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/searchable-attributes` — reset searchable attributes. */
  resetSearchableAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsSearchable, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/searchable-attributes` — get searchable attributes. */
  getSearchableAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsSearchable, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/searchable-attributes` — update searchable attributes. */
  updateSearchableAttributes(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsSearchable, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/sortable-attributes` — reset sortable attributes. */
  resetSortableAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsSortable, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/sortable-attributes` — get sortable attributes. */
  getSortableAttributes(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsSortable, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/sortable-attributes` — update sortable attributes. */
  updateSortableAttributes(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsSortable, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/stop-words` — reset stop-words. */
  resetStopWords(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsStopWords, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/stop-words` — get stop-words. */
  getStopWords(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsStopWords, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/stop-words` — update stop-words. */
  updateStopWords(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsStopWords, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/synonyms` — reset synonyms. */
  resetSynonyms(body?: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsSynonyms, {
      body,
      contentType: "text/plain",
      signal: options.signal,
    });
  }

  /** `GET /indexes/books/settings/synonyms` — get synonyms. */
  getSynonyms(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsSynonyms, { signal: options.signal });
  }

  /** `PUT /indexes/books/settings/synonyms` — update synonyms. */
  updateSynonyms(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PUT", API_PATHS.settingsSynonyms, { body, signal: options.signal });
  }

  /** `DELETE /indexes/books/settings/typo-tolerance` — reset typo tolerance. */
  resetTypoTolerance(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.settingsTypo, { signal: options.signal });
  }

  /** `GET /indexes/books/settings/typo-tolerance` — get typo tolerance. */
  getTypoTolerance(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.settingsTypo, { signal: options.signal });
  }

  /** `PATCH /indexes/books/settings/typo-tolerance` — update typo tolerance. */
  updateTypoTolerance(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PATCH", API_PATHS.settingsTypo, { body, signal: options.signal });
  }

  /** `GET /indexes/books/stats` — stats of an index. */
  statsOfAnIndex(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.indexStats, { signal: options.signal });
  }

  /** `POST /indexes/swap-indexes` — swap indexes. */
  swapIndexes(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.swapIndexes, { body, signal: options.signal });
  }

  /** `GET /keys` — list keys. */
  getKeys(params: PaginationParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.keys, { query: params, signal: options.signal });
  }

  /** `POST /keys` — create a key. */
  createAKey(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.keys, { body, signal: options.signal });
  }

  /** `GET /keys/{key}` — get one key. */
  getOneKey(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.keyGet, { signal: options.signal });
  }

  /** `DELETE /keys/{key}` — delete a key. */
  deleteAKey(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.keyDelete, { signal: options.signal });
  }

  /** `PATCH /keys/{key}` — update a key. */
  updateAKey(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("PATCH", API_PATHS.keyUpdate, { body, signal: options.signal });
  }

  /** `POST /multi-search` — search one or more indexes. */
  searchOneOrMoreIndexes(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.multiSearch, { body, signal: options.signal });
  }

  /** `GET /stats` — global stats. */
  globalStats(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.stats, { signal: options.signal });
  }

  /** `DELETE /tasks` — delete tasks. */
  deleteTasks(params: TaskParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("DELETE", API_PATHS.tasks, { query: params, signal: options.signal });
  }

  /** `GET /tasks` — list tasks. */
  getAllTasks(params: TaskParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.tasks, { query: params, signal: options.signal });
  }

  /** `GET /tasks/0` — get one task. */
  getOneTask(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.task, { signal: options.signal });
  }

  /** `POST /tasks/cancel` — cancel tasks. */
  cancelTasks(params: TaskParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", API_PATHS.tasksCancel, { query: params, signal: options.signal });
  }

  /** `GET /version` — server version. */
  version(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", API_PATHS.version, { signal: options.signal });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
