/**
 * Zero-dependency TypeScript SDK for the Azure Search Service API
 * (`apisguru-apis-azure.com-search-searchservice-2016-09-01-preview-swagger`).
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

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON document returned by the free-form search service payloads. */
export type JsonObject = Record<string, unknown>;

/** Generic OData collection envelope returned by list operations. */
export interface ListResult<T> {
  value?: T[];
  "@odata.nextLink"?: string;
}

/** Credentials used by an indexer to connect to its data source. */
export interface DataSourceCredentials {
  connectionString: string;
}

/** Information about the entity that will be indexed. */
export interface DataContainer {
  name: string;
  query?: string;
}

/** A datasource definition in the search service. */
export interface DataSource {
  name: string;
  description?: string;
  type: string;
  credentials: DataSourceCredentials;
  container: DataContainer;
  dataChangeDetectionPolicy?: JsonObject;
  dataDeletionDetectionPolicy?: JsonObject;
  "@odata.etag"?: string;
}

/** Response from a list datasources request. */
export type DataSourceListResult = ListResult<DataSource>;

/** A mapping between a data source field and an index field. */
export interface FieldMapping {
  sourceFieldName: string;
  targetFieldName?: string;
  mappingFunction?: { name: string; parameters?: Record<string, unknown> };
}

/** Parameters for indexer execution. */
export interface IndexingParameters {
  batchSize?: number;
  maxFailedItems?: number;
  maxFailedItemsPerBatch?: number;
  base64EncodeKeys?: boolean;
  configuration?: Record<string, unknown>;
}

/** A schedule for indexer execution. */
export interface IndexingSchedule {
  interval: string;
  startTime?: string;
}

/** An indexer definition. */
export interface Indexer {
  name: string;
  description?: string;
  dataSourceName: string;
  targetIndexName: string;
  schedule?: IndexingSchedule;
  parameters?: IndexingParameters;
  fieldMappings?: FieldMapping[];
  disabled?: boolean;
  "@odata.etag"?: string;
}

/** Response from a list indexers request. */
export type IndexerListResult = ListResult<Indexer>;

/** Status of a single indexer execution. */
export interface IndexerExecutionResult {
  status: string;
  errorMessage?: string;
  startTime?: string;
  endTime?: string;
  itemsProcessed?: number;
  itemsFailed?: number;
  initialTrackingState?: string;
  finalTrackingState?: string;
  errors?: { key?: string; errorMessage?: string }[];
  warnings?: { key?: string; message?: string }[];
}

/** Current status and execution history of an indexer. */
export interface IndexerExecutionInfo {
  status: string;
  lastResult?: IndexerExecutionResult;
  executionHistory?: IndexerExecutionResult[];
}

/** A field in an index definition. */
export interface Field {
  name: string;
  type: string;
  key?: boolean;
  searchable?: boolean;
  filterable?: boolean;
  sortable?: boolean;
  facetable?: boolean;
  retrievable?: boolean;
  analyzer?: string;
  searchAnalyzer?: string;
  indexAnalyzer?: string;
  synonymMaps?: string[];
}

/** Defines how the suggest API applies to a group of fields. */
export interface Suggester {
  name: string;
  searchMode: string;
  sourceFields: string[];
}

/** Options controlling cross-origin resource sharing for an index. */
export interface CorsOptions {
  allowedOrigins: string[];
  maxAgeInSeconds?: number;
}

/** An index definition in the search service. */
export interface Index {
  name: string;
  fields: Field[];
  scoringProfiles?: JsonObject[];
  defaultScoringProfile?: string;
  corsOptions?: CorsOptions;
  suggesters?: Suggester[];
  analyzers?: JsonObject[];
  tokenizers?: JsonObject[];
  tokenFilters?: JsonObject[];
  charFilters?: JsonObject[];
  "@odata.etag"?: string;
}

/** Response from a list indexes request. */
export type IndexListResult = ListResult<Index>;

/** Statistics for a given index. */
export interface IndexGetStatisticsResult {
  documentCount?: number;
  storageSize?: number;
}

/** The text and analysis components used to break text into tokens. */
export interface AnalyzeRequest {
  text: string;
  analyzer?: string;
  tokenizer?: string;
  tokenFilters?: string[];
  charFilters?: string[];
}

/** Information about a token returned by an analyzer. */
export interface TokenInfo {
  token?: string;
  startOffset?: number;
  endOffset?: number;
  position?: number;
}

/** The result of testing an analyzer on text. */
export interface AnalyzeResult {
  tokens?: TokenInfo[];
}

/** A resource's usage and quota. */
export interface ResourceCounter {
  usage?: number;
  quota?: number | null;
}

/** Service-level resource counters and quotas. */
export interface ServiceCounters {
  dataSourcesCount?: ResourceCounter;
  documentCount?: ResourceCounter;
  indexersCount?: ResourceCounter;
  indexesCount?: ResourceCounter;
  storageSize?: ResourceCounter;
  synonymMaps?: ResourceCounter;
}

