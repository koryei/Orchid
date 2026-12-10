/**
 * Zero-dependency TypeScript SDK for the Azure Search Service API
 * (`apisguru-apis-azure.com-search-searchservice-2017-11-11-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (26 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/datasources", operationId: "DataSources_List" },
  { method: "POST", path: "/datasources", operationId: "DataSources_Create" },
  { method: "DELETE", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Delete" },
  { method: "GET", path: "/datasources('{dataSourceName}')", operationId: "DataSources_Get" },
  { method: "PUT", path: "/datasources('{dataSourceName}')", operationId: "DataSources_CreateOrUpdate" },
  { method: "GET", path: "/indexers", operationId: "Indexers_List" },
  { method: "POST", path: "/indexers", operationId: "Indexers_Create" },
  { method: "DELETE", path: "/indexers('{indexerName}')", operationId: "Indexers_Delete" },
  { method: "GET", path: "/indexers('{indexerName}')", operationId: "Indexers_Get" },
  { method: "PUT", path: "/indexers('{indexerName}')", operationId: "Indexers_CreateOrUpdate" },
  { method: "POST", path: "/indexers('{indexerName}')/search.reset", operationId: "Indexers_Reset" },
  { method: "POST", path: "/indexers('{indexerName}')/search.run", operationId: "Indexers_Run" },
  { method: "GET", path: "/indexers('{indexerName}')/search.status", operationId: "Indexers_GetStatus" },
  { method: "GET", path: "/indexes", operationId: "Indexes_List" },
  { method: "POST", path: "/indexes", operationId: "Indexes_Create" },
  { method: "DELETE", path: "/indexes('{indexName}')", operationId: "Indexes_Delete" },
  { method: "GET", path: "/indexes('{indexName}')", operationId: "Indexes_Get" },
  { method: "PUT", path: "/indexes('{indexName}')", operationId: "Indexes_CreateOrUpdate" },
  { method: "POST", path: "/indexes('{indexName}')/search.analyze", operationId: "Indexes_Analyze" },
  { method: "GET", path: "/indexes('{indexName}')/search.stats", operationId: "Indexes_GetStatistics" },
  { method: "GET", path: "/servicestats", operationId: "GetServiceStatistics" },
  { method: "GET", path: "/synonymmaps", operationId: "SynonymMaps_List" },
  { method: "POST", path: "/synonymmaps", operationId: "SynonymMaps_Create" },
  { method: "DELETE", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_Delete" },
  { method: "GET", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_Get" },
  { method: "PUT", path: "/synonymmaps('{synonymMapName}')", operationId: "SynonymMaps_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Open-ended JSON object used for free-form parts of the Azure Search models. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A datasource definition. */
export interface DataSource {
  readonly name?: string;
  readonly type?: string;
  readonly description?: string;
  readonly credentials?: JsonObject;
  readonly container?: JsonObject;
  readonly [key: string]: unknown;
}

/** An indexer definition. */
export interface Indexer {
  readonly name?: string;
  readonly dataSourceName?: string;
  readonly targetIndexName?: string;
  readonly description?: string;
  readonly [key: string]: unknown;
}

/** An index definition. */
export interface SearchIndex {
  readonly name?: string;
  readonly fields?: readonly JsonObject[];
  readonly [key: string]: unknown;
}

/** A synonym map definition. */
export interface SynonymMap {
  readonly name?: string;
  readonly format?: string;
  readonly synonyms?: string;
  readonly [key: string]: unknown;
}

/** Response of `GET /datasources`. */
export interface DataSourceListResult {
  readonly value?: readonly DataSource[];
  readonly [key: string]: unknown;
}

/** Response of `GET /indexers`. */
export interface IndexerListResult {
  readonly value?: readonly Indexer[];
  readonly [key: string]: unknown;
}

/** Response of `GET /indexes`. */
export interface IndexListResult {
  readonly value?: readonly SearchIndex[];
  readonly [key: string]: unknown;
}

/** Response of `GET /synonymmaps`. */
export interface SynonymMapListResult {
  readonly value?: readonly SynonymMap[];
  readonly [key: string]: unknown;
}

/** Indexer status and execution history. */
export interface IndexerExecutionInfo {
  readonly status?: string;
  readonly lastResult?: JsonObject;
  readonly executionHistory?: readonly JsonObject[];
  readonly [key: string]: unknown;
}

/** Statistics for a single index. */
export interface IndexStatistics {
  readonly documentCount?: number;
  readonly storageSize?: number;
  readonly [key: string]: unknown;
}

/** Service level counters and limits. */
export interface ServiceStatistics {
  readonly counters?: JsonObject;
  readonly limits?: JsonObject;
  readonly [key: string]: unknown;
}

/** Body of `POST /indexes('{indexName}')/search.analyze`. */
export interface AnalyzeRequest {
  readonly text: string;
  readonly analyzer?: string;
  readonly tokenizer?: string;
  readonly tokenFilters?: readonly string[];
  readonly charFilters?: readonly string[];
}

