/**
 * Zero-dependency TypeScript SDK for the Azure Search service data plane
 * (`apisguru-apis-azure.com-search-searchservice-2015-02-28-swagger`).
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
  {
    method: "PUT",
    path: "/datasources('{dataSourceName}')",
    operationId: "DataSources_CreateOrUpdate",
  },
  { method: "GET", path: "/indexers", operationId: "Indexers_List" },
  { method: "POST", path: "/indexers", operationId: "Indexers_Create" },
  { method: "DELETE", path: "/indexers('{indexerName}')", operationId: "Indexers_Delete" },
  { method: "GET", path: "/indexers('{indexerName}')", operationId: "Indexers_Get" },
  { method: "PUT", path: "/indexers('{indexerName}')", operationId: "Indexers_CreateOrUpdate" },
  {
    method: "POST",
    path: "/indexers('{indexerName}')/search.reset",
    operationId: "Indexers_Reset",
  },
  { method: "POST", path: "/indexers('{indexerName}')/search.run", operationId: "Indexers_Run" },
  {
    method: "GET",
    path: "/indexers('{indexerName}')/search.status",
    operationId: "Indexers_GetStatus",
  },
  { method: "GET", path: "/indexes", operationId: "Indexes_List" },
  { method: "POST", path: "/indexes", operationId: "Indexes_Create" },
  { method: "DELETE", path: "/indexes('{indexName}')", operationId: "Indexes_Delete" },
  { method: "GET", path: "/indexes('{indexName}')", operationId: "Indexes_Get" },
  { method: "PUT", path: "/indexes('{indexName}')", operationId: "Indexes_CreateOrUpdate" },
  {
    method: "GET",
    path: "/indexes('{indexName}')/search.stats",
    operationId: "Indexes_GetStatistics",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Credentials used to reach a datasource. */
export interface DataSourceCredentials {
  /** Connection string for the datasource. */
  connectionString: string;
}

/** Information about the entity that will be indexed. */
export interface DataContainer {
  /** Table, view or collection name. */
  name: string;
  /** Query applied to this data container (DocumentDB only). */
  query?: string;
}

/** Abstract base class for data change detection policies. */
export interface DataChangeDetectionPolicy {
  "@odata.type": string;
}

/** Abstract base class for data deletion detection policies. */
export interface DataDeletionDetectionPolicy {
  "@odata.type": string;
}

/** A datasource definition in Azure Search. */
export interface DataSource {
  name: string;
  type: string;
  credentials: DataSourceCredentials;
  container: DataContainer;
  description?: string;
  dataChangeDetectionPolicy?: DataChangeDetectionPolicy;
  dataDeletionDetectionPolicy?: DataDeletionDetectionPolicy;
}

/** Response from a List Datasources request. */
export interface DataSourceListResult {
  readonly value?: readonly DataSource[];
}

/** Parameters for indexer execution. */
export interface IndexingParameters {
  maxFailedItems?: number;
  maxFailedItemsPerBatch?: number;
  base64EncodeKeys?: boolean;
}

/** Schedule for indexer execution. */
export interface IndexingSchedule {
  interval: string;
  startTime?: string;
}

/** An Azure Search indexer. */
export interface Indexer {
  name: string;
  dataSourceName: string;
  targetIndexName: string;
  description?: string;
  parameters?: IndexingParameters;
  schedule?: IndexingSchedule;
}

/** Response from a List Indexers request. */
export interface IndexerListResult {
  readonly value?: readonly Indexer[];
}

/** Overall indexer status. */
export type IndexerStatus = "unknown" | "error" | "running";

/** Status of an individual indexer execution. */
export type IndexerExecutionStatus = "transientFailure" | "success" | "inProgress" | "reset";

/** An item- or document-level indexing error. */
export interface ItemError {
  readonly key?: string;
  readonly errorMessage?: string;
}

/** Result of an individual indexer execution. */
export interface IndexerExecutionResult {
  readonly status?: IndexerExecutionStatus;
  readonly errorMessage?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly itemsProcessed?: number;
  readonly itemsFailed?: number;
  readonly initialTrackingState?: string;
  readonly finalTrackingState?: string;
  readonly errors?: readonly ItemError[];
}

/** Current status and execution history of an indexer. */
export interface IndexerExecutionInfo {
  readonly status?: IndexerStatus;
  readonly lastResult?: IndexerExecutionResult;
  readonly executionHistory?: readonly IndexerExecutionResult[];
}

/** Cross-Origin Resource Sharing options for an index. */
export interface CorsOptions {
  allowedOrigins: readonly string[];
  maxAgeInSeconds?: number;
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
}

