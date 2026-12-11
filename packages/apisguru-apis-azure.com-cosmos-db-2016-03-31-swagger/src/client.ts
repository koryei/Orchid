/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB resource provider
 * API (`apisguru-apis-azure.com-cosmos-db-2016-03-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All hostile input is normalised by `./security` before a URL or a header is
 * ever built.
 */

import {
  SecurityError,
  cleanPayload,
  isSafeFilter,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safePathParam,
  safeQueryValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/* ------------------------------------------------------------------------- *
 * Shared path segments: every ARM path is assembled from these constants so
 * the long resource-provider prefix is stored exactly once.
 * ------------------------------------------------------------------------- */

/** ARM path prefix shared by every account-scoped operation. */
const A =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}";
/** Account name availability probe. */
const NAME = "/providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}";
/** Throughput sub-resource suffix. */
const TH = "/settings/throughput";
const CASSANDRA = `${A}/apis/cassandra/keyspaces`;
const KEYSPACE = `${CASSANDRA}/{keyspaceName}`;
const CASSANDRA_TABLE = `${KEYSPACE}/tables/{tableName}`;
const GREMLIN_DB = `${A}/apis/gremlin/databases/{databaseName}`;
const GRAPH = `${GREMLIN_DB}/graphs/{graphName}`;
const MONGO_DB = `${A}/apis/mongodb/databases/{databaseName}`;
const MONGO_COLLECTION = `${MONGO_DB}/collections/{collectionName}`;
const SQL_DB = `${A}/apis/sql/databases/{databaseName}`;
const SQL_CONTAINER = `${SQL_DB}/containers/{containerName}`;
const TABLE = `${A}/apis/table/tables/{tableName}`;
const DATABASE = `${A}/databases/{databaseRid}`;
const COLLECTION = `${DATABASE}/collections/{collectionRid}`;
const REGION = `${A}/region/{region}`;

/** Route row: HTTP method, path template, and a trailing marker for writes. */
type Route = readonly [method: string, path: string] | readonly [method: string, path: string, body: 1];

/**
 * Runtime route table. Both the `OrbitClient` operation methods and the
 * `SDK_ENDPOINTS` manifest are generated from this single source of truth.
 */
const ROUTES: Record<string, Route> = {
  listOperations: ["GET", "/providers/Microsoft.DocumentDB/operations"],
  listDatabaseAccounts: ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts"],
  listDatabaseAccountsByResourceGroup: ["GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts"],
  deleteDatabaseAccount: ["DELETE", A],
  getDatabaseAccount: ["GET", A],
  patchDatabaseAccount: ["PATCH", A, 1],
  createOrUpdateDatabaseAccount: ["PUT", A, 1],
  listCassandraKeyspaces: ["GET", CASSANDRA],
  deleteCassandraKeyspace: ["DELETE", KEYSPACE],
  getCassandraKeyspace: ["GET", KEYSPACE],
  createUpdateCassandraKeyspace: ["PUT", KEYSPACE, 1],
  getCassandraKeyspaceThroughput: ["GET", KEYSPACE + TH],
  updateCassandraKeyspaceThroughput: ["PUT", KEYSPACE + TH, 1],
  listCassandraTables: ["GET", `${KEYSPACE}/tables`],
  deleteCassandraTable: ["DELETE", CASSANDRA_TABLE],
  getCassandraTable: ["GET", CASSANDRA_TABLE],
  createUpdateCassandraTable: ["PUT", CASSANDRA_TABLE, 1],
  getCassandraTableThroughput: ["GET", CASSANDRA_TABLE + TH],
  updateCassandraTableThroughput: ["PUT", CASSANDRA_TABLE + TH, 1],
  listGremlinDatabases: ["GET", `${A}/apis/gremlin/databases`],
  deleteGremlinDatabase: ["DELETE", GREMLIN_DB],
  getGremlinDatabase: ["GET", GREMLIN_DB],
  createUpdateGremlinDatabase: ["PUT", GREMLIN_DB, 1],
  listGremlinGraphs: ["GET", `${GREMLIN_DB}/graphs`],
  deleteGremlinGraph: ["DELETE", GRAPH],
  getGremlinGraph: ["GET", GRAPH],
  createUpdateGremlinGraph: ["PUT", GRAPH, 1],
  getGremlinGraphThroughput: ["GET", GRAPH + TH],
  updateGremlinGraphThroughput: ["PUT", GRAPH + TH, 1],
  getGremlinDatabaseThroughput: ["GET", GREMLIN_DB + TH],
  updateGremlinDatabaseThroughput: ["PUT", GREMLIN_DB + TH, 1],
  listMongoDBDatabases: ["GET", `${A}/apis/mongodb/databases`],
  deleteMongoDBDatabase: ["DELETE", MONGO_DB],
  getMongoDBDatabase: ["GET", MONGO_DB],
  createUpdateMongoDBDatabase: ["PUT", MONGO_DB, 1],
  listMongoDBCollections: ["GET", `${MONGO_DB}/collections`],
  deleteMongoDBCollection: ["DELETE", MONGO_COLLECTION],
  getMongoDBCollection: ["GET", MONGO_COLLECTION],
  createUpdateMongoDBCollection: ["PUT", MONGO_COLLECTION, 1],
  getMongoDBCollectionThroughput: ["GET", MONGO_COLLECTION + TH],
  updateMongoDBCollectionThroughput: ["PUT", MONGO_COLLECTION + TH, 1],
  getMongoDBDatabaseThroughput: ["GET", MONGO_DB + TH],
  updateMongoDBDatabaseThroughput: ["PUT", MONGO_DB + TH, 1],
  listSqlDatabases: ["GET", `${A}/apis/sql/databases`],
  deleteSqlDatabase: ["DELETE", SQL_DB],
  getSqlDatabase: ["GET", SQL_DB],
  createUpdateSqlDatabase: ["PUT", SQL_DB, 1],
  listSqlContainers: ["GET", `${SQL_DB}/containers`],
  deleteSqlContainer: ["DELETE", SQL_CONTAINER],
  getSqlContainer: ["GET", SQL_CONTAINER],
  createUpdateSqlContainer: ["PUT", SQL_CONTAINER, 1],
  getSqlContainerThroughput: ["GET", SQL_CONTAINER + TH],
  updateSqlContainerThroughput: ["PUT", SQL_CONTAINER + TH, 1],
  getSqlDatabaseThroughput: ["GET", SQL_DB + TH],
  updateSqlDatabaseThroughput: ["PUT", SQL_DB + TH, 1],
  listTables: ["GET", `${A}/apis/table/tables`],
  deleteTable: ["DELETE", TABLE],
  getTable: ["GET", TABLE],
  createUpdateTable: ["PUT", TABLE, 1],
  getTableThroughput: ["GET", TABLE + TH],
  updateTableThroughput: ["PUT", TABLE + TH, 1],
  listCollectionMetricDefinitions: ["GET", `${COLLECTION}/metricDefinitions`],
  listCollectionMetrics: ["GET", `${COLLECTION}/metrics`],
  listPartitionKeyRangeIdMetrics: ["GET", `${COLLECTION}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`],
  listCollectionPartitionMetrics: ["GET", `${COLLECTION}/partitions/metrics`],
  listCollectionPartitionUsages: ["GET", `${COLLECTION}/partitions/usages`],
  listCollectionUsages: ["GET", `${COLLECTION}/usages`],
  listDatabaseMetricDefinitions: ["GET", `${DATABASE}/metricDefinitions`],
  listDatabaseMetrics: ["GET", `${DATABASE}/metrics`],
  listDatabaseUsages: ["GET", `${DATABASE}/usages`],
  failoverPriorityChange: ["POST", `${A}/failoverPriorityChange`, 1],
  listConnectionStrings: ["POST", `${A}/listConnectionStrings`],
  listKeys: ["POST", `${A}/listKeys`],
  listAccountMetricDefinitions: ["GET", `${A}/metricDefinitions`],
  listAccountMetrics: ["GET", `${A}/metrics`],
  offlineRegion: ["POST", `${A}/offlineRegion`, 1],
  onlineRegion: ["POST", `${A}/onlineRegion`, 1],
  listPercentileMetrics: ["GET", `${A}/percentile/metrics`],
  getReadOnlyKeys: ["GET", `${A}/readonlykeys`],
  listReadOnlyKeys: ["POST", `${A}/readonlykeys`],
  regenerateKey: ["POST", `${A}/regenerateKey`, 1],
  listCollectionRegionMetrics: ["GET", `${REGION}/databases/{databaseRid}/collections/{collectionRid}/metrics`],
  listPartitionKeyRangeIdRegionMetrics: ["GET", `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`],
  listCollectionPartitionRegionMetrics: ["GET", `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`],
  listRegionMetrics: ["GET", `${REGION}/metrics`],
  listPercentileSourceTargetMetrics: ["GET", `${A}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`],
  listPercentileTargetMetrics: ["GET", `${A}/targetRegion/{targetRegion}/percentile/metrics`],
  listAccountUsages: ["GET", `${A}/usages`],
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "HEAD", path: NAME, operationId: "DatabaseAccounts_CheckNameExists" },
  ...Object.entries(ROUTES).map(([operationId, [method, path]]) => ({ method, path, operationId })),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | undefined;

/** Arbitrary JSON payload exchanged with the ARM API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** ARM resource envelope shared by Cosmos DB resources. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: Json;
}

/** An Azure Cosmos DB database account. */
export interface DatabaseAccount extends Resource {
  kind?: string;
}

/** List envelope returned by paged ARM operations. */
export interface ListResult<T = Resource> {
  value?: T[];
  nextLink?: string;
}

/** Resource throughput envelope. */
export type Throughput = Resource;

/** Access keys of a database account. */
export interface KeysResult {
  primaryMasterKey?: string;
  secondaryMasterKey?: string;
  primaryReadonlyMasterKey?: string;
  secondaryReadonlyMasterKey?: string;
}

/** Connection strings of a database account. */
export interface ConnectionStrings {
  connectionStrings?: { connectionString?: string; description?: string }[];
}

/** ARM provider operation list. */
export interface OperationsResult {
  value?: { name?: string; display?: Json }[];
  nextLink?: string;
}

/** Path parameters shared by every account-scoped operation. */
export interface AccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}

/** Scope of a Cassandra keyspace. */
export type KeyspaceScope = AccountScope & { keyspaceName: string };
/** Scope of a Cassandra table. */
export type TableScope = KeyspaceScope & { tableName: string };
/** Scope of a database (shared by Gremlin, MongoDB and SQL). */
export type DatabaseScope = AccountScope & { databaseName: string };
/** Scope of a Gremlin graph. */
export type GraphScope = DatabaseScope & { graphName: string };
/** Scope of a MongoDB collection. */
export type CollectionScope = DatabaseScope & { collectionName: string };
/** Scope of a SQL container. */
export type ContainerScope = DatabaseScope & { containerName: string };
/** Scope of a database resource id. */
export type RidScope = AccountScope & { databaseRid: string };
/** Scope of a collection resource id. */
export type CollectionRidScope = RidScope & { collectionRid: string };
/** Scope of a partition key range. */
export type PartitionScope = CollectionRidScope & { partitionKeyRangeId: string };
/** Scope of one region. */
export type RegionScope = AccountScope & { region: string };
/** Scope of a Table resource. */
export type TableResourceScope = AccountScope & { tableName: string };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** ARM endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value, defaults to `2016-03-31`. */
  apiVersion?: string;
  /** Optional bearer token attached to every request. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** OData `$filter` expression for metrics and usages operations. */
  filter?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_TOKEN = /\{([^}]+)\}/g;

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

/** Throw when an OData filter could be a ReDoS or injection payload. */
function assertFilter(filter: string): void {
  if (!isSafeFilter(filter)) {
    throw new SecurityError("UNSAFE_FILTER", "Potentially catastrophic filter pattern rejected");
  }
}

/**
 * Typed operation surface of {@link OrchidClient}.
 *
 * Every method is declared here (types only, erased at build time) and
 * installed on the prototype from {@link ROUTES}, so the request plumbing is
 * written once while the public API stays fully typed.
 */
export interface OrchidClient {
  listOperations(options?: RequestOptions): Promise<OperationsResult>;
  listDatabaseAccounts(scope: { subscriptionId: string }, options?: RequestOptions): Promise<ListResult<DatabaseAccount>>;
  listDatabaseAccountsByResourceGroup(
    scope: { subscriptionId: string; resourceGroupName: string },
    options?: RequestOptions
  ): Promise<ListResult<DatabaseAccount>>;
  deleteDatabaseAccount(scope: AccountScope, options?: RequestOptions): Promise<void>;
  getDatabaseAccount(scope: AccountScope, options?: RequestOptions): Promise<DatabaseAccount>;
  patchDatabaseAccount(scope: AccountScope, body: Json, options?: RequestOptions): Promise<DatabaseAccount>;
  createOrUpdateDatabaseAccount(scope: AccountScope, body: Json, options?: RequestOptions): Promise<DatabaseAccount>;
  listCassandraKeyspaces(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  deleteCassandraKeyspace(scope: KeyspaceScope, options?: RequestOptions): Promise<void>;
  getCassandraKeyspace(scope: KeyspaceScope, options?: RequestOptions): Promise<Resource>;
  createUpdateCassandraKeyspace(scope: KeyspaceScope, body: Json, options?: RequestOptions): Promise<Resource>;
  getCassandraKeyspaceThroughput(scope: KeyspaceScope, options?: RequestOptions): Promise<Throughput>;
  updateCassandraKeyspaceThroughput(scope: KeyspaceScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  listCassandraTables(scope: KeyspaceScope, options?: RequestOptions): Promise<ListResult>;
  deleteCassandraTable(scope: TableScope, options?: RequestOptions): Promise<void>;
  getCassandraTable(scope: TableScope, options?: RequestOptions): Promise<Resource>;
  createUpdateCassandraTable(scope: TableScope, body: Json, options?: RequestOptions): Promise<Resource>;
  getCassandraTableThroughput(scope: TableScope, options?: RequestOptions): Promise<Throughput>;
  updateCassandraTableThroughput(scope: TableScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  listGremlinDatabases(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  deleteGremlinDatabase(scope: DatabaseScope, options?: RequestOptions): Promise<void>;
  getGremlinDatabase(scope: DatabaseScope, options?: RequestOptions): Promise<Resource>;
  createUpdateGremlinDatabase(scope: DatabaseScope, body: Json, options?: RequestOptions): Promise<Resource>;
  listGremlinGraphs(scope: DatabaseScope, options?: RequestOptions): Promise<ListResult>;
  deleteGremlinGraph(scope: GraphScope, options?: RequestOptions): Promise<void>;
  getGremlinGraph(scope: GraphScope, options?: RequestOptions): Promise<Resource>;
  createUpdateGremlinGraph(scope: GraphScope, body: Json, options?: RequestOptions): Promise<Resource>;
  getGremlinGraphThroughput(scope: GraphScope, options?: RequestOptions): Promise<Throughput>;
  updateGremlinGraphThroughput(scope: GraphScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  getGremlinDatabaseThroughput(scope: DatabaseScope, options?: RequestOptions): Promise<Throughput>;
  updateGremlinDatabaseThroughput(scope: DatabaseScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  listMongoDBDatabases(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  deleteMongoDBDatabase(scope: DatabaseScope, options?: RequestOptions): Promise<void>;
  getMongoDBDatabase(scope: DatabaseScope, options?: RequestOptions): Promise<Resource>;
  createUpdateMongoDBDatabase(scope: DatabaseScope, body: Json, options?: RequestOptions): Promise<Resource>;
  listMongoDBCollections(scope: DatabaseScope, options?: RequestOptions): Promise<ListResult>;
  deleteMongoDBCollection(scope: CollectionScope, options?: RequestOptions): Promise<void>;
  getMongoDBCollection(scope: CollectionScope, options?: RequestOptions): Promise<Resource>;
  createUpdateMongoDBCollection(scope: CollectionScope, body: Json, options?: RequestOptions): Promise<Resource>;
  getMongoDBCollectionThroughput(scope: CollectionScope, options?: RequestOptions): Promise<Throughput>;
  updateMongoDBCollectionThroughput(scope: CollectionScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  getMongoDBDatabaseThroughput(scope: DatabaseScope, options?: RequestOptions): Promise<Throughput>;
  updateMongoDBDatabaseThroughput(scope: DatabaseScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  listSqlDatabases(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  deleteSqlDatabase(scope: DatabaseScope, options?: RequestOptions): Promise<void>;
  getSqlDatabase(scope: DatabaseScope, options?: RequestOptions): Promise<Resource>;
  createUpdateSqlDatabase(scope: DatabaseScope, body: Json, options?: RequestOptions): Promise<Resource>;
  listSqlContainers(scope: DatabaseScope, options?: RequestOptions): Promise<ListResult>;
  deleteSqlContainer(scope: ContainerScope, options?: RequestOptions): Promise<void>;
  getSqlContainer(scope: ContainerScope, options?: RequestOptions): Promise<Resource>;
  createUpdateSqlContainer(scope: ContainerScope, body: Json, options?: RequestOptions): Promise<Resource>;
  getSqlContainerThroughput(scope: ContainerScope, options?: RequestOptions): Promise<Throughput>;
  updateSqlContainerThroughput(scope: ContainerScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  getSqlDatabaseThroughput(scope: DatabaseScope, options?: RequestOptions): Promise<Throughput>;
  updateSqlDatabaseThroughput(scope: DatabaseScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  listTables(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  deleteTable(scope: TableResourceScope, options?: RequestOptions): Promise<void>;
  getTable(scope: TableResourceScope, options?: RequestOptions): Promise<Resource>;
  createUpdateTable(scope: TableResourceScope, body: Json, options?: RequestOptions): Promise<Resource>;
  getTableThroughput(scope: TableResourceScope, options?: RequestOptions): Promise<Throughput>;
  updateTableThroughput(scope: TableResourceScope, body: Json, options?: RequestOptions): Promise<Throughput>;
  listCollectionMetricDefinitions(scope: CollectionRidScope, options?: RequestOptions): Promise<ListResult>;
  listCollectionMetrics(scope: CollectionRidScope, options?: RequestOptions): Promise<ListResult>;
  listPartitionKeyRangeIdMetrics(scope: PartitionScope, options?: RequestOptions): Promise<ListResult>;
  listCollectionPartitionMetrics(scope: CollectionRidScope, options?: RequestOptions): Promise<ListResult>;
  listCollectionPartitionUsages(scope: CollectionRidScope, options?: RequestOptions): Promise<ListResult>;
  listCollectionUsages(scope: CollectionRidScope, options?: RequestOptions): Promise<ListResult>;
  listDatabaseMetricDefinitions(scope: RidScope, options?: RequestOptions): Promise<ListResult>;
  listDatabaseMetrics(scope: RidScope, options?: RequestOptions): Promise<ListResult>;
  listDatabaseUsages(scope: RidScope, options?: RequestOptions): Promise<ListResult>;
  failoverPriorityChange(scope: AccountScope, body: Json, options?: RequestOptions): Promise<void>;
  listConnectionStrings(scope: AccountScope, options?: RequestOptions): Promise<ConnectionStrings>;
  listKeys(scope: AccountScope, options?: RequestOptions): Promise<KeysResult>;
  listAccountMetricDefinitions(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  listAccountMetrics(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  offlineRegion(scope: AccountScope, body: Json, options?: RequestOptions): Promise<void>;
  onlineRegion(scope: AccountScope, body: Json, options?: RequestOptions): Promise<void>;
  listPercentileMetrics(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
  getReadOnlyKeys(scope: AccountScope, options?: RequestOptions): Promise<KeysResult>;
  listReadOnlyKeys(scope: AccountScope, options?: RequestOptions): Promise<KeysResult>;
  regenerateKey(scope: AccountScope, body: Json, options?: RequestOptions): Promise<void>;
  listCollectionRegionMetrics(
    scope: CollectionRidScope & { region: string },
    options?: RequestOptions
  ): Promise<ListResult>;
  listPartitionKeyRangeIdRegionMetrics(
    scope: PartitionScope & { region: string },
    options?: RequestOptions
  ): Promise<ListResult>;
  listCollectionPartitionRegionMetrics(
    scope: CollectionRidScope & { region: string },
    options?: RequestOptions
  ): Promise<ListResult>;
  listRegionMetrics(scope: RegionScope, options?: RequestOptions): Promise<ListResult>;
  listPercentileSourceTargetMetrics(
    scope: AccountScope & { sourceRegion: string; targetRegion: string },
    options?: RequestOptions
  ): Promise<ListResult>;
  listPercentileTargetMetrics(
    scope: AccountScope & { targetRegion: string },
    options?: RequestOptions
  ): Promise<ListResult>;
  listAccountUsages(scope: AccountScope, options?: RequestOptions): Promise<ListResult>;
}

/**
 * Typed client for the Azure Cosmos DB resource provider API.
 *
 * Every hostile input (origin override, traversal, CRLF, prototype pollution,
 * oversized or deeply nested payload, ReDoS-shaped filter) is neutralised or
 * refused before a request is issued, and error messages never echo a
 * credential.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ARM_TOKEN });
 * const account = await client.getDatabaseAccount({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   accountName: "ddb1",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly cache = new Map<string, unknown>();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken =
      options.accessToken === undefined ? undefined : safeHeaderValue("Authorization", options.accessToken);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, filling path tokens and appending query values. */
  buildUrl(template: string, params: object = {}, filter?: string): URL {
    const entries = new Map(Object.entries(params) as [string, unknown][]);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    let baseUrl: URL;
    try {
      baseUrl = new URL(base);
    } catch {
      throw new SecurityError("INVALID_ORIGIN", "Invalid base URL");
    }
    const path = template.replace(PATH_TOKEN, (_token: string, name: string) => {
      const value = entries.get(name);
      entries.delete(name);
      return encodeURIComponent(safePathParam(name, value));
    });
    let url: URL;
    try {
      url = new URL(`${base}${path}`);
    } catch {
      throw new SecurityError("INVALID_URL", "Request URL could not be assembled");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError("UNSUPPORTED_PROTOCOL", `Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.host !== baseUrl.host) {
      throw new SecurityError("SSRF_BLOCKED", "URL origin mismatch (SSRF blocked)");
    }
    if (filter !== undefined && filter !== "") {
      assertFilter(filter);
      url.searchParams.set("$filter", filter);
    }
    for (const [key, value] of entries) {
      if (value === undefined || value === null || value === "") continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        url.searchParams.set(key, safeQueryValue(key, value));
      }
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /** Execute one ARM operation with retries, timeouts and GET caching. */
  async request<T = unknown>(
    method: string,
    template: string,
    params: object = {},
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(template, params, options.filter);
    const payload = body === undefined ? undefined : JSON.stringify(cleanPayload(body));
    const cacheKey = `${method} ${url.toString()}`;
    if (method === "GET" && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey) as T;
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderName(key), safeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          if (method === "GET") {
            this.cache.set(cacheKey, parsed);
          } else {
            this.cache.clear();
          }
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError || options.signal?.aborted) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecrets(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  /**
   * `HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}`.
   *
   * Resolves `false` when the account name is free (HTTP 404).
   */
  async checkNameExists(accountName: string, options: RequestOptions = {}): Promise<boolean> {
    try {
      await this.request<void>("HEAD", NAME, { accountName }, options);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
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

// Install the operation methods declared by the merged interface above.
const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const [name, [method, path, body]] of Object.entries(ROUTES)) {
  const tokenless = !path.includes("{");
  proto[name] = function (this: OrchidClient, first?: unknown, second?: unknown, third?: RequestOptions) {
    if (tokenless) {
      return this.request(method, path, {}, (first as RequestOptions | undefined) ?? {});
    }
    return body === 1
      ? this.request(method, path, first as object, third ?? {}, second)
      : this.request(method, path, first as object, (second as RequestOptions | undefined) ?? {});
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