/** Result of an analyzer test. */
export interface AnalyzeResult {
  readonly tokens?: readonly JsonObject[];
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional admin key sent as the `api-key` header. */
  apiKey?: string;
  /** `api-version` query value (default `2017-11-11`). */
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly clientRequestId?: string;
}

/** Options for operations that honour ETag preconditions. */
export interface WriteOptions extends RequestOptions {
  readonly ifMatch?: string;
  readonly ifNoneMatch?: string;
}

/** Options for `PUT /indexes('{indexName}')`. */
export interface IndexWriteOptions extends WriteOptions {
  readonly allowIndexDowntime?: boolean;
}

/** Options for `GET /indexes`. */
export interface ListIndexesOptions extends RequestOptions {
  readonly select?: string;
}

/** Low-level request description accepted by {@link OrchidClient.request}. */
export interface RequestParams {
  readonly path?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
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
const DEFAULT_API_VERSION = "2017-11-11";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PREFER_REPRESENTATION: Readonly<Record<string, string>> = { Prefer: "return=representation" };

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function conditionalHeaders(options: WriteOptions): Record<string, string> {
  const headers: Record<string, string> = {};
  if (options.ifMatch) {
    headers["If-Match"] = options.ifMatch;
  }
  if (options.ifNoneMatch) {
    headers["If-None-Match"] = options.ifNoneMatch;
  }
  return headers;
}

/**
 * Typed client for the Azure Search Service API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://my-search.search.windows.net", apiKey: key });
 * const indexes = await client.listIndexes();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = Object.hasOwn(pathParams, name) ? pathParams[name] : undefined;
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return value
        .split("'")
        .map((part) => encodeURIComponent(part))
        .join("''");
    });
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an arbitrary operation against the service. */
  async request<T>(method: string, path: string, params: RequestParams = {}): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const payload = params.body === undefined ? undefined : JSON.stringify(params.body);
    const callerSignal = params.options?.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const clientRequestId = params.options?.clientRequestId;
        if (clientRequestId) {
          headers.set("client-request-id", sanitizeHeaderValue(clientRequestId));
        }
        if (this.apiKey) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
        if (callerSignal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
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

  /** `GET /datasources` — list every datasource of the service. */
  listDataSources(options: RequestOptions = {}): Promise<DataSourceListResult> {
    return this.request("GET", "/datasources", { options });
  }

  /** `POST /datasources` — create a datasource. */
  createDataSource(body: DataSource, options: RequestOptions = {}): Promise<DataSource> {
    return this.request("POST", "/datasources", { body, options });
  }

  /** `DELETE /datasources('{dataSourceName}')` — delete a datasource. */
  deleteDataSource(dataSourceName: string, options: WriteOptions = {}): Promise<void> {
    return this.request("DELETE", "/datasources('{dataSourceName}')", {
      path: { dataSourceName },
      headers: conditionalHeaders(options),
      options,
    });
  }

  /** `GET /datasources('{dataSourceName}')` — retrieve a datasource. */
  getDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<DataSource> {
    return this.request("GET", "/datasources('{dataSourceName}')", {
      path: { dataSourceName },
      options,
    });
  }

  /** `PUT /datasources('{dataSourceName}')` — create or update a datasource. */
  createOrUpdateDataSource(
    dataSourceName: string,
    body: DataSource,
    options: WriteOptions = {}
  ): Promise<DataSource> {
    return this.request("PUT", "/datasources('{dataSourceName}')", {
      path: { dataSourceName },
      headers: { ...conditionalHeaders(options), ...PREFER_REPRESENTATION },
      body,
      options,
    });
  }

  /** `GET /indexers` — list every indexer of the service. */
  listIndexers(options: RequestOptions = {}): Promise<IndexerListResult> {
    return this.request("GET", "/indexers", { options });
  }

  /** `POST /indexers` — create an indexer. */
  createIndexer(body: Indexer, options: RequestOptions = {}): Promise<Indexer> {
    return this.request("POST", "/indexers", { body, options });
  }

  /** `DELETE /indexers('{indexerName}')` — delete an indexer. */
  deleteIndexer(indexerName: string, options: WriteOptions = {}): Promise<void> {
    return this.request("DELETE", "/indexers('{indexerName}')", {
      path: { indexerName },
      headers: conditionalHeaders(options),
      options,
    });
  }

  /** `GET /indexers('{indexerName}')` — retrieve an indexer. */
  getIndexer(indexerName: string, options: RequestOptions = {}): Promise<Indexer> {
    return this.request("GET", "/indexers('{indexerName}')", { path: { indexerName }, options });
  }

  /** `PUT /indexers('{indexerName}')` — create or update an indexer. */
  createOrUpdateIndexer(
    indexerName: string,
    body: Indexer,
    options: WriteOptions = {}
  ): Promise<Indexer> {
    return this.request("PUT", "/indexers('{indexerName}')", {
      path: { indexerName },
      headers: { ...conditionalHeaders(options), ...PREFER_REPRESENTATION },
      body,
      options,
    });
  }

  /** `POST /indexers('{indexerName}')/search.reset` — reset indexer change tracking. */
  resetIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    return this.request("POST", "/indexers('{indexerName}')/search.reset", {
      path: { indexerName },
      options,
    });
  }