/** Interpolation used by a scoring function. */
export type ScoringFunctionInterpolation = "linear" | "constant" | "quadratic" | "logarithmic";

/** Aggregation used to combine scoring functions. */
export type ScoringFunctionAggregation =
  | "sum"
  | "average"
  | "minimum"
  | "maximum"
  | "firstMatching";

/** A function that modifies document scores during ranking. */
export interface ScoringFunction {
  type: string;
  fieldName: string;
  boost: number;
  interpolation?: ScoringFunctionInterpolation;
}

/** Per-field weights used for scoring. */
export interface TextWeights {
  weights: Record<string, number>;
}

/** Parameters influencing scoring in search queries. */
export interface ScoringProfile {
  name: string;
  text?: TextWeights;
  functions?: readonly ScoringFunction[];
  functionAggregation?: ScoringFunctionAggregation;
}

/** Suggester search mode. */
export type SuggesterSearchMode = "analyzingInfixMatching";

/** Defines how the Suggest API applies to a group of fields. */
export interface Suggester {
  name: string;
  searchMode: SuggesterSearchMode;
  sourceFields: readonly string[];
}

/** An index definition in Azure Search. */
export interface Index {
  name: string;
  fields: readonly Field[];
  suggesters?: readonly Suggester[];
  scoringProfiles?: readonly ScoringProfile[];
  defaultScoringProfile?: string;
  corsOptions?: CorsOptions;
}

/** Response from a List Indexes request. */
export interface IndexListResult {
  readonly value?: readonly Index[];
}

/** Statistics for a given index. */
export interface IndexGetStatisticsResult {
  readonly documentCount?: number;
  readonly storageSize?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Service root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Admin key sent as an `api-key` header. */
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
}

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Tracking ID sent as the `client-request-id` header. */
  clientRequestId?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters addressing one named datasource. */
export interface DataSourceParams extends CommonParams {
  dataSourceName: string;
}

/** Parameters carrying a datasource definition. */
export interface DataSourceBodyParams extends CommonParams {
  body: DataSource;
}

/** Parameters addressing one named datasource and carrying a definition. */
export interface DataSourceNameBodyParams extends DataSourceParams {
  body: DataSource;
}

/** Parameters addressing one named indexer. */
export interface IndexerParams extends CommonParams {
  indexerName: string;
}

/** Parameters carrying an indexer definition. */
export interface IndexerBodyParams extends CommonParams {
  body: Indexer;
}

/** Parameters addressing one named indexer and carrying a definition. */
export interface IndexerNameBodyParams extends IndexerParams {
  body: Indexer;
}

/** Parameters addressing one named index. */
export interface IndexParams extends CommonParams {
  indexName: string;
}

/** Parameters carrying an index definition. */
export interface IndexBodyParams extends CommonParams {
  body: Index;
}

/** Parameters addressing one named index and carrying a definition. */
export interface IndexNameBodyParams extends IndexParams {
  body: Index;
}