/** Various service level limits. */
export interface ServiceLimits {
  maxFieldsPerIndex?: number | null;
  maxFieldNestingDepthPerIndex?: number | null;
  maxComplexCollectionFieldsPerIndex?: number | null;
}

/** Response from a get service statistics request. */
export interface ServiceStatistics {
  counters?: ServiceCounters;
  limits?: ServiceLimits;
}

/** A synonym map definition in the search service. */
export interface SynonymMap {
  name: string;
  format: string;
  synonyms: string;
  "@odata.etag"?: string;
}

/** Response from a list synonym maps request. */
export type SynonymMapListResult = ListResult<SynonymMap>;

/** Constructor options for {@link SearchServiceClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as `api-version`, defaults to `2016-09-01-Preview`. */
  apiVersion?: string;
  /** Admin or query API key sent as `api-key`. */
  apiKey?: string;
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
  /** Sent as the `client-request-id` header when provided. */
  clientRequestId?: string;
  /** Sent as the `If-Match` header when provided. */
  ifMatch?: string;
  /** Sent as the `If-None-Match` header when provided. */
  ifNoneMatch?: string;
}

/** Options accepted by `Indexes_List`. */
export interface ListIndexesParams {
  /** Comma-separated list of JSON property names, or `*` for all properties. */
  select?: string;
}

/** Options accepted by `Indexes_CreateOrUpdate`. */
export interface CreateOrUpdateIndexParams {
  /** Takes the index offline for a moment so new analysis components can be added. */
  allowIndexDowntime?: boolean;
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
const DEFAULT_API_VERSION = "2016-09-01-Preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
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

function namePath(collection: string, name: string, suffix = ""): string {
  return `/${collection}('${encodeSegment(name)}')${suffix}`;
}

/**
 * Typed client for the Azure Search Service API.
 *
 * @example
 * const client = new SearchServiceClient({ baseUrl: "https://my.search.windows.net", apiKey });
 * const indexes = await client.listIndexes({ select: "name" });
 */
export class SearchServiceClient {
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  /** `GET /datasources` — lists all datasources of the service. */
  async listDataSources(options: RequestOptions = {}): Promise<DataSourceListResult> {
    return this.request<DataSourceListResult>("GET", "/datasources", {}, undefined, options);
  }

  /** `POST /datasources` — creates a new datasource. */
  async createDataSource(body: DataSource, options: RequestOptions = {}): Promise<DataSource> {
    return this.request<DataSource>("POST", "/datasources", {}, body, options);
  }

  /** `GET /datasources('{dataSourceName}')` — retrieves a datasource definition. */
  async getDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<DataSource> {
    return this.request<DataSource>("GET", namePath("datasources", dataSourceName), {}, undefined, options);
  }

  /** `PUT /datasources('{dataSourceName}')` — creates or updates a datasource. */
  async createOrUpdateDataSource(
    dataSourceName: string,
    body: DataSource,
    options: RequestOptions = {}
  ): Promise<DataSource> {
    return this.request<DataSource>(
      "PUT",
      namePath("datasources", dataSourceName),
      {},
      body,
      { ...options, prefer: true }
    );
  }

  /** `DELETE /datasources('{dataSourceName}')` — deletes a datasource. */
  async deleteDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", namePath("datasources", dataSourceName), {}, undefined, options);
  }

  /** `GET /indexers` — lists all indexers of the service. */
  async listIndexers(options: RequestOptions = {}): Promise<IndexerListResult> {
    return this.request<IndexerListResult>("GET", "/indexers", {}, undefined, options);
  }

  /** `POST /indexers` — creates a new indexer. */
  async createIndexer(body: Indexer, options: RequestOptions = {}): Promise<Indexer> {
    return this.request<Indexer>("POST", "/indexers", {}, body, options);
  }

  /** `GET /indexers('{indexerName}')` — retrieves an indexer definition. */
  async getIndexer(indexerName: string, options: RequestOptions = {}): Promise<Indexer> {
    return this.request<Indexer>("GET", namePath("indexers", indexerName), {}, undefined, options);
  }

  /** `PUT /indexers('{indexerName}')` — creates or updates an indexer. */
  async createOrUpdateIndexer(indexerName: string, body: Indexer, options: RequestOptions = {}): Promise<Indexer> {
    return this.request<Indexer>("PUT", namePath("indexers", indexerName), {}, body, { ...options, prefer: true });
  }

