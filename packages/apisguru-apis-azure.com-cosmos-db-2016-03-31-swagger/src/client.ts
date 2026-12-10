/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB resource provider
 * API (`apisguru-apis-azure.com-cosmos-db-2016-03-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** ARM path prefix shared by every account-scoped operation. */
const A =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "HEAD", path: "/providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}", operationId: "DatabaseAccounts_CheckNameExists" },
  { method: "GET", path: "/providers/Microsoft.DocumentDB/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts", operationId: "DatabaseAccounts_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts", operationId: "DatabaseAccounts_ListByResourceGroup" },
  { method: "DELETE", path: A, operationId: "DatabaseAccounts_Delete" },
  { method: "GET", path: A, operationId: "DatabaseAccounts_Get" },
  { method: "PATCH", path: A, operationId: "DatabaseAccounts_Patch" },
  { method: "PUT", path: A, operationId: "DatabaseAccounts_CreateOrUpdate" },
  { method: "GET", path: `${A}/apis/cassandra/keyspaces`, operationId: "DatabaseAccounts_ListCassandraKeyspaces" },
  { method: "DELETE", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}`, operationId: "DatabaseAccounts_DeleteCassandraKeyspace" },
  { method: "GET", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}`, operationId: "DatabaseAccounts_GetCassandraKeyspace" },
  { method: "PUT", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}`, operationId: "DatabaseAccounts_CreateUpdateCassandraKeyspace" },
  { method: "GET", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`, operationId: "DatabaseAccounts_GetCassandraKeyspaceThroughput" },
  { method: "PUT", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateCassandraKeyspaceThroughput" },
  { method: "GET", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables`, operationId: "DatabaseAccounts_ListCassandraTables" },
  { method: "DELETE", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, operationId: "DatabaseAccounts_DeleteCassandraTable" },
  { method: "GET", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, operationId: "DatabaseAccounts_GetCassandraTable" },
  { method: "PUT", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, operationId: "DatabaseAccounts_CreateUpdateCassandraTable" },
  { method: "GET", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`, operationId: "DatabaseAccounts_GetCassandraTableThroughput" },
  { method: "PUT", path: `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateCassandraTableThroughput" },
  { method: "GET", path: `${A}/apis/gremlin/databases`, operationId: "DatabaseAccounts_ListGremlinDatabases" },
  { method: "DELETE", path: `${A}/apis/gremlin/databases/{databaseName}`, operationId: "DatabaseAccounts_DeleteGremlinDatabase" },
  { method: "GET", path: `${A}/apis/gremlin/databases/{databaseName}`, operationId: "DatabaseAccounts_GetGremlinDatabase" },
  { method: "PUT", path: `${A}/apis/gremlin/databases/{databaseName}`, operationId: "DatabaseAccounts_CreateUpdateGremlinDatabase" },
  { method: "GET", path: `${A}/apis/gremlin/databases/{databaseName}/graphs`, operationId: "DatabaseAccounts_ListGremlinGraphs" },
  { method: "DELETE", path: `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, operationId: "DatabaseAccounts_DeleteGremlinGraph" },
  { method: "GET", path: `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, operationId: "DatabaseAccounts_GetGremlinGraph" },
  { method: "PUT", path: `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, operationId: "DatabaseAccounts_CreateUpdateGremlinGraph" },
  { method: "GET", path: `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`, operationId: "DatabaseAccounts_GetGremlinGraphThroughput" },
  { method: "PUT", path: `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateGremlinGraphThroughput" },
  { method: "GET", path: `${A}/apis/gremlin/databases/{databaseName}/settings/throughput`, operationId: "DatabaseAccounts_GetGremlinDatabaseThroughput" },
  { method: "PUT", path: `${A}/apis/gremlin/databases/{databaseName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateGremlinDatabaseThroughput" },
  { method: "GET", path: `${A}/apis/mongodb/databases`, operationId: "DatabaseAccounts_ListMongoDBDatabases" },
  { method: "DELETE", path: `${A}/apis/mongodb/databases/{databaseName}`, operationId: "DatabaseAccounts_DeleteMongoDBDatabase" },
  { method: "GET", path: `${A}/apis/mongodb/databases/{databaseName}`, operationId: "DatabaseAccounts_GetMongoDBDatabase" },
  { method: "PUT", path: `${A}/apis/mongodb/databases/{databaseName}`, operationId: "DatabaseAccounts_CreateUpdateMongoDBDatabase" },
  { method: "GET", path: `${A}/apis/mongodb/databases/{databaseName}/collections`, operationId: "DatabaseAccounts_ListMongoDBCollections" },
  { method: "DELETE", path: `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`, operationId: "DatabaseAccounts_DeleteMongoDBCollection" },
  { method: "GET", path: `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`, operationId: "DatabaseAccounts_GetMongoDBCollection" },
  { method: "PUT", path: `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`, operationId: "DatabaseAccounts_CreateUpdateMongoDBCollection" },
  { method: "GET", path: `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`, operationId: "DatabaseAccounts_GetMongoDBCollectionThroughput" },
  { method: "PUT", path: `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateMongoDBCollectionThroughput" },
  { method: "GET", path: `${A}/apis/mongodb/databases/{databaseName}/settings/throughput`, operationId: "DatabaseAccounts_GetMongoDBDatabaseThroughput" },
  { method: "PUT", path: `${A}/apis/mongodb/databases/{databaseName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateMongoDBDatabaseThroughput" },
  { method: "GET", path: `${A}/apis/sql/databases`, operationId: "DatabaseAccounts_ListSqlDatabases" },
  { method: "DELETE", path: `${A}/apis/sql/databases/{databaseName}`, operationId: "DatabaseAccounts_DeleteSqlDatabase" },
  { method: "GET", path: `${A}/apis/sql/databases/{databaseName}`, operationId: "DatabaseAccounts_GetSqlDatabase" },
  { method: "PUT", path: `${A}/apis/sql/databases/{databaseName}`, operationId: "DatabaseAccounts_CreateUpdateSqlDatabase" },
  { method: "GET", path: `${A}/apis/sql/databases/{databaseName}/containers`, operationId: "DatabaseAccounts_ListSqlContainers" },
  { method: "DELETE", path: `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`, operationId: "DatabaseAccounts_DeleteSqlContainer" },
  { method: "GET", path: `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`, operationId: "DatabaseAccounts_GetSqlContainer" },
  { method: "PUT", path: `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`, operationId: "DatabaseAccounts_CreateUpdateSqlContainer" },
  { method: "GET", path: `${A}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`, operationId: "DatabaseAccounts_GetSqlContainerThroughput" },
  { method: "PUT", path: `${A}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateSqlContainerThroughput" },
  { method: "GET", path: `${A}/apis/sql/databases/{databaseName}/settings/throughput`, operationId: "DatabaseAccounts_GetSqlDatabaseThroughput" },
  { method: "PUT", path: `${A}/apis/sql/databases/{databaseName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateSqlDatabaseThroughput" },
  { method: "GET", path: `${A}/apis/table/tables`, operationId: "DatabaseAccounts_ListTables" },
  { method: "DELETE", path: `${A}/apis/table/tables/{tableName}`, operationId: "DatabaseAccounts_DeleteTable" },
  { method: "GET", path: `${A}/apis/table/tables/{tableName}`, operationId: "DatabaseAccounts_GetTable" },
  { method: "PUT", path: `${A}/apis/table/tables/{tableName}`, operationId: "DatabaseAccounts_CreateUpdateTable" },
  { method: "GET", path: `${A}/apis/table/tables/{tableName}/settings/throughput`, operationId: "DatabaseAccounts_GetTableThroughput" },
  { method: "PUT", path: `${A}/apis/table/tables/{tableName}/settings/throughput`, operationId: "DatabaseAccounts_UpdateTableThroughput" },
  { method: "GET", path: `${A}/databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`, operationId: "Collection_ListMetricDefinitions" },
  { method: "GET", path: `${A}/databases/{databaseRid}/collections/{collectionRid}/metrics`, operationId: "Collection_ListMetrics" },
  { method: "GET", path: `${A}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, operationId: "PartitionKeyRangeId_ListMetrics" },
  { method: "GET", path: `${A}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`, operationId: "CollectionPartition_ListMetrics" },
  { method: "GET", path: `${A}/databases/{databaseRid}/collections/{collectionRid}/partitions/usages`, operationId: "CollectionPartition_ListUsages" },
  { method: "GET", path: `${A}/databases/{databaseRid}/collections/{collectionRid}/usages`, operationId: "Collection_ListUsages" },
  { method: "GET", path: `${A}/databases/{databaseRid}/metricDefinitions`, operationId: "Database_ListMetricDefinitions" },
  { method: "GET", path: `${A}/databases/{databaseRid}/metrics`, operationId: "Database_ListMetrics" },
  { method: "GET", path: `${A}/databases/{databaseRid}/usages`, operationId: "Database_ListUsages" },
  { method: "POST", path: `${A}/failoverPriorityChange`, operationId: "DatabaseAccounts_FailoverPriorityChange" },
  { method: "POST", path: `${A}/listConnectionStrings`, operationId: "DatabaseAccounts_ListConnectionStrings" },
  { method: "POST", path: `${A}/listKeys`, operationId: "DatabaseAccounts_ListKeys" },
  { method: "GET", path: `${A}/metricDefinitions`, operationId: "DatabaseAccounts_ListMetricDefinitions" },
  { method: "GET", path: `${A}/metrics`, operationId: "DatabaseAccounts_ListMetrics" },
  { method: "POST", path: `${A}/offlineRegion`, operationId: "DatabaseAccounts_OfflineRegion" },
  { method: "POST", path: `${A}/onlineRegion`, operationId: "DatabaseAccounts_OnlineRegion" },
  { method: "GET", path: `${A}/percentile/metrics`, operationId: "Percentile_ListMetrics" },
  { method: "GET", path: `${A}/readonlykeys`, operationId: "DatabaseAccounts_GetReadOnlyKeys" },
  { method: "POST", path: `${A}/readonlykeys`, operationId: "DatabaseAccounts_ListReadOnlyKeys" },
  { method: "POST", path: `${A}/regenerateKey`, operationId: "DatabaseAccounts_RegenerateKey" },
  { method: "GET", path: `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/metrics`, operationId: "CollectionRegion_ListMetrics" },
  { method: "GET", path: `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, operationId: "PartitionKeyRangeIdRegion_ListMetrics" },
  { method: "GET", path: `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`, operationId: "CollectionPartitionRegion_ListMetrics" },
  { method: "GET", path: `${A}/region/{region}/metrics`, operationId: "DatabaseAccountRegion_ListMetrics" },
  { method: "GET", path: `${A}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`, operationId: "PercentileSourceTarget_ListMetrics" },
  { method: "GET", path: `${A}/targetRegion/{targetRegion}/percentile/metrics`, operationId: "PercentileTarget_ListMetrics" },
  { method: "GET", path: `${A}/usages`, operationId: "DatabaseAccounts_ListUsages" },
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
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_TOKEN = /\{([^}]+)\}/g;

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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Cosmos DB resource provider API.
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
    this.accessToken = options.accessToken;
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
    const path = template.replace(PATH_TOKEN, (_token: string, name: string) => {
      const value = entries.get(name);
      entries.delete(name);
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (filter !== undefined && filter !== "") {
      url.searchParams.set("$filter", filter);
    }
    for (const [key, value] of entries) {
      if (value === undefined || value === null || value === "") continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        url.searchParams.set(key, String(value));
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
        if (error instanceof ApiError || options.signal?.aborted) {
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
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `HEAD /providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}`. */
  async checkNameExists(accountName: string, options: RequestOptions = {}): Promise<boolean> {
    try {
      await this.request<void>(
        "HEAD",
        "/providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}",
        { accountName },
        options
      );
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  /** `GET /providers/Microsoft.DocumentDB/operations`. */
  listOperations(options: RequestOptions = {}): Promise<OperationsResult> {
    return this.request<OperationsResult>("GET", "/providers/Microsoft.DocumentDB/operations", {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts`. */
  listDatabaseAccounts(
    scope: { subscriptionId: string },
    options: RequestOptions = {}
  ): Promise<ListResult<DatabaseAccount>> {
    return this.request<ListResult<DatabaseAccount>>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts",
      scope,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts`. */
  listDatabaseAccountsByResourceGroup(
    scope: { subscriptionId: string; resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<DatabaseAccount>> {
    return this.request<ListResult<DatabaseAccount>>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts",
      scope,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`. */
  deleteDatabaseAccount(scope: AccountScope, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", A, scope, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`. */
  getDatabaseAccount(scope: AccountScope, options: RequestOptions = {}): Promise<DatabaseAccount> {
    return this.request<DatabaseAccount>("GET", A, scope, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`. */
  patchDatabaseAccount(scope: AccountScope, body: Json, options: RequestOptions = {}): Promise<DatabaseAccount> {
    return this.request<DatabaseAccount>("PATCH", A, scope, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}`. */
  createOrUpdateDatabaseAccount(scope: AccountScope, body: Json, options: RequestOptions = {}): Promise<DatabaseAccount> {
    return this.request<DatabaseAccount>("PUT", A, scope, options, body);
  }

  /** `GET .../apis/cassandra/keyspaces`. */
  listCassandraKeyspaces(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/cassandra/keyspaces`, scope, options);
  }

  /** `DELETE .../apis/cassandra/keyspaces/{keyspaceName}`. */
  deleteCassandraKeyspace(
    scope: AccountScope & { keyspaceName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${A}/apis/cassandra/keyspaces/{keyspaceName}`, scope, options);
  }

  /** `GET .../apis/cassandra/keyspaces/{keyspaceName}`. */
  getCassandraKeyspace(scope: AccountScope & { keyspaceName: string }, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}`, scope, options);
  }

  /** `PUT .../apis/cassandra/keyspaces/{keyspaceName}`. */
  createUpdateCassandraKeyspace(
    scope: AccountScope & { keyspaceName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("PUT", `${A}/apis/cassandra/keyspaces/{keyspaceName}`, scope, options, body);
  }

  /** `GET .../apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`. */
  getCassandraKeyspaceThroughput(
    scope: AccountScope & { keyspaceName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`, scope, options);
  }

  /** `PUT .../apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`. */
  updateCassandraKeyspaceThroughput(
    scope: AccountScope & { keyspaceName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/cassandra/keyspaces/{keyspaceName}/tables`. */
  listCassandraTables(scope: AccountScope & { keyspaceName: string }, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables`, scope, options);
  }

  /** `DELETE .../apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`. */
  deleteCassandraTable(
    scope: AccountScope & { keyspaceName: string; tableName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, scope, options);
  }

  /** `GET .../apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`. */
  getCassandraTable(
    scope: AccountScope & { keyspaceName: string; tableName: string },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, scope, options);
  }

  /** `PUT .../apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`. */
  createUpdateCassandraTable(
    scope: AccountScope & { keyspaceName: string; tableName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>(
      "PUT",
      `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`. */
  getCassandraTableThroughput(
    scope: AccountScope & { keyspaceName: string; tableName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "GET",
      `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`,
      scope,
      options
    );
  }

  /** `PUT .../apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`. */
  updateCassandraTableThroughput(
    scope: AccountScope & { keyspaceName: string; tableName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/gremlin/databases`. */
  listGremlinDatabases(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/gremlin/databases`, scope, options);
  }

  /** `DELETE .../apis/gremlin/databases/{databaseName}`. */
  deleteGremlinDatabase(
    scope: AccountScope & { databaseName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${A}/apis/gremlin/databases/{databaseName}`, scope, options);
  }

  /** `GET .../apis/gremlin/databases/{databaseName}`. */
  getGremlinDatabase(scope: AccountScope & { databaseName: string }, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", `${A}/apis/gremlin/databases/{databaseName}`, scope, options);
  }

  /** `PUT .../apis/gremlin/databases/{databaseName}`. */
  createUpdateGremlinDatabase(
    scope: AccountScope & { databaseName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("PUT", `${A}/apis/gremlin/databases/{databaseName}`, scope, options, body);
  }

  /** `GET .../apis/gremlin/databases/{databaseName}/graphs`. */
  listGremlinGraphs(scope: AccountScope & { databaseName: string }, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/gremlin/databases/{databaseName}/graphs`, scope, options);
  }

  /** `DELETE .../apis/gremlin/databases/{databaseName}/graphs/{graphName}`. */
  deleteGremlinGraph(
    scope: AccountScope & { databaseName: string; graphName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, scope, options);
  }

  /** `GET .../apis/gremlin/databases/{databaseName}/graphs/{graphName}`. */
  getGremlinGraph(
    scope: AccountScope & { databaseName: string; graphName: string },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("GET", `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, scope, options);
  }

  /** `PUT .../apis/gremlin/databases/{databaseName}/graphs/{graphName}`. */
  createUpdateGremlinGraph(
    scope: AccountScope & { databaseName: string; graphName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>(
      "PUT",
      `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`. */
  getGremlinGraphThroughput(
    scope: AccountScope & { databaseName: string; graphName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "GET",
      `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`,
      scope,
      options
    );
  }

  /** `PUT .../apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`. */
  updateGremlinGraphThroughput(
    scope: AccountScope & { databaseName: string; graphName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/gremlin/databases/{databaseName}/settings/throughput`. */
  getGremlinDatabaseThroughput(
    scope: AccountScope & { databaseName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>("GET", `${A}/apis/gremlin/databases/{databaseName}/settings/throughput`, scope, options);
  }

  /** `PUT .../apis/gremlin/databases/{databaseName}/settings/throughput`. */
  updateGremlinDatabaseThroughput(
    scope: AccountScope & { databaseName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/gremlin/databases/{databaseName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/mongodb/databases`. */
  listMongoDBDatabases(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/mongodb/databases`, scope, options);
  }

  /** `DELETE .../apis/mongodb/databases/{databaseName}`. */
  deleteMongoDBDatabase(
    scope: AccountScope & { databaseName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${A}/apis/mongodb/databases/{databaseName}`, scope, options);
  }

  /** `GET .../apis/mongodb/databases/{databaseName}`. */
  getMongoDBDatabase(scope: AccountScope & { databaseName: string }, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", `${A}/apis/mongodb/databases/{databaseName}`, scope, options);
  }

  /** `PUT .../apis/mongodb/databases/{databaseName}`. */
  createUpdateMongoDBDatabase(
    scope: AccountScope & { databaseName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("PUT", `${A}/apis/mongodb/databases/{databaseName}`, scope, options, body);
  }

  /** `GET .../apis/mongodb/databases/{databaseName}/collections`. */
  listMongoDBCollections(
    scope: AccountScope & { databaseName: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/mongodb/databases/{databaseName}/collections`, scope, options);
  }

  /** `DELETE .../apis/mongodb/databases/{databaseName}/collections/{collectionName}`. */
  deleteMongoDBCollection(
    scope: AccountScope & { databaseName: string; collectionName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`,
      scope,
      options
    );
  }

  /** `GET .../apis/mongodb/databases/{databaseName}/collections/{collectionName}`. */
  getMongoDBCollection(
    scope: AccountScope & { databaseName: string; collectionName: string },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>(
      "GET",
      `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`,
      scope,
      options
    );
  }

  /** `PUT .../apis/mongodb/databases/{databaseName}/collections/{collectionName}`. */
  createUpdateMongoDBCollection(
    scope: AccountScope & { databaseName: string; collectionName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>(
      "PUT",
      `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`. */
  getMongoDBCollectionThroughput(
    scope: AccountScope & { databaseName: string; collectionName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "GET",
      `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`,
      scope,
      options
    );
  }

  /** `PUT .../apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`. */
  updateMongoDBCollectionThroughput(
    scope: AccountScope & { databaseName: string; collectionName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/mongodb/databases/{databaseName}/settings/throughput`. */
  getMongoDBDatabaseThroughput(
    scope: AccountScope & { databaseName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>("GET", `${A}/apis/mongodb/databases/{databaseName}/settings/throughput`, scope, options);
  }

  /** `PUT .../apis/mongodb/databases/{databaseName}/settings/throughput`. */
  updateMongoDBDatabaseThroughput(
    scope: AccountScope & { databaseName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/mongodb/databases/{databaseName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/sql/databases`. */
  listSqlDatabases(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/sql/databases`, scope, options);
  }

  /** `DELETE .../apis/sql/databases/{databaseName}`. */
  deleteSqlDatabase(scope: AccountScope & { databaseName: string }, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `${A}/apis/sql/databases/{databaseName}`, scope, options);
  }

  /** `GET .../apis/sql/databases/{databaseName}`. */
  getSqlDatabase(scope: AccountScope & { databaseName: string }, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", `${A}/apis/sql/databases/{databaseName}`, scope, options);
  }

  /** `PUT .../apis/sql/databases/{databaseName}`. */
  createUpdateSqlDatabase(
    scope: AccountScope & { databaseName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("PUT", `${A}/apis/sql/databases/{databaseName}`, scope, options, body);
  }

  /** `GET .../apis/sql/databases/{databaseName}/containers`. */
  listSqlContainers(scope: AccountScope & { databaseName: string }, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/sql/databases/{databaseName}/containers`, scope, options);
  }

  /** `DELETE .../apis/sql/databases/{databaseName}/containers/{containerName}`. */
  deleteSqlContainer(
    scope: AccountScope & { databaseName: string; containerName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`,
      scope,
      options
    );
  }

  /** `GET .../apis/sql/databases/{databaseName}/containers/{containerName}`. */
  getSqlContainer(
    scope: AccountScope & { databaseName: string; containerName: string },
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>(
      "GET",
      `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`,
      scope,
      options
    );
  }

  /** `PUT .../apis/sql/databases/{databaseName}/containers/{containerName}`. */
  createUpdateSqlContainer(
    scope: AccountScope & { databaseName: string; containerName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>(
      "PUT",
      `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`. */
  getSqlContainerThroughput(
    scope: AccountScope & { databaseName: string; containerName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "GET",
      `${A}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`,
      scope,
      options
    );
  }

  /** `PUT .../apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`. */
  updateSqlContainerThroughput(
    scope: AccountScope & { databaseName: string; containerName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/sql/databases/{databaseName}/settings/throughput`. */
  getSqlDatabaseThroughput(
    scope: AccountScope & { databaseName: string },
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>("GET", `${A}/apis/sql/databases/{databaseName}/settings/throughput`, scope, options);
  }

  /** `PUT .../apis/sql/databases/{databaseName}/settings/throughput`. */
  updateSqlDatabaseThroughput(
    scope: AccountScope & { databaseName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/sql/databases/{databaseName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../apis/table/tables`. */
  listTables(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/apis/table/tables`, scope, options);
  }

  /** `DELETE .../apis/table/tables/{tableName}`. */
  deleteTable(scope: AccountScope & { tableName: string }, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `${A}/apis/table/tables/{tableName}`, scope, options);
  }

  /** `GET .../apis/table/tables/{tableName}`. */
  getTable(scope: AccountScope & { tableName: string }, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", `${A}/apis/table/tables/{tableName}`, scope, options);
  }

  /** `PUT .../apis/table/tables/{tableName}`. */
  createUpdateTable(
    scope: AccountScope & { tableName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.request<Resource>("PUT", `${A}/apis/table/tables/{tableName}`, scope, options, body);
  }

  /** `GET .../apis/table/tables/{tableName}/settings/throughput`. */
  getTableThroughput(scope: AccountScope & { tableName: string }, options: RequestOptions = {}): Promise<Throughput> {
    return this.request<Throughput>("GET", `${A}/apis/table/tables/{tableName}/settings/throughput`, scope, options);
  }

  /** `PUT .../apis/table/tables/{tableName}/settings/throughput`. */
  updateTableThroughput(
    scope: AccountScope & { tableName: string },
    body: Json,
    options: RequestOptions = {}
  ): Promise<Throughput> {
    return this.request<Throughput>(
      "PUT",
      `${A}/apis/table/tables/{tableName}/settings/throughput`,
      scope,
      options,
      body
    );
  }

  /** `GET .../databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`. */
  listCollectionMetricDefinitions(
    scope: AccountScope & { databaseRid: string; collectionRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`,
      scope,
      options
    );
  }

  /** `GET .../databases/{databaseRid}/collections/{collectionRid}/metrics`. */
  listCollectionMetrics(
    scope: AccountScope & { databaseRid: string; collectionRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/databases/{databaseRid}/collections/{collectionRid}/metrics`,
      scope,
      options
    );
  }

  /** `GET .../databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`. */
  listPartitionKeyRangeIdMetrics(
    scope: AccountScope & { databaseRid: string; collectionRid: string; partitionKeyRangeId: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`,
      scope,
      options
    );
  }

  /** `GET .../databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`. */
  listCollectionPartitionMetrics(
    scope: AccountScope & { databaseRid: string; collectionRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`,
      scope,
      options
    );
  }

  /** `GET .../databases/{databaseRid}/collections/{collectionRid}/partitions/usages`. */
  listCollectionPartitionUsages(
    scope: AccountScope & { databaseRid: string; collectionRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/databases/{databaseRid}/collections/{collectionRid}/partitions/usages`,
      scope,
      options
    );
  }

  /** `GET .../databases/{databaseRid}/collections/{collectionRid}/usages`. */
  listCollectionUsages(
    scope: AccountScope & { databaseRid: string; collectionRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/databases/{databaseRid}/collections/{collectionRid}/usages`,
      scope,
      options
    );
  }

  /** `GET .../databases/{databaseRid}/metricDefinitions`. */
  listDatabaseMetricDefinitions(
    scope: AccountScope & { databaseRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/databases/{databaseRid}/metricDefinitions`, scope, options);
  }

  /** `GET .../databases/{databaseRid}/metrics`. */
  listDatabaseMetrics(
    scope: AccountScope & { databaseRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/databases/{databaseRid}/metrics`, scope, options);
  }

  /** `GET .../databases/{databaseRid}/usages`. */
  listDatabaseUsages(scope: AccountScope & { databaseRid: string }, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/databases/{databaseRid}/usages`, scope, options);
  }

  /** `POST .../failoverPriorityChange`. */
  failoverPriorityChange(scope: AccountScope, body: Json, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${A}/failoverPriorityChange`, scope, options, body);
  }

  /** `POST .../listConnectionStrings`. */
  listConnectionStrings(scope: AccountScope, options: RequestOptions = {}): Promise<ConnectionStrings> {
    return this.request<ConnectionStrings>("POST", `${A}/listConnectionStrings`, scope, options);
  }

  /** `POST .../listKeys`. */
  listKeys(scope: AccountScope, options: RequestOptions = {}): Promise<KeysResult> {
    return this.request<KeysResult>("POST", `${A}/listKeys`, scope, options);
  }

  /** `GET .../metricDefinitions`. */
  listAccountMetricDefinitions(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/metricDefinitions`, scope, options);
  }

  /** `GET .../metrics`. */
  listAccountMetrics(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/metrics`, scope, options);
  }

  /** `POST .../offlineRegion`. */
  offlineRegion(scope: AccountScope, body: Json, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${A}/offlineRegion`, scope, options, body);
  }

  /** `POST .../onlineRegion`. */
  onlineRegion(scope: AccountScope, body: Json, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${A}/onlineRegion`, scope, options, body);
  }

  /** `GET .../percentile/metrics`. */
  listPercentileMetrics(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/percentile/metrics`, scope, options);
  }

  /** `GET .../readonlykeys`. */
  getReadOnlyKeys(scope: AccountScope, options: RequestOptions = {}): Promise<KeysResult> {
    return this.request<KeysResult>("GET", `${A}/readonlykeys`, scope, options);
  }

  /** `POST .../readonlykeys`. */
  listReadOnlyKeys(scope: AccountScope, options: RequestOptions = {}): Promise<KeysResult> {
    return this.request<KeysResult>("POST", `${A}/readonlykeys`, scope, options);
  }

  /** `POST .../regenerateKey`. */
  regenerateKey(scope: AccountScope, body: Json, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${A}/regenerateKey`, scope, options, body);
  }

  /** `GET .../region/{region}/databases/{databaseRid}/collections/{collectionRid}/metrics`. */
  listCollectionRegionMetrics(
    scope: AccountScope & { region: string; databaseRid: string; collectionRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/metrics`,
      scope,
      options
    );
  }

  /** `GET .../region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`. */
  listPartitionKeyRangeIdRegionMetrics(
    scope: AccountScope & {
      region: string;
      databaseRid: string;
      collectionRid: string;
      partitionKeyRangeId: string;
    },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`,
      scope,
      options
    );
  }

  /** `GET .../region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`. */
  listCollectionPartitionRegionMetrics(
    scope: AccountScope & { region: string; databaseRid: string; collectionRid: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`,
      scope,
      options
    );
  }

  /** `GET .../region/{region}/metrics`. */
  listRegionMetrics(scope: AccountScope & { region: string }, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/region/{region}/metrics`, scope, options);
  }

  /** `GET .../sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`. */
  listPercentileSourceTargetMetrics(
    scope: AccountScope & { sourceRegion: string; targetRegion: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>(
      "GET",
      `${A}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`,
      scope,
      options
    );
  }

  /** `GET .../targetRegion/{targetRegion}/percentile/metrics`. */
  listPercentileTargetMetrics(
    scope: AccountScope & { targetRegion: string },
    options: RequestOptions = {}
  ): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/targetRegion/{targetRegion}/percentile/metrics`, scope, options);
  }

  /** `GET .../usages`. */
  listAccountUsages(scope: AccountScope, options: RequestOptions = {}): Promise<ListResult> {
    return this.request<ListResult>("GET", `${A}/usages`, scope, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