/** Parameters of the index listing operation. */
export interface IndexListParams extends CommonParams {
  /** Comma-separated list of properties to retrieve, or `*` for all. */
  select?: string;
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
const DEFAULT_API_VERSION = "2015-02-28";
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

function resourcePath(resource: string, name: string, suffix = ""): string {
  return `/${resource}('${encodeSegment(name, `${resource} name`)}')${suffix}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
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
 * Typed client for the Azure Search service data plane.
 *
 * @example
 * const client = new OrchidClient({ apiKey: key });
 * const indexes = await client.listIndexes({ select: "*" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** `GET /datasources` — lists all datasources of the service. */
  async listDataSources(params: CommonParams = {}): Promise<DataSourceListResult> {
    return this.json<DataSourceListResult>("GET", "/datasources", {}, params);
  }

  /** `POST /datasources` — creates a new datasource. */
  async createDataSource(params: DataSourceBodyParams): Promise<DataSource> {
    return this.json<DataSource>("POST", "/datasources", {}, params, params.body);
  }

  /** `DELETE /datasources('{dataSourceName}')` — deletes a datasource. */
  async deleteDataSource(params: DataSourceParams): Promise<void> {
    await this.send("DELETE", resourcePath("datasources", params.dataSourceName), {}, params);
  }

  /** `GET /datasources('{dataSourceName}')` — retrieves a datasource definition. */
  async getDataSource(params: DataSourceParams): Promise<DataSource> {
    return this.json<DataSource>(
      "GET",
      resourcePath("datasources", params.dataSourceName),
      {},
      params
    );
  }

  /** `PUT /datasources('{dataSourceName}')` — creates or updates a datasource. */
  async createOrUpdateDataSource(params: DataSourceNameBodyParams): Promise<DataSource> {
    return this.json<DataSource>(
      "PUT",
      resourcePath("datasources", params.dataSourceName),
      {},
      params,
      params.body
    );
  }

  /** `GET /indexers` — lists all indexers of the service. */
  async listIndexers(params: CommonParams = {}): Promise<IndexerListResult> {
    return this.json<IndexerListResult>("GET", "/indexers", {}, params);
  }

  /** `POST /indexers` — creates a new indexer. */
  async createIndexer(params: IndexerBodyParams): Promise<Indexer> {
    return this.json<Indexer>("POST", "/indexers", {}, params, params.body);
  }

  /** `DELETE /indexers('{indexerName}')` — deletes an indexer. */
  async deleteIndexer(params: IndexerParams): Promise<void> {
    await this.send("DELETE", resourcePath("indexers", params.indexerName), {}, params);
  }

  /** `GET /indexers('{indexerName}')` — retrieves an indexer definition. */
  async getIndexer(params: IndexerParams): Promise<Indexer> {
    return this.json<Indexer>("GET", resourcePath("indexers", params.indexerName), {}, params);
  }

  /** `PUT /indexers('{indexerName}')` — creates or updates an indexer. */
  async createOrUpdateIndexer(params: IndexerNameBodyParams): Promise<Indexer> {
    return this.json<Indexer>(
      "PUT",
      resourcePath("indexers", params.indexerName),
      {},
      params,
      params.body
    );
  }

  /** `POST /indexers('{indexerName}')/search.reset` — resets change tracking. */
  async resetIndexer(params: IndexerParams): Promise<void> {
    await this.send(
      "POST",
      resourcePath("indexers", params.indexerName, "/search.reset"),
      {},
      params
    );
  }

  /** `POST /indexers('{indexerName}')/search.run` — runs an indexer on-demand. */
  async runIndexer(params: IndexerParams): Promise<void> {
    await this.send(
      "POST",
      resourcePath("indexers", params.indexerName, "/search.run"),
      {},
      params
    );
  }

  /** `GET /indexers('{indexerName}')/search.status` — indexer status and history. */
  async getIndexerStatus(params: IndexerParams): Promise<IndexerExecutionInfo> {
    return this.json<IndexerExecutionInfo>(
      "GET",
      resourcePath("indexers", params.indexerName, "/search.status"),
      {},
      params
    );
  }

  /** `GET /indexes` — lists all indexes of the service. */
  async listIndexes(params: IndexListParams = {}): Promise<IndexListResult> {
    return this.json<IndexListResult>("GET", "/indexes", { $select: params.select }, params);
  }

  /** `POST /indexes` — creates a new index. */
  async createIndex(params: IndexBodyParams): Promise<Index> {
    return this.json<Index>("POST", "/indexes", {}, params, params.body);
  }

  /** `DELETE /indexes('{indexName}')` — deletes an index and its documents. */
  async deleteIndex(params: IndexParams): Promise<void> {
    await this.send("DELETE", resourcePath("indexes", params.indexName), {}, params);
  }

  /** `GET /indexes('{indexName}')` — retrieves an index definition. */
  async getIndex(params: IndexParams): Promise<Index> {
    return this.json<Index>("GET", resourcePath("indexes", params.indexName), {}, params);
  }

  /** `PUT /indexes('{indexName}')` — creates or updates an index. */
  async createOrUpdateIndex(params: IndexNameBodyParams): Promise<Index> {
    return this.json<Index>(
      "PUT",
      resourcePath("indexes", params.indexName),
      {},
      params,
      params.body
    );
  }

  /** `GET /indexes('{indexName}')/search.stats` — index statistics. */
  async getIndexStatistics(params: IndexParams): Promise<IndexGetStatisticsResult> {
    return this.json<IndexGetStatisticsResult>(
      "GET",
      resourcePath("indexes", params.indexName, "/search.stats"),
      {},
      params
    );
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    params: CommonParams,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, params, body);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    params: CommonParams,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, {
      "api-version": params.apiVersion ?? this.apiVersion,
      ...query,
    });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (params.clientRequestId !== undefined) {
          headers.set("client-request-id", sanitizeHeaderValue(params.clientRequestId));
        }
        if (this.apiKey !== undefined) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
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
        params.signal?.removeEventListener("abort", forwardAbort);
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
