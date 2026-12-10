/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB Resource Provider API
 * (`apisguru-apis-azure.com-cosmos-db-2015-04-08-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DOCDB = "/providers/Microsoft.DocumentDB";
const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const ACCOUNT = `${SUB}${RG}${DOCDB}/databaseAccounts/{accountName}`;
const CASS_KSP = `${ACCOUNT}/apis/cassandra/keyspaces`;
const CASS_KSP_ONE = `${CASS_KSP}/{keyspaceName}`;
const CASS_TBL = `${CASS_KSP_ONE}/tables`;
const CASS_TBL_ONE = `${CASS_TBL}/{tableName}`;
const GREMLIN_DB = `${ACCOUNT}/apis/gremlin/databases`;
const GREMLIN_DB_ONE = `${GREMLIN_DB}/{databaseName}`;
const GREMLIN_GRAPH = `${GREMLIN_DB_ONE}/graphs`;
const GREMLIN_GRAPH_ONE = `${GREMLIN_GRAPH}/{graphName}`;
const MONGO_DB = `${ACCOUNT}/apis/mongodb/databases`;
const MONGO_DB_ONE = `${MONGO_DB}/{databaseName}`;
const MONGO_COLL = `${MONGO_DB_ONE}/collections`;
const MONGO_COLL_ONE = `${MONGO_COLL}/{collectionName}`;
const SQL_DB = `${ACCOUNT}/apis/sql/databases`;
const SQL_DB_ONE = `${SQL_DB}/{databaseName}`;
const SQL_CONT = `${SQL_DB_ONE}/containers`;
const SQL_CONT_ONE = `${SQL_CONT}/{containerName}`;
const TABLE = `${ACCOUNT}/apis/table/tables`;
const TABLE_ONE = `${TABLE}/{tableName}`;
const DB_RID = `${ACCOUNT}/databases/{databaseRid}`;
const COLL_RID = `${DB_RID}/collections/{collectionRid}`;
const REGION = `${ACCOUNT}/region/{region}`;

/** 100% of the operations defined in the Cosmos DB OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "HEAD", path: `${DOCDB}/databaseAccountNames/{accountName}`, operationId: "DatabaseAccounts_CheckNameExists" },
  { method: "GET", path: `${DOCDB}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${SUB}${DOCDB}/databaseAccounts`, operationId: "DatabaseAccounts_List" },
  { method: "GET", path: `${SUB}${RG}${DOCDB}/databaseAccounts`, operationId: "DatabaseAccounts_ListByResourceGroup" },
  { method: "DELETE", path: ACCOUNT, operationId: "DatabaseAccounts_Delete" },
  { method: "GET", path: ACCOUNT, operationId: "DatabaseAccounts_Get" },
  { method: "PATCH", path: ACCOUNT, operationId: "DatabaseAccounts_Patch" },
  { method: "PUT", path: ACCOUNT, operationId: "DatabaseAccounts_CreateOrUpdate" },
  { method: "GET", path: CASS_KSP, operationId: "DatabaseAccounts_ListCassandraKeyspaces" },
  { method: "DELETE", path: CASS_KSP_ONE, operationId: "DatabaseAccounts_DeleteCassandraKeyspace" },
  { method: "GET", path: CASS_KSP_ONE, operationId: "DatabaseAccounts_GetCassandraKeyspace" },
  { method: "PUT", path: CASS_KSP_ONE, operationId: "DatabaseAccounts_CreateUpdateCassandraKeyspace" },
  { method: "GET", path: `${CASS_KSP_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetCassandraKeyspaceThroughput" },
  { method: "PUT", path: `${CASS_KSP_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateCassandraKeyspaceThroughput" },
  { method: "GET", path: CASS_TBL, operationId: "DatabaseAccounts_ListCassandraTables" },
  { method: "DELETE", path: CASS_TBL_ONE, operationId: "DatabaseAccounts_DeleteCassandraTable" },
  { method: "GET", path: CASS_TBL_ONE, operationId: "DatabaseAccounts_GetCassandraTable" },
  { method: "PUT", path: CASS_TBL_ONE, operationId: "DatabaseAccounts_CreateUpdateCassandraTable" },
  { method: "GET", path: `${CASS_TBL_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetCassandraTableThroughput" },
  { method: "PUT", path: `${CASS_TBL_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateCassandraTableThroughput" },
  { method: "GET", path: GREMLIN_DB, operationId: "DatabaseAccounts_ListGremlinDatabases" },
  { method: "DELETE", path: GREMLIN_DB_ONE, operationId: "DatabaseAccounts_DeleteGremlinDatabase" },
  { method: "GET", path: GREMLIN_DB_ONE, operationId: "DatabaseAccounts_GetGremlinDatabase" },
  { method: "PUT", path: GREMLIN_DB_ONE, operationId: "DatabaseAccounts_CreateUpdateGremlinDatabase" },
  { method: "GET", path: GREMLIN_GRAPH, operationId: "DatabaseAccounts_ListGremlinGraphs" },
  { method: "DELETE", path: GREMLIN_GRAPH_ONE, operationId: "DatabaseAccounts_DeleteGremlinGraph" },
  { method: "GET", path: GREMLIN_GRAPH_ONE, operationId: "DatabaseAccounts_GetGremlinGraph" },
  { method: "PUT", path: GREMLIN_GRAPH_ONE, operationId: "DatabaseAccounts_CreateUpdateGremlinGraph" },
  { method: "GET", path: `${GREMLIN_GRAPH_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetGremlinGraphThroughput" },
  { method: "PUT", path: `${GREMLIN_GRAPH_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateGremlinGraphThroughput" },
  { method: "GET", path: `${GREMLIN_DB_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetGremlinDatabaseThroughput" },
  { method: "PUT", path: `${GREMLIN_DB_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateGremlinDatabaseThroughput" },
  { method: "GET", path: MONGO_DB, operationId: "DatabaseAccounts_ListMongoDBDatabases" },
  { method: "DELETE", path: MONGO_DB_ONE, operationId: "DatabaseAccounts_DeleteMongoDBDatabase" },
  { method: "GET", path: MONGO_DB_ONE, operationId: "DatabaseAccounts_GetMongoDBDatabase" },
  { method: "PUT", path: MONGO_DB_ONE, operationId: "DatabaseAccounts_CreateUpdateMongoDBDatabase" },
  { method: "GET", path: MONGO_COLL, operationId: "DatabaseAccounts_ListMongoDBCollections" },
  { method: "DELETE", path: MONGO_COLL_ONE, operationId: "DatabaseAccounts_DeleteMongoDBCollection" },
  { method: "GET", path: MONGO_COLL_ONE, operationId: "DatabaseAccounts_GetMongoDBCollection" },
  { method: "PUT", path: MONGO_COLL_ONE, operationId: "DatabaseAccounts_CreateUpdateMongoDBCollection" },
  { method: "GET", path: `${MONGO_COLL_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetMongoDBCollectionThroughput" },
  { method: "PUT", path: `${MONGO_COLL_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateMongoDBCollectionThroughput" },
  { method: "GET", path: `${MONGO_DB_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetMongoDBDatabaseThroughput" },
  { method: "PUT", path: `${MONGO_DB_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateMongoDBDatabaseThroughput" },
  { method: "GET", path: SQL_DB, operationId: "DatabaseAccounts_ListSqlDatabases" },
  { method: "DELETE", path: SQL_DB_ONE, operationId: "DatabaseAccounts_DeleteSqlDatabase" },
  { method: "GET", path: SQL_DB_ONE, operationId: "DatabaseAccounts_GetSqlDatabase" },
  { method: "PUT", path: SQL_DB_ONE, operationId: "DatabaseAccounts_CreateUpdateSqlDatabase" },
  { method: "GET", path: SQL_CONT, operationId: "DatabaseAccounts_ListSqlContainers" },
  { method: "DELETE", path: SQL_CONT_ONE, operationId: "DatabaseAccounts_DeleteSqlContainer" },
  { method: "GET", path: SQL_CONT_ONE, operationId: "DatabaseAccounts_GetSqlContainer" },
  { method: "PUT", path: SQL_CONT_ONE, operationId: "DatabaseAccounts_CreateUpdateSqlContainer" },
  { method: "GET", path: `${SQL_CONT_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetSqlContainerThroughput" },
  { method: "PUT", path: `${SQL_CONT_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateSqlContainerThroughput" },
  { method: "GET", path: `${SQL_DB_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetSqlDatabaseThroughput" },
  { method: "PUT", path: `${SQL_DB_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateSqlDatabaseThroughput" },
  { method: "GET", path: TABLE, operationId: "DatabaseAccounts_ListTables" },
  { method: "DELETE", path: TABLE_ONE, operationId: "DatabaseAccounts_DeleteTable" },
  { method: "GET", path: TABLE_ONE, operationId: "DatabaseAccounts_GetTable" },
  { method: "PUT", path: TABLE_ONE, operationId: "DatabaseAccounts_CreateUpdateTable" },
  { method: "GET", path: `${TABLE_ONE}/settings/throughput`, operationId: "DatabaseAccounts_GetTableThroughput" },
  { method: "PUT", path: `${TABLE_ONE}/settings/throughput`, operationId: "DatabaseAccounts_UpdateTableThroughput" },
  { method: "GET", path: `${COLL_RID}/metricDefinitions`, operationId: "Collection_ListMetricDefinitions" },
  { method: "GET", path: `${COLL_RID}/metrics`, operationId: "Collection_ListMetrics" },
  { method: "GET", path: `${COLL_RID}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, operationId: "PartitionKeyRangeId_ListMetrics" },
  { method: "GET", path: `${COLL_RID}/partitions/metrics`, operationId: "CollectionPartition_ListMetrics" },
  { method: "GET", path: `${COLL_RID}/partitions/usages`, operationId: "CollectionPartition_ListUsages" },
  { method: "GET", path: `${COLL_RID}/usages`, operationId: "Collection_ListUsages" },
  { method: "GET", path: `${DB_RID}/metricDefinitions`, operationId: "Database_ListMetricDefinitions" },
  { method: "GET", path: `${DB_RID}/metrics`, operationId: "Database_ListMetrics" },
  { method: "GET", path: `${DB_RID}/usages`, operationId: "Database_ListUsages" },
  { method: "POST", path: `${ACCOUNT}/failoverPriorityChange`, operationId: "DatabaseAccounts_FailoverPriorityChange" },
  { method: "POST", path: `${ACCOUNT}/listConnectionStrings`, operationId: "DatabaseAccounts_ListConnectionStrings" },
  { method: "POST", path: `${ACCOUNT}/listKeys`, operationId: "DatabaseAccounts_ListKeys" },
  { method: "GET", path: `${ACCOUNT}/metricDefinitions`, operationId: "DatabaseAccounts_ListMetricDefinitions" },
  { method: "GET", path: `${ACCOUNT}/metrics`, operationId: "DatabaseAccounts_ListMetrics" },
  { method: "POST", path: `${ACCOUNT}/offlineRegion`, operationId: "DatabaseAccounts_OfflineRegion" },
  { method: "POST", path: `${ACCOUNT}/onlineRegion`, operationId: "DatabaseAccounts_OnlineRegion" },
  { method: "GET", path: `${ACCOUNT}/percentile/metrics`, operationId: "Percentile_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/readonlykeys`, operationId: "DatabaseAccounts_GetReadOnlyKeys" },
  { method: "POST", path: `${ACCOUNT}/readonlykeys`, operationId: "DatabaseAccounts_ListReadOnlyKeys" },
  { method: "POST", path: `${ACCOUNT}/regenerateKey`, operationId: "DatabaseAccounts_RegenerateKey" },
  { method: "GET", path: `${REGION}/databases/{databaseRid}/collections/{collectionRid}/metrics`, operationId: "CollectionRegion_ListMetrics" },
  { method: "GET", path: `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, operationId: "PartitionKeyRangeIdRegion_ListMetrics" },
  { method: "GET", path: `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`, operationId: "CollectionPartitionRegion_ListMetrics" },
  { method: "GET", path: `${REGION}/metrics`, operationId: "DatabaseAccountRegion_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`, operationId: "PercentileSourceTarget_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/targetRegion/{targetRegion}/percentile/metrics`, operationId: "PercentileTarget_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/usages`, operationId: "DatabaseAccounts_ListUsages" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Generic ARM list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Throughput resource. */
export interface Throughput extends Resource {
  readonly properties?: { readonly throughput?: number };
}

/** Throughput update parameters. */
export interface ThroughputUpdateParameters {
  readonly properties: { readonly resource: { readonly throughput: number } };
}

/** Consistency policy of a database account. */
export interface ConsistencyPolicy {
  readonly defaultConsistencyLevel: string;
  readonly maxIntervalInSeconds?: number;
  readonly maxStalenessPrefix?: number;
}

/** A region in which an account is deployed. */
export interface Location {
  readonly id?: string;
  readonly locationName?: string;
  readonly documentEndpoint?: string;
  readonly failoverPriority?: number;
  readonly isZoneRedundant?: boolean;
  readonly provisioningState?: string;
}

/** Failover policy of a region. */
export interface FailoverPolicy {
  readonly id?: string;
  readonly locationName?: string;
  readonly failoverPriority?: number;
}

/** Database account properties. */
export interface DatabaseAccountProperties {
  readonly provisioningState?: string;
  readonly documentEndpoint?: string;
  readonly databaseAccountOfferType?: string;
  readonly consistencyPolicy?: ConsistencyPolicy;
  readonly writeLocations?: readonly Location[];
  readonly readLocations?: readonly Location[];
  readonly failoverPolicies?: readonly FailoverPolicy[];
  readonly ipRangeFilter?: string;
  readonly isVirtualNetworkFilterEnabled?: boolean;
  readonly enableMultipleWriteLocations?: boolean;
  readonly enableCassandraConnector?: boolean;
  readonly capabilities?: readonly { readonly name?: string }[];
  readonly virtualNetworkRules?: readonly { readonly id?: string }[];
}

/** An Azure Cosmos DB database account. */
export interface DatabaseAccount extends Resource {
  readonly kind?: string;
  readonly properties?: DatabaseAccountProperties;
}

/** Database account create/update parameters. */
export interface DatabaseAccountCreateUpdateParameters extends Resource {
  readonly kind?: string;
  readonly properties: DatabaseAccountProperties & {
    readonly locations: readonly Location[];
    readonly databaseAccountOfferType: string;
  };
}

/** Database account patch parameters. */
export interface DatabaseAccountPatchParameters {
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: { readonly capabilities?: readonly { readonly name?: string }[] };
}

/** Access keys of a database account. */
export interface DatabaseAccountListKeysResult {
  readonly primaryMasterKey?: string;
  readonly secondaryMasterKey?: string;
  readonly primaryReadonlyMasterKey?: string;
  readonly secondaryReadonlyMasterKey?: string;
}

/** Read-only access keys of a database account. */
export interface DatabaseAccountListReadOnlyKeysResult {
  readonly primaryReadonlyMasterKey?: string;
  readonly secondaryReadonlyMasterKey?: string;
}

/** Connection strings of a database account. */
export interface DatabaseAccountListConnectionStringsResult {
  readonly connectionStrings?: readonly { readonly connectionString?: string; readonly description?: string }[];
}

/** Key regeneration parameters. */
export interface DatabaseAccountRegenerateKeyParameters {
  readonly keyKind: "primary" | "secondary" | "primaryReadonly" | "secondaryReadonly";
}

/** Region online/offline parameters. */
export interface RegionForOnlineOffline {
  readonly region: string;
}

/** Failover policies for a failover priority change. */
export interface FailoverPolicies {
  readonly failoverPolicies: readonly FailoverPolicy[];
}

/** A metric definition. */
export interface MetricDefinition {
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
  readonly unit?: string;
  readonly primaryAggregationType?: string;
  readonly resourceUri?: string;
  readonly metricAvailabilities?: readonly { readonly timeGrain?: string; readonly retention?: string }[];
}

/** Metric definitions list result. */
export interface MetricDefinitionsListResult {
  readonly value?: readonly MetricDefinition[];
}

/** A metric value point. */
export interface MetricValue {
  readonly timestamp?: string;
  readonly total?: number;
  readonly average?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly _count?: number;
}

/** A metric. */
export interface Metric {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
  readonly metricValues?: readonly MetricValue[];
}

/** Metric list result. */
export interface MetricListResult {
  readonly value?: readonly Metric[];
}

/** Percentile metric value point. */
export interface PercentileMetricValue extends MetricValue {
  readonly P10?: number;
  readonly P25?: number;
  readonly P50?: number;
  readonly P75?: number;
  readonly P90?: number;
  readonly P95?: number;
  readonly P99?: number;
}

/** A percentile metric. */
export interface PercentileMetric {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
  readonly metricValues?: readonly PercentileMetricValue[];
}

/** Percentile metric list result. */
export interface PercentileMetricListResult {
  readonly value?: readonly PercentileMetric[];
}

/** A partition metric. */
export interface PartitionMetric extends Metric {
  readonly partitionId?: string;
  readonly partitionKeyRangeId?: string;
}

/** Partition metric list result. */
export interface PartitionMetricListResult {
  readonly value?: readonly PartitionMetric[];
}

/** A usage entry. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly quotaPeriod?: string;
  readonly unit?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

/** Usages result. */
export interface UsagesResult {
  readonly value?: readonly Usage[];
}

/** A partition usage entry. */
export interface PartitionUsage extends Usage {
  readonly partitionId?: string;
  readonly partitionKeyRangeId?: string;
}

/** Partition usages result. */
export interface PartitionUsagesResult {
  readonly value?: readonly PartitionUsage[];
}

/** An operation of the Cosmos DB resource provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly Provider?: string;
    readonly Resource?: string;
    readonly Operation?: string;
    readonly Description?: string;
  };
}

/** Operations list result. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Error response envelope. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link CosmosDbClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-04-08`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
}

/** Path parameters shared by most operations. */
export interface AccountScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Path parameters for a resource below a database account. */
export interface AccountScopeWith extends AccountScope {
  readonly databaseRid?: string;
  readonly collectionRid?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-04-08";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

/**
 * Typed client for the Azure Cosmos DB Resource Provider API.
 *
 * @example
 * const client = new CosmosDbClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.listDatabaseAccounts("subid");
 */
export class CosmosDbClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /**
   * Dispatch any operation from {@link SDK_ENDPOINTS} by its `operationId`.
   * `pathParams` fill the `{...}` placeholders of the operation path.
   */
  async invoke(
    operationId: string,
    pathParams: Readonly<Record<string, string>> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const path = fillPath(endpoint.path, pathParams);
    return this.sendRaw(endpoint.method, path, { body, signal: options.signal });
  }

  /** `HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}`. */
  async checkNameExists(accountName: string, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("HEAD", fillPath(`${DOCDB}/databaseAccountNames/{accountName}`, { accountName }), {
      signal: options.signal,
    });
  }

  /** `GET /providers/Microsoft.DocumentDB/operations`. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", `${DOCDB}/operations`, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts`. */
  async listDatabaseAccounts(subscriptionId: string, options: RequestOptions = {}): Promise<ListResult<DatabaseAccount>> {
    return this.send<ListResult<DatabaseAccount>>("GET", fillPath(`${SUB}${DOCDB}/databaseAccounts`, { subscriptionId }), {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts`. */
  async listDatabaseAccountsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<DatabaseAccount>> {
    return this.send<ListResult<DatabaseAccount>>(
      "GET",
      fillPath(`${SUB}${RG}${DOCDB}/databaseAccounts`, { subscriptionId, resourceGroupName }),
      { signal: options.signal }
    );
  }

  /** `DELETE /.../databaseAccounts/{accountName}`. */
  async deleteDatabaseAccount(scope: AccountScope, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(ACCOUNT, { ...scope }), { signal: options.signal });
  }

  /** `GET /.../databaseAccounts/{accountName}`. */
  async getDatabaseAccount(scope: AccountScope, options: RequestOptions = {}): Promise<DatabaseAccount> {
    return this.send<DatabaseAccount>("GET", fillPath(ACCOUNT, { ...scope }), { signal: options.signal });
  }

  /** `PATCH /.../databaseAccounts/{accountName}`. */
  async patchDatabaseAccount(
    scope: AccountScope,
    body: DatabaseAccountPatchParameters,
    options: RequestOptions = {}
  ): Promise<DatabaseAccount> {
    return this.send<DatabaseAccount>("PATCH", fillPath(ACCOUNT, { ...scope }), { body, signal: options.signal });
  }

  /** `PUT /.../databaseAccounts/{accountName}`. */
  async createOrUpdateDatabaseAccount(
    scope: AccountScope,
    body: DatabaseAccountCreateUpdateParameters,
    options: RequestOptions = {}
  ): Promise<DatabaseAccount> {
    return this.send<DatabaseAccount>("PUT", fillPath(ACCOUNT, { ...scope }), { body, signal: options.signal });
  }

  /** `GET /.../databaseAccounts/{accountName}/metricDefinitions`. */
  async listDatabaseAccountMetricDefinitions(
    scope: AccountScope,
    options: RequestOptions = {}
  ): Promise<MetricDefinitionsListResult> {
    return this.send<MetricDefinitionsListResult>("GET", fillPath(`${ACCOUNT}/metricDefinitions`, { ...scope }), {
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/metrics`. */
  async listDatabaseAccountMetrics(
    scope: AccountScope,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<MetricListResult> {
    return this.send<MetricListResult>("GET", fillPath(`${ACCOUNT}/metrics`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/usages`. */
  async listDatabaseAccountUsages(
    scope: AccountScope,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<UsagesResult> {
    return this.send<UsagesResult>("GET", fillPath(`${ACCOUNT}/usages`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `POST /.../databaseAccounts/{accountName}/listKeys`. */
  async listKeys(scope: AccountScope, options: RequestOptions = {}): Promise<DatabaseAccountListKeysResult> {
    return this.send<DatabaseAccountListKeysResult>("POST", fillPath(`${ACCOUNT}/listKeys`, { ...scope }), {
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/readonlykeys`. */
  async getReadOnlyKeys(scope: AccountScope, options: RequestOptions = {}): Promise<DatabaseAccountListReadOnlyKeysResult> {
    return this.send<DatabaseAccountListReadOnlyKeysResult>("GET", fillPath(`${ACCOUNT}/readonlykeys`, { ...scope }), {
      signal: options.signal,
    });
  }

  /** `POST /.../databaseAccounts/{accountName}/readonlykeys`. */
  async listReadOnlyKeys(scope: AccountScope, options: RequestOptions = {}): Promise<DatabaseAccountListReadOnlyKeysResult> {
    return this.send<DatabaseAccountListReadOnlyKeysResult>("POST", fillPath(`${ACCOUNT}/readonlykeys`, { ...scope }), {
      signal: options.signal,
    });
  }

  /** `POST /.../databaseAccounts/{accountName}/listConnectionStrings`. */
  async listConnectionStrings(
    scope: AccountScope,
    options: RequestOptions = {}
  ): Promise<DatabaseAccountListConnectionStringsResult> {
    return this.send<DatabaseAccountListConnectionStringsResult>(
      "POST",
      fillPath(`${ACCOUNT}/listConnectionStrings`, { ...scope }),
      { signal: options.signal }
    );
  }

  /** `POST /.../databaseAccounts/{accountName}/regenerateKey`. */
  async regenerateKey(
    scope: AccountScope,
    body: DatabaseAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", fillPath(`${ACCOUNT}/regenerateKey`, { ...scope }), { body, signal: options.signal });
  }

  /** `POST /.../databaseAccounts/{accountName}/failoverPriorityChange`. */
  async failoverPriorityChange(
    scope: AccountScope,
    body: FailoverPolicies,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("POST", fillPath(`${ACCOUNT}/failoverPriorityChange`, { ...scope }), {
      body,
      signal: options.signal,
    });
  }

  /** `POST /.../databaseAccounts/{accountName}/offlineRegion`. */
  async offlineRegion(scope: AccountScope, body: RegionForOnlineOffline, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", fillPath(`${ACCOUNT}/offlineRegion`, { ...scope }), { body, signal: options.signal });
  }

  /** `POST /.../databaseAccounts/{accountName}/onlineRegion`. */
  async onlineRegion(scope: AccountScope, body: RegionForOnlineOffline, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", fillPath(`${ACCOUNT}/onlineRegion`, { ...scope }), { body, signal: options.signal });
  }

  /** `GET /.../databaseAccounts/{accountName}/percentile/metrics`. */
  async listPercentileMetrics(
    scope: AccountScope,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<PercentileMetricListResult> {
    return this.send<PercentileMetricListResult>("GET", fillPath(`${ACCOUNT}/percentile/metrics`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/region/{region}/metrics`. */
  async listDatabaseAccountRegionMetrics(
    scope: AccountScope,
    region: string,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<MetricListResult> {
    return this.send<MetricListResult>("GET", fillPath(`${REGION}/metrics`, { ...scope, region }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/metrics`. */
  async listCollectionRegionMetrics(
    scope: AccountScopeWith,
    region: string,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<MetricListResult> {
    const path = `${REGION}/databases/{databaseRid}/collections/{collectionRid}/metrics`;
    return this.send<MetricListResult>("GET", fillPath(path, { ...scope, region }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`. */
  async listPartitionKeyRangeIdRegionMetrics(
    scope: AccountScopeWith,
    region: string,
    partitionKeyRangeId: string,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<PartitionMetricListResult> {
    const path = `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`;
    return this.send<PartitionMetricListResult>("GET", fillPath(path, { ...scope, region, partitionKeyRangeId }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`. */
  async listCollectionPartitionRegionMetrics(
    scope: AccountScopeWith,
    region: string,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<PartitionMetricListResult> {
    const path = `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`;
    return this.send<PartitionMetricListResult>("GET", fillPath(path, { ...scope, region }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`. */
  async listPercentileSourceTargetMetrics(
    scope: AccountScope,
    sourceRegion: string,
    targetRegion: string,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<PercentileMetricListResult> {
    const path = `${ACCOUNT}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`;
    return this.send<PercentileMetricListResult>(
      "GET",
      fillPath(path, { ...scope, sourceRegion, targetRegion }),
      { query: { "$filter": params.filter }, signal: options.signal }
    );
  }

  /** `GET /.../databaseAccounts/{accountName}/targetRegion/{targetRegion}/percentile/metrics`. */
  async listPercentileTargetMetrics(
    scope: AccountScope,
    targetRegion: string,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<PercentileMetricListResult> {
    const path = `${ACCOUNT}/targetRegion/{targetRegion}/percentile/metrics`;
    return this.send<PercentileMetricListResult>("GET", fillPath(path, { ...scope, targetRegion }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/databases/{databaseRid}/metricDefinitions`. */
  async listDatabaseMetricDefinitions(
    scope: AccountScopeWith,
    options: RequestOptions = {}
  ): Promise<MetricDefinitionsListResult> {
    return this.send<MetricDefinitionsListResult>("GET", fillPath(`${DB_RID}/metricDefinitions`, { ...scope }), {
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/databases/{databaseRid}/metrics`. */
  async listDatabaseMetrics(
    scope: AccountScopeWith,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<MetricListResult> {
    return this.send<MetricListResult>("GET", fillPath(`${DB_RID}/metrics`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../databaseAccounts/{accountName}/databases/{databaseRid}/usages`. */
  async listDatabaseUsages(
    scope: AccountScopeWith,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<UsagesResult> {
    return this.send<UsagesResult>("GET", fillPath(`${DB_RID}/usages`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`. */
  async listCollectionMetricDefinitions(
    scope: AccountScopeWith,
    options: RequestOptions = {}
  ): Promise<MetricDefinitionsListResult> {
    return this.send<MetricDefinitionsListResult>("GET", fillPath(`${COLL_RID}/metricDefinitions`, { ...scope }), {
      signal: options.signal,
    });
  }

  /** `GET /.../databases/{databaseRid}/collections/{collectionRid}/metrics`. */
  async listCollectionMetrics(
    scope: AccountScopeWith,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<MetricListResult> {
    return this.send<MetricListResult>("GET", fillPath(`${COLL_RID}/metrics`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`. */
  async listPartitionKeyRangeIdMetrics(
    scope: AccountScopeWith,
    partitionKeyRangeId: string,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<PartitionMetricListResult> {
    const path = `${COLL_RID}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`;
    return this.send<PartitionMetricListResult>("GET", fillPath(path, { ...scope, partitionKeyRangeId }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../collections/{collectionRid}/partitions/metrics`. */
  async listCollectionPartitionMetrics(
    scope: AccountScopeWith,
    params: { filter: string },
    options: RequestOptions = {}
  ): Promise<PartitionMetricListResult> {
    return this.send<PartitionMetricListResult>("GET", fillPath(`${COLL_RID}/partitions/metrics`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../collections/{collectionRid}/partitions/usages`. */
  async listCollectionPartitionUsages(
    scope: AccountScopeWith,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PartitionUsagesResult> {
    return this.send<PartitionUsagesResult>("GET", fillPath(`${COLL_RID}/partitions/usages`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /.../collections/{collectionRid}/usages`. */
  async listCollectionUsages(
    scope: AccountScopeWith,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<UsagesResult> {
    return this.send<UsagesResult>("GET", fillPath(`${COLL_RID}/usages`, { ...scope }), {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** Generic list for any collection endpoint, e.g. Cassandra tables or SQL containers. */
  async list<T>(pathTemplate: string, pathParams: Readonly<Record<string, string>>, options: RequestOptions = {}): Promise<ListResult<T>> {
    return this.send<ListResult<T>>("GET", fillPath(pathTemplate, pathParams), { signal: options.signal });
  }

  /** Generic read of one resource. */
  async get<T>(pathTemplate: string, pathParams: Readonly<Record<string, string>>, options: RequestOptions = {}): Promise<T> {
    return this.send<T>("GET", fillPath(pathTemplate, pathParams), { signal: options.signal });
  }

  /** Generic create/update of one resource. */
  async put<T>(pathTemplate: string, pathParams: Readonly<Record<string, string>>, body: unknown, options: RequestOptions = {}): Promise<T> {
    return this.send<T>("PUT", fillPath(pathTemplate, pathParams), { body, signal: options.signal });
  }

  /** Generic delete of one resource. */
  async del(pathTemplate: string, pathParams: Readonly<Record<string, string>>, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(pathTemplate, pathParams), { signal: options.signal });
  }

  /** Generic throughput read for a `.../settings/throughput` path. */
  async getThroughput(pathTemplate: string, pathParams: Readonly<Record<string, string>>, options: RequestOptions = {}): Promise<Throughput> {
    return this.send<Throughput>("GET", fillPath(pathTemplate, pathParams), { signal: options.signal });
  }

  /** Generic throughput update for a `.../settings/throughput` path. */
  async updateThroughput(
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>>,
    body: ThroughputUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.send<Throughput>("PUT", fillPath(pathTemplate, pathParams), { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    return (await this.sendRaw(method, path, options)) as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<unknown> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let retryDelay: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          retryDelay = this.retryDelay(response, attempt);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted === true) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          retryDelay = this.baseDelayMs * (attempt + 1);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
        if (retryDelay !== null) {
          await sleep(retryDelay);
        }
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
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CosmosDbClient(options)`. */
export function createClient(options: ClientOptions = {}): CosmosDbClient {
  return new CosmosDbClient(options);
}
