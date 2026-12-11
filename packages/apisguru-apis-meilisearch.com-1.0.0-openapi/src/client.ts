/** Zero-dependency SDK for the Meilisearch v1.1 API, table driven. */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const I = "/indexes";
const B = `${I}/books`;
const S = `${B}/settings`;

/** Every path template of the OpenAPI document, shared with the MCP server. */
export const API_PATHS = {
  dumps: "/dumps",
  health: "/health",
  indexes: I,
  index: B,
  documents: `${B}/documents`,
  documentDelete: `${B}/documents/1`,
  document: `${B}/documents/2`,
  documentsDeleteBatch: `${B}/documents/delete-batch`,
  search: `${B}/search`,
  settings: S,
  settingsDisplayed: `${S}/displayed-attributes`,
  settingsDistinct: `${S}/distinct-attribute`,
  settingsFaceting: `${S}/faceting`,
  settingsFilterable: `${S}/filterable-attributes`,
  settingsPagination: `${S}/pagination`,
  settingsRanking: `${S}/ranking-rules`,
  settingsSearchable: `${S}/searchable-attributes`,
  settingsSortable: `${S}/sortable-attributes`,
  settingsStopWords: `${S}/stop-words`,
  settingsSynonyms: `${S}/synonyms`,
  settingsTypo: `${S}/typo-tolerance`,
  indexStats: `${B}/stats`,
  swapIndexes: `${I}/swap-indexes`,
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

/** Keys of {@link API_PATHS}. */
export type PathKey = keyof typeof API_PATHS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A query-string bag. */
export type Query = Record<string, unknown>;

/** Any JSON document returned by or sent to the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  /** Async credential source; concurrent requests share one in-flight refresh. */
  tokenProvider?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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

/** Options bag of a table-driven operation call. */
export type OperationArgs = RequestOptions & Record<string, unknown>;

/** Pagination query parameters. */
export type PaginationParams = { offset?: QueryValue; limit?: QueryValue };

/** Document listing parameters. */
export type DocumentListParams = { limit?: QueryValue; offset?: QueryValue; fields?: QueryValue };

/** CSV ingestion parameters for document writes. */
export type DocumentWriteParams = RequestOptions & { primaryKey?: QueryValue; csvDelimiter?: QueryValue };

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

/** Thrown when an argument would escape the intended request shape. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const BASE = "http://localhost:7700/";
const RETRYABLE = [429, 502, 503, 504];
const DEPTH = 32;
const KEYS = 2_000;
const ITEMS = 10_000;
const BYTES = 1_048_576;
const UNSAFE = ["__proto__", "constructor", "prototype"];
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const encoder = new TextEncoder();

/** True when a JSON key could rewrite an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE.includes(key);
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

function redactSecrets(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(BEARER, "Bearer [redacted]");
  }
  if (Array.isArray(value)) {
    return value.map(redactSecrets);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (!isUnsafeKey(key)) {
        out[key] = redactSecrets(item);
      }
    }
    return out;
  }
  return value;
}

function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > DEPTH) {
    throw new UnsafeInputError("Payload nesting exceeds the maximum depth");
  }
  if (Array.isArray(value)) {
    if (value.length > ITEMS) {
      throw new UnsafeInputError("Payload array exceeds the maximum length");
    }
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > KEYS) {
      throw new UnsafeInputError("Payload object exceeds the maximum key count");
    }
    for (const [key, item] of entries) {
      if (isUnsafeKey(key)) {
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

function abortError(reason: unknown): Error {
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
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

function queryPairs(query: Query | undefined): [string, string][] {
  const out: [string, string][] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (isUnsafeKey(key)) {
      throw new UnsafeInputError(`Prototype pollution blocked for key: ${key}`);
    }
    if (value !== undefined && value !== null && value !== "") {
      out.push([key, String(value)]);
    }
  }
  return out;
}

/**
 * One row per OpenAPI operation: `pathKey METHOD operationId [mode]`.
 * Mode `q` takes a query bag, `b` a JSON body, `bq` both, `t` a text body
 * and `o` an octet-stream body.
 */
const OPS =
  "dumps POST createADump;health GET health;indexes GET getIndexes q;indexes POST createIndexWithPrimaryKey b;" +
  "index DELETE deleteAnIndex;index GET showIndex;index PATCH updateIndex b;" +
  "documents DELETE deleteAllDocuments;documents GET getDocuments q;documents POST addOrReplaceDocuments bq;" +
  "documents PUT addOrUpdateDocuments bq;documentDelete DELETE deleteOneDocument t;document GET getOneDocument q;" +
  "documentsDeleteBatch POST deleteDocuments b;search GET searchInIndex q;search POST searchInIndex1 b;" +
  "settings DELETE resetAllSettings;settings GET getAllSettings;settings PATCH updateSettings b;" +
  "settingsDisplayed DELETE resetDisplayedAttributes;settingsDisplayed GET getDisplayedAttributes;" +
  "settingsDisplayed PUT updateDisplayedAttributes b;" +
  "settingsDistinct DELETE resetDistinctAttribute;settingsDistinct GET getDistinctAttribute;" +
  "settingsDistinct PUT updateDistinctAttribute o;" +
  "settingsFaceting DELETE resetFaceting;settingsFaceting GET getFaceting;settingsFaceting PATCH updateFaceting b;" +
  "settingsFilterable DELETE resetFilterableAttributes;settingsFilterable GET getFilterableAttributes;" +
  "settingsFilterable PUT updateFilterableAttributes b;" +
  "settingsPagination DELETE resetPagination;settingsPagination GET getPagination;" +
  "settingsPagination PATCH updatePagination b;" +
  "settingsRanking DELETE resetRankingRules;settingsRanking GET getRankingRules;" +
  "settingsRanking PUT updateRankingRules b;" +
  "settingsSearchable DELETE resetSearchableAttributes;settingsSearchable GET getSearchableAttributes;" +
  "settingsSearchable PUT updateSearchableAttributes b;" +
  "settingsSortable DELETE resetSortableAttributes;settingsSortable GET getSortableAttributes;" +
  "settingsSortable PUT updateSortableAttributes b;" +
  "settingsStopWords DELETE resetStopWords;settingsStopWords GET getStopWords;settingsStopWords PUT updateStopWords b;" +
  "settingsSynonyms DELETE resetSynonyms t;settingsSynonyms GET getSynonyms;settingsSynonyms PUT updateSynonyms b;" +
  "settingsTypo DELETE resetTypoTolerance;settingsTypo GET getTypoTolerance;settingsTypo PATCH updateTypoTolerance b;" +
  "indexStats GET statsOfAnIndex;swapIndexes POST swapIndexes b;keys GET getKeys q;keys POST createAKey b;" +
  "keyGet GET getOneKey;keyDelete DELETE deleteAKey;keyUpdate PATCH updateAKey b;" +
  "multiSearch POST searchOneOrMoreIndexes b;stats GET globalStats;" +
  "tasks DELETE deleteTasks q;tasks GET getAllTasks q;task GET getOneTask;tasksCancel POST cancelTasks q;" +
  "version GET version";

/** Parsed rows: `[pathKey, method, operationId, mode]`. */
const ROWS: readonly (readonly string[])[] = OPS.split(";").map((row) => row.split(" "));

/** Resolves a path key of the table to its OpenAPI path template. */
function pathOf(key: string): string {
  return (API_PATHS as Record<string, string>)[key] ?? "";
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([key = "", method = "", operationId = ""]) => ({
  method,
  path: pathOf(key),
  operationId,
}));

/** Typed signature of one operation method: payload then options. */
export type OperationMethod = (a?: unknown, b?: OperationArgs) => Promise<JsonValue>;

/** Every operation id of the API. */
export type OperationId =
  | "createADump"
  | "health"
  | "getIndexes"
  | "createIndexWithPrimaryKey"
  | "deleteAnIndex"
  | "showIndex"
  | "updateIndex"
  | "deleteAllDocuments"
  | "getDocuments"
  | "addOrReplaceDocuments"
  | "addOrUpdateDocuments"
  | "deleteOneDocument"
  | "getOneDocument"
  | "deleteDocuments"
  | "searchInIndex"
  | "searchInIndex1"
  | "resetAllSettings"
  | "getAllSettings"
  | "updateSettings"
  | "resetDisplayedAttributes"
  | "getDisplayedAttributes"
  | "updateDisplayedAttributes"
  | "resetDistinctAttribute"
  | "getDistinctAttribute"
  | "updateDistinctAttribute"
  | "resetFaceting"
  | "getFaceting"
  | "updateFaceting"
  | "resetFilterableAttributes"
  | "getFilterableAttributes"
  | "updateFilterableAttributes"
  | "resetPagination"
  | "getPagination"
  | "updatePagination"
  | "resetRankingRules"
  | "getRankingRules"
  | "updateRankingRules"
  | "resetSearchableAttributes"
  | "getSearchableAttributes"
  | "updateSearchableAttributes"
  | "resetSortableAttributes"
  | "getSortableAttributes"
  | "updateSortableAttributes"
  | "resetStopWords"
  | "getStopWords"
  | "updateStopWords"
  | "resetSynonyms"
  | "getSynonyms"
  | "updateSynonyms"
  | "resetTypoTolerance"
  | "getTypoTolerance"
  | "updateTypoTolerance"
  | "statsOfAnIndex"
  | "swapIndexes"
  | "getKeys"
  | "createAKey"
  | "getOneKey"
  | "deleteAKey"
  | "updateAKey"
  | "searchOneOrMoreIndexes"
  | "globalStats"
  | "deleteTasks"
  | "getAllTasks"
  | "getOneTask"
  | "cancelTasks"
  | "version";

/** Every operation method installed on the client at construction. */
export type OrchidOperations = { [K in OperationId]: OperationMethod };

/** The client carries every operation of the table as a typed method. */
export interface OrchidClient extends OrchidOperations {}

/** SDK client with every OpenAPI operation as a typed method. */
export type Sdk = OrchidClient;

/** Typed client for the Meilisearch v1.1 API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly opts: ClientOptions;
  private inflight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.opts = options;
    this.baseUrl = options.baseUrl ?? BASE;
    const self = this as unknown as Record<string, OperationMethod>;
    for (const [key = "", method = "", operationId = "", mode = ""] of ROWS) {
      self[operationId] = (a, b) => this.operate(method, key, mode, a, b);
    }
  }

  /** Run one operation of the table by path key and argument mode. */
  operate(method: string, key: string, mode: string, a?: unknown, b?: OperationArgs): Promise<JsonValue> {
    const q = mode.includes("q");
    const bag = (q ? b ?? a : a) as OperationArgs | undefined;
    const input: RequestInput = { signal: bag?.signal };
    if (q) {
      const { signal: _signal, body: _body, contentType: _contentType, text: _text, ...query } = bag ?? {};
      input.query = query;
    }
    if (mode.includes("b") || mode === "t" || mode === "o") {
      const payload = q && b !== undefined ? a : bag?.body ?? bag;
      if (payload !== undefined) {
        input.body = payload as JsonValue;
        if (mode === "t") {
          input.contentType = "text/plain";
        } else if (mode === "o") {
          input.contentType = "application/octet-stream";
        }
      }
    }
    return this.request(method, pathOf(key), input);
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
    const url = new URL(`${prefix}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of queryPairs(query)) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** Resolve the bearer credential; concurrent callers share one refresh. */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.opts.tokenProvider;
    if (provider === undefined) {
      return this.opts.apiKey;
    }
    if (this.inflight === null) {
      const pending = provider();
      this.inflight = pending;
      try {
        return await pending;
      } finally {
        if (this.inflight === pending) {
          this.inflight = null;
        }
      }
    }
    return this.inflight;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.min(seconds * 1000, 2_000);
      }
      const at = Date.parse(header);
      if (Number.isFinite(at)) {
        const delta = at - Date.now();
        if (delta > 0) {
          return Math.min(delta, 2_000);
        }
      }
    }
    return (this.opts.baseDelayMs ?? 50) * (attempt + 1);
  }

  /** Execute any operation of the API by method and path. */
  async request<T = JsonValue>(method: string, path: string, input: RequestInput = {}): Promise<T> {
    const url = this.buildUrl(path, input.query);
    const body = input.body;
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const retries = this.opts.maxRetries ?? 2;
    const timeoutMs = this.opts.timeoutMs ?? 15_000;

    for (let attempt = 0; ; attempt += 1) {
      if (input.signal?.aborted) {
        throw abortError(input.signal.reason);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const forward = (): void => controller.abort();
      input.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.opts.headers ?? {})) {
          headers.set(...sanitizeHeader(key, value));
        }
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set(...sanitizeHeader("Authorization", `Bearer ${token}`));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (body !== undefined) {
          const contentType = input.contentType ?? "application/json";
          headers.set(...sanitizeHeader("Content-Type", contentType));
          payload = contentType === "application/json" ? JSON.stringify(body) : String(body);
          if (encoder.encode(payload).length > BYTES) {
            throw new UnsafeInputError("Request body exceeds the maximum size");
          }
        }

        const response = await (this.opts.fetch ?? globalThis.fetch)(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < retries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, redactSecrets(parsed));
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) {
          throw error;
        }
        if (timedOut) {
          throw new Error(`Request timed out after ${timeoutMs}ms`);
        }
        if (input.signal?.aborted) {
          throw abortError(input.signal.reason);
        }
        if (attempt >= retries) {
          throw error;
        }
        await sleep((this.opts.baseDelayMs ?? 50) * (attempt + 1));
      } finally {
        clearTimeout(timer);
        input.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): Sdk {
  return new OrchidClient(options);
}