  /** `POST /indexers('{indexerName}')/search.run` — run an indexer on demand. */
  runIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    return this.request("POST", "/indexers('{indexerName}')/search.run", {
      path: { indexerName },
      options,
    });
  }

  /** `GET /indexers('{indexerName}')/search.status` — indexer status and history. */
  getIndexerStatus(
    indexerName: string,
    options: RequestOptions = {}
  ): Promise<IndexerExecutionInfo> {
    return this.request("GET", "/indexers('{indexerName}')/search.status", {
      path: { indexerName },
      options,
    });
  }

  /** `GET /indexes` — list indexes, optionally selecting properties. */
  listIndexes(options: ListIndexesOptions = {}): Promise<IndexListResult> {
    return this.request("GET", "/indexes", { query: { $select: options.select }, options });
  }

  /** `POST /indexes` — create an index. */
  createIndex(body: SearchIndex, options: RequestOptions = {}): Promise<SearchIndex> {
    return this.request("POST", "/indexes", { body, options });
  }

  /** `DELETE /indexes('{indexName}')` — delete an index and its documents. */
  deleteIndex(indexName: string, options: WriteOptions = {}): Promise<void> {
    return this.request("DELETE", "/indexes('{indexName}')", {
      path: { indexName },
      headers: conditionalHeaders(options),
      options,
    });
  }

  /** `GET /indexes('{indexName}')` — retrieve an index definition. */
  getIndex(indexName: string, options: RequestOptions = {}): Promise<SearchIndex> {
    return this.request("GET", "/indexes('{indexName}')", { path: { indexName }, options });
  }

  /** `PUT /indexes('{indexName}')` — create or update an index. */
  createOrUpdateIndex(
    indexName: string,
    body: SearchIndex,
    options: IndexWriteOptions = {}
  ): Promise<SearchIndex> {
    return this.request("PUT", "/indexes('{indexName}')", {
      path: { indexName },
      query: { allowIndexDowntime: options.allowIndexDowntime },
      headers: { ...conditionalHeaders(options), ...PREFER_REPRESENTATION },
      body,
      options,
    });
  }

  /** `POST /indexes('{indexName}')/search.analyze` — test an analyzer on text. */
  analyzeIndex(
    indexName: string,
    body: AnalyzeRequest,
    options: RequestOptions = {}
  ): Promise<AnalyzeResult> {
    return this.request("POST", "/indexes('{indexName}')/search.analyze", {
      path: { indexName },
      body,
      options,
    });
  }

  /** `GET /indexes('{indexName}')/search.stats` — document count and storage usage. */
  getIndexStatistics(indexName: string, options: RequestOptions = {}): Promise<IndexStatistics> {
    return this.request("GET", "/indexes('{indexName}')/search.stats", {
      path: { indexName },
      options,
    });
  }

  /** `GET /servicestats` — service level counters and limits. */
  getServiceStatistics(options: RequestOptions = {}): Promise<ServiceStatistics> {
    return this.request("GET", "/servicestats", { options });
  }

  /** `GET /synonymmaps` — list every synonym map of the service. */
  listSynonymMaps(options: RequestOptions = {}): Promise<SynonymMapListResult> {
    return this.request("GET", "/synonymmaps", { options });
  }

  /** `POST /synonymmaps` — create a synonym map. */
  createSynonymMap(body: SynonymMap, options: RequestOptions = {}): Promise<SynonymMap> {
    return this.request("POST", "/synonymmaps", { body, options });
  }

  /** `DELETE /synonymmaps('{synonymMapName}')` — delete a synonym map. */
  deleteSynonymMap(synonymMapName: string, options: WriteOptions = {}): Promise<void> {
    return this.request("DELETE", "/synonymmaps('{synonymMapName}')", {
      path: { synonymMapName },
      headers: conditionalHeaders(options),
      options,
    });
  }

  /** `GET /synonymmaps('{synonymMapName}')` — retrieve a synonym map. */
  getSynonymMap(synonymMapName: string, options: RequestOptions = {}): Promise<SynonymMap> {
    return this.request("GET", "/synonymmaps('{synonymMapName}')", {
      path: { synonymMapName },
      options,
    });
  }

  /** `PUT /synonymmaps('{synonymMapName}')` — create or update a synonym map. */
  createOrUpdateSynonymMap(
    synonymMapName: string,
    body: SynonymMap,
    options: WriteOptions = {}
  ): Promise<SynonymMap> {
    return this.request("PUT", "/synonymmaps('{synonymMapName}')", {
      path: { synonymMapName },
      headers: { ...conditionalHeaders(options), ...PREFER_REPRESENTATION },
      body,
      options,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