  /** `DELETE /indexers('{indexerName}')` — deletes an indexer. */
  async deleteIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", namePath("indexers", indexerName), {}, undefined, options);
  }

  /** `POST /indexers('{indexerName}')/search.reset` — resets indexer change tracking. */
  async resetIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", namePath("indexers", indexerName, "/search.reset"), {}, undefined, options);
  }

  /** `POST /indexers('{indexerName}')/search.run` — runs an indexer on demand. */
  async runIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", namePath("indexers", indexerName, "/search.run"), {}, undefined, options);
  }

  /** `GET /indexers('{indexerName}')/search.status` — returns indexer status and history. */
  async getIndexerStatus(indexerName: string, options: RequestOptions = {}): Promise<IndexerExecutionInfo> {
    return this.request<IndexerExecutionInfo>(
      "GET",
      namePath("indexers", indexerName, "/search.status"),
      {},
      undefined,
      options
    );
  }

  /** `GET /indexes` — lists all indexes of the service. */
  async listIndexes(params: ListIndexesParams = {}, options: RequestOptions = {}): Promise<IndexListResult> {
    return this.request<IndexListResult>("GET", "/indexes", { $select: params.select }, undefined, options);
  }

  /** `POST /indexes` — creates a new index. */
  async createIndex(body: Index, options: RequestOptions = {}): Promise<Index> {
    return this.request<Index>("POST", "/indexes", {}, body, options);
  }

  /** `GET /indexes('{indexName}')` — retrieves an index definition. */
  async getIndex(indexName: string, options: RequestOptions = {}): Promise<Index> {
    return this.request<Index>("GET", namePath("indexes", indexName), {}, undefined, options);
  }

  /** `PUT /indexes('{indexName}')` — creates or updates an index. */
  async createOrUpdateIndex(
    indexName: string,
    body: Index,
    params: CreateOrUpdateIndexParams = {},
    options: RequestOptions = {}
  ): Promise<Index> {
    return this.request<Index>(
      "PUT",
      namePath("indexes", indexName),
      { allowIndexDowntime: params.allowIndexDowntime },
      body,
      { ...options, prefer: true }
    );
  }

  /** `DELETE /indexes('{indexName}')` — deletes an index and all its documents. */
  async deleteIndex(indexName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", namePath("indexes", indexName), {}, undefined, options);
  }

  /** `POST /indexes('{indexName}')/search.analyze` — shows how an analyzer breaks text into tokens. */
  async analyzeIndex(indexName: string, body: AnalyzeRequest, options: RequestOptions = {}): Promise<AnalyzeResult> {
    return this.request<AnalyzeResult>(
      "POST",
      namePath("indexes", indexName, "/search.analyze"),
      {},
      body,
      options
    );
  }

  /** `GET /indexes('{indexName}')/search.stats` — returns index statistics. */
  async getIndexStatistics(indexName: string, options: RequestOptions = {}): Promise<IndexGetStatisticsResult> {
    return this.request<IndexGetStatisticsResult>(
      "GET",
      namePath("indexes", indexName, "/search.stats"),
      {},
      undefined,
      options
    );
  }

  /** `GET /servicestats` — gets service level statistics. */
  async getServiceStatistics(options: RequestOptions = {}): Promise<ServiceStatistics> {
    return this.request<ServiceStatistics>("GET", "/servicestats", {}, undefined, options);
  }

  /** `GET /synonymmaps` — lists all synonym maps of the service. */
  async listSynonymMaps(options: RequestOptions = {}): Promise<SynonymMapListResult> {
    return this.request<SynonymMapListResult>("GET", "/synonymmaps", {}, undefined, options);
  }

  /** `POST /synonymmaps` — creates a new synonym map. */
  async createSynonymMap(body: SynonymMap, options: RequestOptions = {}): Promise<SynonymMap> {
    return this.request<SynonymMap>("POST", "/synonymmaps", {}, body, options);
  }

  /** `GET /synonymmaps('{synonymMapName}')` — retrieves a synonym map definition. */
  async getSynonymMap(synonymMapName: string, options: RequestOptions = {}): Promise<SynonymMap> {
    return this.request<SynonymMap>("GET", namePath("synonymmaps", synonymMapName), {}, undefined, options);
  }

  /** `PUT /synonymmaps('{synonymMapName}')` — creates or updates a synonym map. */
  async createOrUpdateSynonymMap(
    synonymMapName: string,
    body: SynonymMap,
    options: RequestOptions = {}
  ): Promise<SynonymMap> {
    return this.request<SynonymMap>(
      "PUT",
      namePath("synonymmaps", synonymMapName),
      {},
      body,
      { ...options, prefer: true }
    );
  }

  /** `DELETE /synonymmaps('{synonymMapName}')` — deletes a synonym map. */
  async deleteSynonymMap(synonymMapName: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", namePath("synonymmaps", synonymMapName), {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions & { prefer?: boolean }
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
        if (this.apiKey) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        if (options.clientRequestId) {
          headers.set("client-request-id", sanitizeHeaderValue(options.clientRequestId));
        }
        if (options.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        if (options.ifNoneMatch) {
          headers.set("If-None-Match", sanitizeHeaderValue(options.ifNoneMatch));
        }
        if (options.prefer) {
          headers.set("Prefer", "return=representation");
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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

/** Convenience factory mirroring `new SearchServiceClient(options)`. */
export function createClient(options: ClientOptions = {}): SearchServiceClient {
  return new SearchServiceClient(options);
}
