/**
 * Zero-dependency TypeScript SDK for the Google Cloud Search API v1.
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers`, `AbortController` and `Blob`. There are no runtime npm
 * dependencies.
 *
 * Every operation of
 * `specs/valid/apisguru-apis-googleapis.com-cloudsearch-v1-openapi.json` is
 * implemented here and declared in {@link SDK_ENDPOINTS}.
 *
 * Hardened against hostile input: origin overrides, encoded path traversal,
 * prototype pollution, CRLF header injection, oversized payloads and
 * concurrent OAuth refresh storms.
 */
import type {
  CustomerSettings,
  DataSource,
  Item,
  JsonObject,
  ListDataSourceResponse,
  ListOperationsResponse,
  ListQuerySourcesResponse,
  ListSearchApplicationsResponse,
  Media,
  Operation,
  Schema,
  SearchApplication,
  SearchRequest,
  SearchResponse,
  SuggestRequest,
  SuggestResponse,
} from "./types";

/** Query string values accepted by {@link CloudSearchClient.request}. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  /** Values substituted into `{placeholders}` of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are skipped. */
  query?: QueryParams;
  /** JSON-serialisable payload, or a raw `BodyInit` such as a `Blob`. */
  body?: unknown;
  /** Extra headers merged into this request only. */
  headers?: Record<string, string>;
  /** Caller supplied abort signal, combined with the timeout signal. */
  signal?: AbortSignal;
}

/** Configuration for {@link CloudSearchClient}. */
export interface CloudSearchClientOptions {
  /** API root, defaults to `https://cloudsearch.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Token supplier invoked before every request (supports refresh). */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation, defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 20000. */
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and transport failures. */
export class CloudSearchApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Backoff hint in milliseconds parsed from a `Retry-After` header. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudSearchApiError";
    this.status = status;
    this.body = body;
  }
}

/** Date range accepted by the stats endpoints. */
export interface DateRangeParams {
  fromDay?: number;
  fromMonth?: number;
  fromYear?: number;
  toDay?: number;
  toMonth?: number;
  toYear?: number;
}

const DEFAULT_BASE_URL = "https://cloudsearch.googleapis.com";
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_BODY_DEPTH = 32;
const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

function rejectCrlf(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Refusing ${what} containing CR or LF`);
  }
  return value;
}

/** Header names are restricted to RFC 7230 tokens (no CR, LF, colon or space). */
function checkHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error("Refusing invalid header name");
  }
  return name;
}

/** Rejects keys that would walk the prototype chain of a parsed object. */
function checkKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Refusing unsafe key: ${key}`);
  }
  return key;
}

