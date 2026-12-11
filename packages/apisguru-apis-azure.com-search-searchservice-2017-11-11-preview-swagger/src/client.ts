/**
 * Zero-dependency TypeScript SDK for the Azure Search Service data-plane API
 * (`apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every request passes a hostile-input gate before it leaves the process:
 * same-origin SSRF checks, path traversal rejection, CRLF/header injection
 * rejection, prototype-pollution rejection on JSON bodies and bounded
 * response/body sizes.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the SearchService OpenAPI document. */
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
  { method: "GET", path: "/skillsets", operationId: "Skillsets_List" },
  { method: "POST", path: "/skillsets", operationId: "Skillsets_Create" },
  { method: "DELETE", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_Delete" },
  { method: "GET", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_Get" },
  { method: "PUT", path: "/skillsets('{skillsetName}')", operationId: "Skillsets_CreateOrUpdate" },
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

/** The type of an Azure Search datasource. */
export type DataSourceType = "azuresql" | "cosmosdb" | "azureblob" | "azuretable";

/** The data type of a field in an Azure Search index. */
export type DataType =
  | "Edm.String"
  | "Edm.Int32"
  | "Edm.Int64"
  | "Edm.Double"
  | "Edm.Boolean"
  | "Edm.DateTimeOffset"
  | "Edm.GeographyPoint"
  | "Edm.ComplexType";

/** The overall indexer status. */
export type IndexerStatus = "unknown" | "error" | "running";

/** The status of an individual indexer execution. */
export type IndexerExecutionStatus = "transientFailure" | "success" | "inProgress" | "reset";

/** Represents information about the entity that will be indexed. */
export interface DataContainer {
  readonly name: string;
  readonly query?: string;
}

/** Credentials used to connect to a datasource. */
export interface DataSourceCredentials {
  readonly connectionString: string;
}

/** Base class for data change detection policies. */
export interface DataChangeDetectionPolicy {
  readonly "@odata.type": string;
  readonly [key: string]: unknown;
}

/** Base class for data deletion detection policies. */
export interface DataDeletionDetectionPolicy {
  readonly "@odata.type": string;
  readonly [key: string]: unknown;
}

/** A datasource definition in Azure Search. */
export interface DataSource {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly description?: string;
  readonly type: DataSourceType;
  readonly credentials: DataSourceCredentials;
  readonly container: DataContainer;
  readonly dataChangeDetectionPolicy?: DataChangeDetectionPolicy;
  readonly dataDeletionDetectionPolicy?: DataDeletionDetectionPolicy;
}

/** Response from a List Datasources request. */
export interface DataSourceListResult {
  readonly value?: readonly DataSource[];
}

/** A function that transforms a value from a datasource before indexing. */
export interface FieldMappingFunction {
  readonly name: string;
  readonly parameters?: Record<string, unknown>;
}

/** A mapping between a datasource field and a target index field. */
export interface FieldMapping {
  readonly sourceFieldName: string;
  readonly targetFieldName?: string;
  readonly mappingFunction?: FieldMappingFunction;
}

/** A schedule for indexer execution. */
export interface IndexingSchedule {
  readonly interval: string;
  readonly startTime?: string;
}

/** Parameters for indexer execution. */
export interface IndexingParameters {
  readonly batchSize?: number;
  readonly maxFailedItems?: number;
  readonly maxFailedItemsPerBatch?: number;
  readonly base64EncodeKeys?: boolean;
  readonly configuration?: Record<string, unknown>;
}

/** An Azure Search indexer. */
export interface Indexer {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly description?: string;
  readonly dataSourceName: string;
  readonly targetIndexName: string;
  readonly skillsetName?: string;
  readonly disabled?: boolean;
  readonly schedule?: IndexingSchedule;
  readonly parameters?: IndexingParameters;
  readonly fieldMappings?: readonly FieldMapping[];
  readonly outputFieldMappings?: readonly FieldMapping[];
}

/** Response from a List Indexers request. */
export interface IndexerListResult {
  readonly value?: readonly Indexer[];
}

/** An item- or document-level indexing error. */
export interface ItemError {
  readonly key?: string;
  readonly errorMessage?: string;
}

/** An item-level indexing warning. */
export interface ItemWarning {
  readonly key?: string;
  readonly message?: string;
}

/** The result of an individual indexer execution. */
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
  readonly warnings?: readonly ItemWarning[];
}

/** The current status and execution history of an indexer. */
export interface IndexerExecutionInfo {
  readonly status?: IndexerStatus;
  readonly lastResult?: IndexerExecutionResult;
  readonly executionHistory?: readonly IndexerExecutionResult[];
}

/** A field in an index definition. */
export interface Field {
  readonly name: string;
  readonly type: DataType;
  readonly key?: boolean;
  readonly searchable?: boolean;
  readonly filterable?: boolean;
  readonly sortable?: boolean;
  readonly facetable?: boolean;
  readonly retrievable?: boolean;
  readonly analyzer?: string;
  readonly searchAnalyzer?: string;
  readonly indexAnalyzer?: string;
  readonly synonymMaps?: readonly string[];
  readonly fields?: readonly Field[];
}

/** A suggester definition. */
export interface Suggester {
  readonly name: string;
  readonly searchMode: "analyzingInfixMatching";
  readonly sourceFields: readonly string[];
}

/** Cross-Origin Resource Sharing options for an index. */
export interface CorsOptions {
  readonly allowedOrigins: readonly string[];
  readonly maxAgeInSeconds?: number;
}

/** A scoring profile of an index. */
export interface ScoringProfile {
  readonly name: string;
  readonly text?: { readonly weights: Record<string, number> };
  readonly functions?: readonly Record<string, unknown>[];
  readonly functionAggregation?: string;
}

/** Credentials of a registered AAD application used to reach Key Vault. */
export interface AzureActiveDirectoryApplicationCredentials {
  readonly applicationId: string;
  readonly applicationSecret?: string;
}

/** A customer-managed encryption key in Azure Key Vault. */
export interface EncryptionKey {
  readonly keyVaultKeyName: string;
  readonly keyVaultKeyVersion: string;
  readonly keyVaultUri: string;
  readonly accessCredentials?: AzureActiveDirectoryApplicationCredentials;
}

/** An index definition in Azure Search. */
export interface Index {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly fields: readonly Field[];
  readonly scoringProfiles?: readonly ScoringProfile[];
  readonly defaultScoringProfile?: string;
  readonly corsOptions?: CorsOptions;
  readonly suggesters?: readonly Suggester[];
  readonly analyzers?: readonly Record<string, unknown>[];
  readonly tokenizers?: readonly Record<string, unknown>[];
  readonly tokenFilters?: readonly Record<string, unknown>[];
  readonly charFilters?: readonly Record<string, unknown>[];
  readonly encryptionKey?: EncryptionKey;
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

/** Some text and analysis components used to break that text into tokens. */
export interface AnalyzeRequest {
  readonly text: string;
  readonly analyzer?: string;
  readonly tokenizer?: string;
  readonly tokenFilters?: readonly string[];
  readonly charFilters?: readonly string[];
}

/** Information about a token returned by an analyzer. */
export interface TokenInfo {
  readonly token?: string;
  readonly startOffset?: number;
  readonly endOffset?: number;
  readonly position?: number;
}

/** The result of testing an analyzer on text. */
export interface AnalyzeResult {
  readonly tokens?: readonly TokenInfo[];
}

/** Usage and quota of one service resource. */
export interface ResourceCounter {
  readonly usage?: number;
  readonly quota?: number;
}

/** Service-level resource counters and quotas. */
export interface ServiceCounters {
  readonly documentCount?: ResourceCounter;
  readonly indexesCount?: ResourceCounter;
  readonly indexersCount?: ResourceCounter;
  readonly dataSourcesCount?: ResourceCounter;
  readonly storageSize?: ResourceCounter;
  readonly synonymMaps?: ResourceCounter;
}

/** Various service level limits. */
export interface ServiceLimits {
  readonly maxFieldsPerIndex?: number;
  readonly maxFieldNestingDepthPerIndex?: number;
  readonly maxComplexCollectionFieldsPerIndex?: number;
}

/** Response from a get service statistics request. */
export interface ServiceStatistics {
  readonly counters?: ServiceCounters;
  readonly limits?: ServiceLimits;
}

/** An input mapping for a skill. */
export interface InputFieldMappingEntry {
  readonly name: string;
  readonly source: string;
}

/** An output mapping for a skill. */
export interface OutputFieldMappingEntry {
  readonly name: string;
  readonly targetName?: string;
}

/** A cognitive skill of a skillset. */
export interface Skill {
  readonly "@odata.type": string;
  readonly description?: string;
  readonly context?: string;
  readonly inputs?: readonly InputFieldMappingEntry[];
  readonly outputs?: readonly OutputFieldMappingEntry[];
  readonly [key: string]: unknown;
}

/** A cognitive service resource attached to a skillset. */
export interface CognitiveServices {
  readonly "@odata.type": string;
  readonly description?: string;
  readonly key?: string;
}

/** A list of cognitive skills. */
export interface Skillset {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly description: string;
  readonly skills: readonly Skill[];
  readonly cognitiveServices?: CognitiveServices;
}

/** Response from a list Skillset request. */
export interface SkillsetListResult {
  readonly value?: readonly Skillset[];
}

/** A synonym map definition in Azure Search. */
export interface SynonymMap {
  readonly "@odata.etag"?: string;
  readonly name: string;
  readonly format: "solr";
  readonly synonyms: string;
  readonly encryptionKey?: EncryptionKey;
}

/** Response from a List SynonymMaps request. */
export interface SynonymMapListResult {
  readonly value?: readonly SynonymMap[];
}

/** Constructor options for {@link SearchServiceClient}. */
export interface ClientOptions {
  /** API root; defaults to `https://<serviceName>.<dnsSuffix>` or the spec server. */
  baseUrl?: string;
  /** Azure Search service name used to derive the default base URL. */
  serviceName?: string;
  /** DNS suffix used with `serviceName` (default `search.windows.net`). */
  dnsSuffix?: string;
  /** `api-version` query value, defaults to `2017-11-11-Preview`. */
  apiVersion?: string;
  /** API key sent as the `api-key` header. */
  apiKey?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Largest response body accepted, in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every operation. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** `client-request-id` header used for debugging. */
  clientRequestId?: string;
  /** `If-Match` header (ETag precondition). */
  ifMatch?: string;
  /** `If-None-Match` header (ETag precondition). */
  ifNoneMatch?: string;
  /** `Prefer` header; defaults to `return=representation` on PUT requests. */
  prefer?: string;
}

/** Options for {@link SearchServiceClient.listIndexes}. */
export interface ListIndexesOptions extends RequestOptions {
  /** Comma-separated list of index properties to retrieve, or `*`. */
  readonly select?: string;
}

/** Options for {@link SearchServiceClient.createOrUpdateIndex}. */
export interface UpdateIndexOptions extends RequestOptions {
  /** Take the index offline to add analyzers, tokenizers or filters. */
  readonly allowIndexDowntime?: boolean;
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

const DEFAULT_API_VERSION = "2017-11-11-Preview";
const DEFAULT_DNS_SUFFIX = "search.windows.net";
const SPEC_DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const UNSAFE_SEGMENT = /^(?:\.|%2e|%2E)*$/;
const TRAVERSAL_MARKERS = /(?:^|[\\/])(?:\.{2}|%2e%2e|%2E%2E)(?:[\\/]|$)/i;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_NESTING_DEPTH = 64;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string | undefined>;
}

/** Reject CR/LF and other control characters before a value reaches a header. */
function sanitizeHeaderValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in header "${name}"`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function requestHeaders(options: RequestOptions): Record<string, string | undefined> {
  return {
    "client-request-id": options.clientRequestId,
    "If-Match": options.ifMatch,
    "If-None-Match": options.ifNoneMatch,
    Prefer: options.prefer,
  };
}

/** Decode a path segment as many times as it keeps changing (handles double encoding). */
function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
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

function encodePathValue(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${key}`);
  }
  if (TRAVERSAL_MARKERS.test(value) || TRAVERSAL_MARKERS.test(fullyDecode(value))) {
    throw new Error(`Path traversal segment rejected: ${key}`);
  }
  const encoded: string[] = [];
  for (const segment of value.split("/")) {
    if (UNSAFE_SEGMENT.test(segment) || segment.includes("\\")) {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
    encoded.push(encodeURIComponent(segment).replace(/'/g, "%27"));
  }
  return encoded.join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(PATH_PARAM, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
}

/** Walk a parsed payload rejecting prototype-pollution keys and absurd nesting. */
function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1);
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  let failed = false;
  try {
    parsed = JSON.parse(text);
  } catch {
    failed = true;
  }
  if (failed) {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  assertSafePayload(parsed);
  return parsed;
}

/**
 * Typed client for the Azure Search Service data-plane API.
 *
 * @example
 * const client = new SearchServiceClient({ serviceName: "mysearch", apiKey: "secret" });
 * const indexes = await client.listIndexes();
 */
export class SearchServiceClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const derived =
      options.baseUrl ??
      (options.serviceName
        ? `https://${options.serviceName}.${options.dnsSuffix ?? DEFAULT_DNS_SUFFIX}`
        : SPEC_DEFAULT_BASE_URL);
    const parsedBase = new URL(derived);
    if (parsedBase.protocol !== "https:" && parsedBase.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsedBase.protocol}`);
    }
    if (parsedBase.username || parsedBase.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = derived.endsWith("/") ? derived.slice(0, -1) : derived;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/^[a-z][a-z0-9+.-]*:/i.test(relative) || relative.startsWith("//")) {
      throw new Error("Absolute URLs are not allowed in endpoint paths (SSRF blocked)");
    }
    if (CONTROL_CHARS.test(relative)) {
      throw new Error("Invalid control character in endpoint path");
    }
    if (TRAVERSAL_MARKERS.test(relative) || TRAVERSAL_MARKERS.test(fullyDecode(relative))) {
      throw new Error("Path traversal segment rejected");
    }
    const base = new URL(this.baseUrl);
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARS.test(text)) {
          throw new Error(`Invalid control character in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /datasources` - lists all datasources available for the service. */
  async listDataSources(options: RequestOptions = {}): Promise<DataSourceListResult> {
    return this.call<DataSourceListResult>("GET", "/datasources", {}, options);
  }

  /** `POST /datasources` - creates a new datasource. */
  async createDataSource(body: DataSource, options: RequestOptions = {}): Promise<DataSource> {
    return this.call<DataSource>("POST", "/datasources", { body }, options);
  }

  /** `DELETE /datasources('{dataSourceName}')` - deletes a datasource. */
  async deleteDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/datasources('{dataSourceName}')", { dataSourceName });
    await this.call<undefined>("DELETE", path, {}, options);
  }

  /** `GET /datasources('{dataSourceName}')` - retrieves a datasource definition. */
  async getDataSource(dataSourceName: string, options: RequestOptions = {}): Promise<DataSource> {
    const path = fillPath("/datasources('{dataSourceName}')", { dataSourceName });
    return this.call<DataSource>("GET", path, {}, options);
  }

  /** `PUT /datasources('{dataSourceName}')` - creates or updates a datasource. */
  async createOrUpdateDataSource(
    dataSourceName: string,
    body: DataSource,
    options: RequestOptions = {}
  ): Promise<DataSource> {
    const path = fillPath("/datasources('{dataSourceName}')", { dataSourceName });
    return this.call<DataSource>("PUT", path, { body }, { prefer: "return=representation", ...options });
  }

  /** `GET /indexers` - lists all indexers available for the service. */
  async listIndexers(options: RequestOptions = {}): Promise<IndexerListResult> {
    return this.call<IndexerListResult>("GET", "/indexers", {}, options);
  }

  /** `POST /indexers` - creates a new indexer. */
  async createIndexer(body: Indexer, options: RequestOptions = {}): Promise<Indexer> {
    return this.call<Indexer>("POST", "/indexers", { body }, options);
  }

  /** `DELETE /indexers('{indexerName}')` - deletes an indexer. */
  async deleteIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/indexers('{indexerName}')", { indexerName });
    await this.call<undefined>("DELETE", path, {}, options);
  }

  /** `GET /indexers('{indexerName}')` - retrieves an indexer definition. */
  async getIndexer(indexerName: string, options: RequestOptions = {}): Promise<Indexer> {
    const path = fillPath("/indexers('{indexerName}')", { indexerName });
    return this.call<Indexer>("GET", path, {}, options);
  }

  /** `PUT /indexers('{indexerName}')` - creates or updates an indexer. */
  async createOrUpdateIndexer(
    indexerName: string,
    body: Indexer,
    options: RequestOptions = {}
  ): Promise<Indexer> {
    const path = fillPath("/indexers('{indexerName}')", { indexerName });
    return this.call<Indexer>("PUT", path, { body }, { prefer: "return=representation", ...options });
  }

  /** `POST /indexers('{indexerName}')/search.reset` - resets indexer change tracking. */
  async resetIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/indexers('{indexerName}')/search.reset", { indexerName });
    await this.call<undefined>("POST", path, {}, options);
  }

  /** `POST /indexers('{indexerName}')/search.run` - runs an indexer on-demand. */
  async runIndexer(indexerName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/indexers('{indexerName}')/search.run", { indexerName });
    await this.call<undefined>("POST", path, {}, options);
  }

  /** `GET /indexers('{indexerName}')/search.status` - indexer status and history. */
  async getIndexerStatus(
    indexerName: string,
    options: RequestOptions = {}
  ): Promise<IndexerExecutionInfo> {
    const path = fillPath("/indexers('{indexerName}')/search.status", { indexerName });
    return this.call<IndexerExecutionInfo>("GET", path, {}, options);
  }

  /** `GET /indexes` - lists all indexes available for the service. */
  async listIndexes(options: ListIndexesOptions = {}): Promise<IndexListResult> {
    return this.call<IndexListResult>("GET", "/indexes", { query: { "$select": options.select } }, options);
  }

  /** `POST /indexes` - creates a new index. */
  async createIndex(body: Index, options: RequestOptions = {}): Promise<Index> {
    return this.call<Index>("POST", "/indexes", { body }, options);
  }

  /** `DELETE /indexes('{indexName}')` - deletes an index and its documents. */
  async deleteIndex(indexName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/indexes('{indexName}')", { indexName });
    await this.call<undefined>("DELETE", path, {}, options);
  }

  /** `GET /indexes('{indexName}')` - retrieves an index definition. */
  async getIndex(indexName: string, options: RequestOptions = {}): Promise<Index> {
    const path = fillPath("/indexes('{indexName}')", { indexName });
    return this.call<Index>("GET", path, {}, options);
  }

  /** `PUT /indexes('{indexName}')` - creates or updates an index. */
  async createOrUpdateIndex(
    indexName: string,
    body: Index,
    options: UpdateIndexOptions = {}
  ): Promise<Index> {
    const path = fillPath("/indexes('{indexName}')", { indexName });
    return this.call<Index>(
      "PUT",
      path,
      { body, query: { allowIndexDowntime: options.allowIndexDowntime } },
      { prefer: "return=representation", ...options }
    );
  }

  /** `POST /indexes('{indexName}')/search.analyze` - shows how an analyzer breaks text into tokens. */
  async analyzeIndex(
    indexName: string,
    body: AnalyzeRequest,
    options: RequestOptions = {}
  ): Promise<AnalyzeResult> {
    const path = fillPath("/indexes('{indexName}')/search.analyze", { indexName });
    return this.call<AnalyzeResult>("POST", path, { body }, options);
  }

  /** `GET /indexes('{indexName}')/search.stats` - document count and storage usage. */
  async getIndexStatistics(
    indexName: string,
    options: RequestOptions = {}
  ): Promise<IndexGetStatisticsResult> {
    const path = fillPath("/indexes('{indexName}')/search.stats", { indexName });
    return this.call<IndexGetStatisticsResult>("GET", path, {}, options);
  }

  /** `GET /servicestats` - service level statistics. */
  async getServiceStatistics(options: RequestOptions = {}): Promise<ServiceStatistics> {
    return this.call<ServiceStatistics>("GET", "/servicestats", {}, options);
  }

  /** `GET /skillsets` - lists all cognitive skillsets. */
  async listSkillsets(options: RequestOptions = {}): Promise<SkillsetListResult> {
    return this.call<SkillsetListResult>("GET", "/skillsets", {}, options);
  }

  /** `POST /skillsets` - creates a new cognitive skillset. */
  async createSkillset(body: Skillset, options: RequestOptions = {}): Promise<Skillset> {
    return this.call<Skillset>("POST", "/skillsets", { body }, options);
  }

  /** `DELETE /skillsets('{skillsetName}')` - deletes a cognitive skillset. */
  async deleteSkillset(skillsetName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/skillsets('{skillsetName}')", { skillsetName });
    await this.call<undefined>("DELETE", path, {}, options);
  }

  /** `GET /skillsets('{skillsetName}')` - retrieves a cognitive skillset. */
  async getSkillset(skillsetName: string, options: RequestOptions = {}): Promise<Skillset> {
    const path = fillPath("/skillsets('{skillsetName}')", { skillsetName });
    return this.call<Skillset>("GET", path, {}, options);
  }

  /** `PUT /skillsets('{skillsetName}')` - creates or updates a cognitive skillset. */
  async createOrUpdateSkillset(
    skillsetName: string,
    body: Skillset,
    options: RequestOptions = {}
  ): Promise<Skillset> {
    const path = fillPath("/skillsets('{skillsetName}')", { skillsetName });
    return this.call<Skillset>("PUT", path, { body }, { prefer: "return=representation", ...options });
  }

  /** `GET /synonymmaps` - lists all synonym maps available for the service. */
  async listSynonymMaps(options: RequestOptions = {}): Promise<SynonymMapListResult> {
    return this.call<SynonymMapListResult>("GET", "/synonymmaps", {}, options);
  }

  /** `POST /synonymmaps` - creates a new synonym map. */
  async createSynonymMap(body: SynonymMap, options: RequestOptions = {}): Promise<SynonymMap> {
    return this.call<SynonymMap>("POST", "/synonymmaps", { body }, options);
  }

  /** `DELETE /synonymmaps('{synonymMapName}')` - deletes a synonym map. */
  async deleteSynonymMap(synonymMapName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/synonymmaps('{synonymMapName}')", { synonymMapName });
    await this.call<undefined>("DELETE", path, {}, options);
  }

  /** `GET /synonymmaps('{synonymMapName}')` - retrieves a synonym map definition. */
  async getSynonymMap(synonymMapName: string, options: RequestOptions = {}): Promise<SynonymMap> {
    const path = fillPath("/synonymmaps('{synonymMapName}')", { synonymMapName });
    return this.call<SynonymMap>("GET", path, {}, options);
  }

  /** `PUT /synonymmaps('{synonymMapName}')` - creates or updates a synonym map. */
  async createOrUpdateSynonymMap(
    synonymMapName: string,
    body: SynonymMap,
    options: RequestOptions = {}
  ): Promise<SynonymMap> {
    const path = fillPath("/synonymmaps('{synonymMapName}')", { synonymMapName });
    return this.call<SynonymMap>("PUT", path, { body }, { prefer: "return=representation", ...options });
  }

  private async call<T>(
    method: string,
    path: string,
    options: SendOptions,
    requestOptions: RequestOptions
  ): Promise<T> {
    const result = await this.send(method, path, {
      ...options,
      signal: requestOptions.signal,
      headers: requestHeaders(requestOptions),
    });
    return result.data as T;
  }

  /** Remove credentials from any text that may end up in an error or a log. */
  redact(text: string): string {
    let out = text;
    for (const secret of [this.apiKey, this.token]) {
      if (secret !== undefined && secret.length > 0) {
        out = out.split(secret).join("[REDACTED]");
      }
    }
    return out
      .replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]")
      .replace(/(api-key["'\s:=]+)[^\s"',;]+/gi, "$1[REDACTED]");
  }

  private async send(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    const coordinator = tokenCoordinators.get(this);
    const baseHeaders = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      baseHeaders.set(assertHeaderName(key), sanitizeHeaderValue(key, value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      if (value !== undefined) {
        baseHeaders.set(assertHeaderName(key), sanitizeHeaderValue(key, value));
      }
    }
    baseHeaders.set("Accept", "application/json");
    if (bodyText !== undefined) {
      baseHeaders.set("Content-Type", "application/json");
    }
    if (this.apiKey !== undefined) {
      baseHeaders.set("api-key", sanitizeHeaderValue("api-key", this.apiKey));
    }
    if (this.token !== undefined) {
      baseHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", this.token)}`);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(baseHeaders);
        const bearer =
          coordinator === undefined ? this.token : await coordinator.current();
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const declared = Number(response.headers.get("content-length") ?? "0");
        if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
          throw new ApiError("Response body too large", response.status, null);
        }
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError("Response body too large", response.status, null);
        }
        const parsed = parseBody(text, response.ok);

        if (response.status === 401 && coordinator !== undefined && attempt < this.maxRetries) {
          await coordinator.refresh(bearer ?? null);
          continue;
        }
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
        if (attempt < this.maxRetries && !controller.signal.aborted) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.scrub(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.scrub(lastError);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private scrub(error: unknown): Error {
    const message = error instanceof Error ? error.message : "Request failed";
    return new Error(this.redact(message));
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

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/**
 * Single-flight bearer token refresher.
 *
 * Concurrent requests that observe an expired token share one refresh call, so
 * a burst of 401 responses can never fan out into a stampede of token requests
 * (or leak several distinct tokens into the same client).
 */
export class TokenRefreshCoordinator {
  private readonly provider: () => Promise<string>;
  private token: string | null = null;
  private inFlight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  /** Number of times the underlying provider has actually been invoked. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Current token, refreshing exactly once if none is cached yet. */
  async current(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    return this.refresh(null);
  }

  /**
   * Refresh after `stale` was rejected. Concurrent callers with the same stale
   * token await a single provider invocation; a token already refreshed by a
   * peer is returned without calling the provider again.
   */
  async refresh(stale: string | null): Promise<string> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    if (stale !== null && this.token !== null && this.token !== stale) {
      return this.token;
    }
    this.refreshes += 1;
    const pending = this.provider().then(
      (fresh: string) => {
        this.token = fresh;
        this.inFlight = null;
        return fresh;
      },
      (error: unknown) => {
        this.inFlight = null;
        throw error;
      }
    );
    this.inFlight = pending;
    return pending;
  }
}

const tokenCoordinators = new WeakMap<SearchServiceClient, TokenRefreshCoordinator>();

/** Attach a single-flight OAuth/bearer refresh coordinator to a client. */
export function attachTokenProvider(
  client: SearchServiceClient,
  provider: () => Promise<string>
): TokenRefreshCoordinator {
  const coordinator = new TokenRefreshCoordinator(provider);
  tokenCoordinators.set(client, coordinator);
  return coordinator;
}