/** Rejects prototype-polluting keys and unbounded nesting before serialisation. */
function checkJson(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Refusing deeply nested payload");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      checkJson(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      checkKey(key);
      checkJson((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** Decodes a segment up to twice so `%2e%2e` cannot smuggle a traversal. */
function normalizeSegment(segment: string): string {
  let current = segment;
  for (let i = 0; i < 2; i++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Encodes one path segment, rejecting traversal, separators and control bytes. */
function encodeSegment(segment: string): string {
  const normalized = normalizeSegment(segment);
  if (normalized === "." || normalized === ".." || /[/\\\u0000\r\n]/.test(normalized)) {
    throw new Error("Refusing unsafe path segment");
  }
  return encodeURIComponent(segment);
}

/**
 * Resolves a templated path against `baseUrl`.
 *
 * Slashes inside a placeholder value are preserved because Cloud Search
 * resource names are hierarchical (`datasources/{id}/items/{id}`); every other
 * reserved character is percent-encoded and traversal segments are rejected.
 * The resolved URL is pinned to the origin of `baseUrl`, and a base URL that
 * hides its real host behind userinfo is refused outright.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing base URL with embedded credentials");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return String(value)
      .split("/")
      .map((segment) => encodeSegment(segment))
      .join("/");
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(checkKey(key), String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function serializeBody(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined) {
    return undefined;
  }
  if (typeof body === "string") {
    return body;
  }
  if (
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    body instanceof FormData ||
    body instanceof URLSearchParams ||
    (typeof ReadableStream !== "undefined" && body instanceof ReadableStream)
  ) {
    return body as BodyInit;
  }
  if (ArrayBuffer.isView(body)) {
    return body as BodyInit;
  }
  checkJson(body);
  headers.set("Content-Type", "application/json");
  return JSON.stringify(body);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(err: unknown): boolean {
  if (err instanceof CloudSearchApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error && err.name !== "AbortError";
}

function dateRangeQuery(params: DateRangeParams): QueryParams {
  return {
    "fromDate.day": params.fromDay,
    "fromDate.month": params.fromMonth,
    "fromDate.year": params.fromYear,
    "toDate.day": params.toDay,
    "toDate.month": params.toMonth,
    "toDate.year": params.toYear,
  };
}

/** Typed client for the Google Cloud Search API v1. */
export class CloudSearchClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private pendingToken: Promise<string | undefined> | null = null;

  constructor(options: CloudSearchClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 20_000;
  }

  /**
   * Resolves the bearer token, collapsing concurrent refreshes into a single
   * in-flight `getToken` call so racing requests never storm the OAuth server.
   */
  private async bearer(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return this.token;
    }
    if (!this.getToken) {
      return undefined;
    }
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => this.getToken?.())
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Low-level transport with retries, timeouts, abort support and JSON parsing. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof CloudSearchApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(checkHeaderName(key), rejectCrlf(value, "header value"));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(checkHeaderName(key), rejectCrlf(value, "header value"));
      }
    }
    const bearer = await this.bearer();
    if (bearer) {
      headers.set("Authorization", rejectCrlf(`Bearer ${bearer}`, "bearer token"));
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    const payload = serializeBody(opts.body, headers);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    if (opts.signal?.aborted === true) {
      controller.abort();
    } else {
      opts.signal?.addEventListener("abort", onAbort, { once: true });
    }
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new CloudSearchApiError(`HTTP ${response.status} for ${method}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }

  // ---- debug --------------------------------------------------------------

  /** `POST /v1/debug/{name}/items:searchByViewUrl` */
  debugSearchItemsByViewUrl(name: string, body: JsonObject): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/debug/{name}/items:searchByViewUrl", {
      pathParams: { name },
      body,
    });
  }

  /** `POST /v1/debug/{name}:checkAccess` */
  debugCheckAccess(name: string, body: JsonObject, enableDebugging?: boolean): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/debug/{name}:checkAccess", {
      pathParams: { name },
      query: { "debugOptions.enableDebugging": enableDebugging },
      body,
    });
  }

  /** `GET /v1/debug/{parent}/items:forunmappedidentity` */
  debugListItemsForUnmappedIdentity(
    parent: string,
    params: {
      enableDebugging?: boolean;
      groupResourceName?: string;
      pageSize?: number;
      pageToken?: string;
      userResourceName?: string;
    } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/debug/{parent}/items:forunmappedidentity", {
      pathParams: { parent },
      query: {
        "debugOptions.enableDebugging": params.enableDebugging,
        groupResourceName: params.groupResourceName,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        userResourceName: params.userResourceName,
      },
    });
  }

  /** `GET /v1/debug/{parent}/unmappedids` */
  debugListUnmappedIdentities(
    parent: string,
    params: { enableDebugging?: boolean; pageSize?: number; pageToken?: string; resolutionStatusCode?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/debug/{parent}/unmappedids", {
      pathParams: { parent },
      query: {
        "debugOptions.enableDebugging": params.enableDebugging,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        resolutionStatusCode: params.resolutionStatusCode,
      },
    });
  }

  // ---- indexing: items ----------------------------------------------------

  /** `DELETE /v1/indexing/{name}` */
  deleteItem(
    name: string,
    params: { connectorName?: string; enableDebugging?: boolean; mode?: string; version?: string } = {}
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/indexing/{name}", {
      pathParams: { name },
      query: {
        connectorName: params.connectorName,
        "debugOptions.enableDebugging": params.enableDebugging,
        mode: params.mode,
        version: params.version,
      },
    });
  }

  /** `GET /v1/indexing/{name}` */
  getItem(name: string, params: { connectorName?: string; enableDebugging?: boolean } = {}): Promise<Item> {
    return this.request<Item>("GET", "/v1/indexing/{name}", {
      pathParams: { name },
      query: { connectorName: params.connectorName, "debugOptions.enableDebugging": params.enableDebugging },
    });
  }

  /** `GET /v1/indexing/{name}/items` */
  listItems(
    name: string,
    params: {
      brief?: boolean;
      connectorName?: string;
      enableDebugging?: boolean;
      pageSize?: number;
      pageToken?: string;
    } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/indexing/{name}/items", {
      pathParams: { name },
      query: {
        brief: params.brief,
        connectorName: params.connectorName,
        "debugOptions.enableDebugging": params.enableDebugging,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
    });
  }

  /** `POST /v1/indexing/{name}/items:deleteQueueItems` */
  deleteQueueItems(name: string, body: JsonObject): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/indexing/{name}/items:deleteQueueItems", {
      pathParams: { name },
      body,
    });
  }

  /** `POST /v1/indexing/{name}/items:poll` */
  pollItems(name: string, body: JsonObject): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/indexing/{name}/items:poll", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}/items:unreserve` */
  unreserveItems(name: string, body: JsonObject): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/indexing/{name}/items:unreserve", {
      pathParams: { name },
      body,
    });
  }

  // ---- indexing: schema ---------------------------------------------------

  /** `DELETE /v1/indexing/{name}/schema` */
  deleteSchema(name: string, params: { enableDebugging?: boolean } = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/indexing/{name}/schema", {
      pathParams: { name },
      query: { "debugOptions.enableDebugging": params.enableDebugging },
    });
  }

  /** `GET /v1/indexing/{name}/schema` */
  getSchema(name: string, params: { enableDebugging?: boolean } = {}): Promise<Schema> {
    return this.request<Schema>("GET", "/v1/indexing/{name}/schema", {
      pathParams: { name },
      query: { "debugOptions.enableDebugging": params.enableDebugging },
    });
  }

  /** `PUT /v1/indexing/{name}/schema` */
  updateSchema(name: string, body: JsonObject): Promise<Operation> {
    return this.request<Operation>("PUT", "/v1/indexing/{name}/schema", { pathParams: { name }, body });
  }

  // ---- indexing: item mutations ------------------------------------------

  /** `POST /v1/indexing/{name}:index` */
  indexItem(name: string, body: JsonObject): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/indexing/{name}:index", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}:push` */
  pushItem(name: string, body: JsonObject): Promise<Item> {
    return this.request<Item>("POST", "/v1/indexing/{name}:push", { pathParams: { name }, body });
  }

  /** `POST /v1/indexing/{name}:upload` */
  startUploadItem(name: string, body: JsonObject): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/indexing/{name}:upload", { pathParams: { name }, body });
  }

  // ---- media --------------------------------------------------------------

  /** `POST /v1/media/{resourceName}` */
  uploadMedia(resourceName: string, body: Blob | ArrayBuffer | string): Promise<Media> {
    return this.request<Media>("POST", "/v1/media/{resourceName}", {
      pathParams: { resourceName },
      headers: { "Content-Type": "application/octet-stream" },
      body,
    });
  }

  // ---- query --------------------------------------------------------------

  /** `POST /v1/query/search` */
  search(body: SearchRequest): Promise<SearchResponse> {
    return this.request<SearchResponse>("POST", "/v1/query/search", { body });
  }

  /** `GET /v1/query/sources` */
  listQuerySources(
    params: {
      pageToken?: string;
      enableDebugging?: boolean;
      languageCode?: string;
      searchApplicationId?: string;
      timeZone?: string;
    } = {}
  ): Promise<ListQuerySourcesResponse> {
    return this.request<ListQuerySourcesResponse>("GET", "/v1/query/sources", {
      query: {
        pageToken: params.pageToken,
        "requestOptions.debugOptions.enableDebugging": params.enableDebugging,
        "requestOptions.languageCode": params.languageCode,
        "requestOptions.searchApplicationId": params.searchApplicationId,
        "requestOptions.timeZone": params.timeZone,
      },
    });
  }

  /** `POST /v1/query/suggest` */
  suggest(body: SuggestRequest): Promise<SuggestResponse> {
    return this.request<SuggestResponse>("POST", "/v1/query/suggest", { body });
  }

  /** `POST /v1/query:removeActivity` */
  removeActivity(body: JsonObject): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/query:removeActivity", { body });
  }

  // ---- settings -----------------------------------------------------------

  /** `GET /v1/settings/customer` */
  getCustomerSettings(): Promise<CustomerSettings> {
    return this.request<CustomerSettings>("GET", "/v1/settings/customer");
  }

  /** `PATCH /v1/settings/customer` */
  updateCustomerSettings(body: CustomerSettings, updateMask?: string): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/settings/customer", { query: { updateMask }, body });
  }

  /** `GET /v1/settings/datasources` */
  listDataSources(
    params: { enableDebugging?: boolean; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListDataSourceResponse> {
    return this.request<ListDataSourceResponse>("GET", "/v1/settings/datasources", {
      query: {
        "debugOptions.enableDebugging": params.enableDebugging,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
    });
  }

  /** `POST /v1/settings/datasources` */
  createDataSource(body: DataSource): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/settings/datasources", { body });
  }

  /** `GET /v1/settings/searchapplications` */
  listSearchApplications(
    params: { enableDebugging?: boolean; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListSearchApplicationsResponse> {
    return this.request<ListSearchApplicationsResponse>("GET", "/v1/settings/searchapplications", {
      query: {
        "debugOptions.enableDebugging": params.enableDebugging,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
    });
  }

  /** `POST /v1/settings/searchapplications` */
  createSearchApplication(body: SearchApplication): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/settings/searchapplications", { body });
  }

  /** `DELETE /v1/settings/{name}` */
  deleteSearchApplication(name: string, params: { enableDebugging?: boolean } = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/settings/{name}", {
      pathParams: { name },
      query: { "debugOptions.enableDebugging": params.enableDebugging },
    });
  }

  /** `GET /v1/settings/{name}` */
  getSearchApplication(name: string, params: { enableDebugging?: boolean } = {}): Promise<SearchApplication> {
    return this.request<SearchApplication>("GET", "/v1/settings/{name}", {
      pathParams: { name },
      query: { "debugOptions.enableDebugging": params.enableDebugging },
    });
  }

  /** `PATCH /v1/settings/{name}` */
  patchSearchApplication(name: string, body: SearchApplication, updateMask?: string): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/settings/{name}", {
      pathParams: { name },
      query: { updateMask },
      body,
    });
  }

  /** `PUT /v1/settings/{name}` */
  updateSearchApplication(name: string, body: SearchApplication, updateMask?: string): Promise<Operation> {
    return this.request<Operation>("PUT", "/v1/settings/{name}", {
      pathParams: { name },
      query: { updateMask },
      body,
    });
  }

  /** `POST /v1/settings/{name}:reset` */
  resetSearchApplication(name: string, body: JsonObject = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/settings/{name}:reset", { pathParams: { name }, body });
  }

  // ---- stats --------------------------------------------------------------

  /** `GET /v1/stats/index` */
  getIndexStats(params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/index", { query: dateRangeQuery(params) });
  }

  /** `GET /v1/stats/index/{name}` */
  getDataSourceIndexStats(name: string, params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/index/{name}", {
      pathParams: { name },
      query: dateRangeQuery(params),
    });
  }

  /** `GET /v1/stats/query` */
  getQueryStats(params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/query", { query: dateRangeQuery(params) });
  }

  /** `GET /v1/stats/query/{name}` */
  getSearchApplicationQueryStats(name: string, params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/query/{name}", {
      pathParams: { name },
      query: dateRangeQuery(params),
    });
  }

  /** `GET /v1/stats/searchapplication` */
  getSearchApplicationStats(params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/searchapplication", { query: dateRangeQuery(params) });
  }

  /** `GET /v1/stats/session` */
  getSessionStats(params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/session", { query: dateRangeQuery(params) });
  }

  /** `GET /v1/stats/session/{name}` */
  getSearchApplicationSessionStats(name: string, params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/session/{name}", {
      pathParams: { name },
      query: dateRangeQuery(params),
    });
  }

  /** `GET /v1/stats/user` */
  getUserStats(params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/user", { query: dateRangeQuery(params) });
  }

  /** `GET /v1/stats/user/{name}` */
  getSearchApplicationUserStats(name: string, params: DateRangeParams = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/stats/user/{name}", {
      pathParams: { name },
      query: dateRangeQuery(params),
    });
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /v1/{name}` */
  getOperation(name: string): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { pathParams: { name } });
  }

  /** `GET /v1/{name}/lro` */
  listOperations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/lro", {
      pathParams: { name },
      query: { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  // ---- customer bootstrap -------------------------------------------------

  /** `POST /v1:initializeCustomer` */
  initializeCustomer(body: JsonObject = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1:initializeCustomer", { body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK:
 * one entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1/debug/{name}/items:searchByViewUrl", operationId: "cloudsearch.debug.datasources.items.searchByViewUrl" },
  { method: "POST", path: "/v1/debug/{name}:checkAccess", operationId: "cloudsearch.debug.datasources.items.checkAccess" },
  { method: "GET", path: "/v1/debug/{parent}/items:forunmappedidentity", operationId: "cloudsearch.debug.identitysources.items.listForunmappedidentity" },
  { method: "GET", path: "/v1/debug/{parent}/unmappedids", operationId: "cloudsearch.debug.identitysources.unmappedids.list" },
  { method: "DELETE", path: "/v1/indexing/{name}", operationId: "cloudsearch.indexing.datasources.items.delete" },
  { method: "GET", path: "/v1/indexing/{name}", operationId: "cloudsearch.indexing.datasources.items.get" },
  { method: "GET", path: "/v1/indexing/{name}/items", operationId: "cloudsearch.indexing.datasources.items.list" },
  { method: "POST", path: "/v1/indexing/{name}/items:deleteQueueItems", operationId: "cloudsearch.indexing.datasources.items.deleteQueueItems" },
  { method: "POST", path: "/v1/indexing/{name}/items:poll", operationId: "cloudsearch.indexing.datasources.items.poll" },
  { method: "POST", path: "/v1/indexing/{name}/items:unreserve", operationId: "cloudsearch.indexing.datasources.items.unreserve" },
  { method: "DELETE", path: "/v1/indexing/{name}/schema", operationId: "cloudsearch.indexing.datasources.deleteSchema" },
  { method: "GET", path: "/v1/indexing/{name}/schema", operationId: "cloudsearch.indexing.datasources.getSchema" },
  { method: "PUT", path: "/v1/indexing/{name}/schema", operationId: "cloudsearch.indexing.datasources.updateSchema" },
  { method: "POST", path: "/v1/indexing/{name}:index", operationId: "cloudsearch.indexing.datasources.items.index" },
  { method: "POST", path: "/v1/indexing/{name}:push", operationId: "cloudsearch.indexing.datasources.items.push" },
  { method: "POST", path: "/v1/indexing/{name}:upload", operationId: "cloudsearch.indexing.datasources.items.upload" },
  { method: "POST", path: "/v1/media/{resourceName}", operationId: "cloudsearch.media.upload" },
  { method: "POST", path: "/v1/query/search", operationId: "cloudsearch.query.search" },
  { method: "GET", path: "/v1/query/sources", operationId: "cloudsearch.query.sources.list" },
  { method: "POST", path: "/v1/query/suggest", operationId: "cloudsearch.query.suggest" },
  { method: "POST", path: "/v1/query:removeActivity", operationId: "cloudsearch.query.removeActivity" },
  { method: "GET", path: "/v1/settings/customer", operationId: "cloudsearch.settings.getCustomer" },
  { method: "PATCH", path: "/v1/settings/customer", operationId: "cloudsearch.settings.updateCustomer" },
  { method: "GET", path: "/v1/settings/datasources", operationId: "cloudsearch.settings.datasources.list" },
  { method: "POST", path: "/v1/settings/datasources", operationId: "cloudsearch.settings.datasources.create" },
  { method: "GET", path: "/v1/settings/searchapplications", operationId: "cloudsearch.settings.searchapplications.list" },
  { method: "POST", path: "/v1/settings/searchapplications", operationId: "cloudsearch.settings.searchapplications.create" },
  { method: "DELETE", path: "/v1/settings/{name}", operationId: "cloudsearch.settings.searchapplications.delete" },
  { method: "GET", path: "/v1/settings/{name}", operationId: "cloudsearch.settings.searchapplications.get" },
  { method: "PATCH", path: "/v1/settings/{name}", operationId: "cloudsearch.settings.searchapplications.patch" },
  { method: "PUT", path: "/v1/settings/{name}", operationId: "cloudsearch.settings.searchapplications.update" },
  { method: "POST", path: "/v1/settings/{name}:reset", operationId: "cloudsearch.settings.searchapplications.reset" },
  { method: "GET", path: "/v1/stats/index", operationId: "cloudsearch.stats.getIndex" },
  { method: "GET", path: "/v1/stats/index/{name}", operationId: "cloudsearch.stats.index.datasources.get" },
  { method: "GET", path: "/v1/stats/query", operationId: "cloudsearch.stats.getQuery" },
  { method: "GET", path: "/v1/stats/query/{name}", operationId: "cloudsearch.stats.query.searchapplications.get" },
  { method: "GET", path: "/v1/stats/searchapplication", operationId: "cloudsearch.stats.getSearchapplication" },
  { method: "GET", path: "/v1/stats/session", operationId: "cloudsearch.stats.getSession" },
  { method: "GET", path: "/v1/stats/session/{name}", operationId: "cloudsearch.stats.session.searchapplications.get" },
  { method: "GET", path: "/v1/stats/user", operationId: "cloudsearch.stats.getUser" },
  { method: "GET", path: "/v1/stats/user/{name}", operationId: "cloudsearch.stats.user.searchapplications.get" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudsearch.operations.get" },
  { method: "GET", path: "/v1/{name}/lro", operationId: "cloudsearch.operations.lro.list" },
  { method: "POST", path: "/v1:initializeCustomer", operationId: "cloudsearch.initializeCustomer" },
];

/** Convenience map from `METHOD path` to the matching endpoint descriptor. */
export const SDK_ENDPOINTS_BY_KEY: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);
