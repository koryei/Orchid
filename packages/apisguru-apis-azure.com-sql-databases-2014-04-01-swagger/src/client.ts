/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database management API
 * (Microsoft.Sql/servers/databases, api-version 2014-04-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type CreateMode =
  | "Copy"
  | "Default"
  | "NonReadableSecondary"
  | "OnlineSecondary"
  | "PointInTimeRestore"
  | "Recovery"
  | "Restore"
  | "RestoreLongTermRetentionBackup";

export type DatabaseEdition =
  | "Web"
  | "Business"
  | "Basic"
  | "Standard"
  | "Premium"
  | "PremiumRS"
  | "Free"
  | "Stretch"
  | "DataWarehouse"
  | "System"
  | "System2"
  | "GeneralPurpose"
  | "BusinessCritical"
  | "Hyperscale";

export type ReadScale = "Enabled" | "Disabled";

export type SampleName = "AdventureWorksLT";

export interface TransparentDataEncryptionProperties {
  status?: "Enabled" | "Disabled";
}

export interface TransparentDataEncryption {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  properties?: TransparentDataEncryptionProperties;
}

export interface ImpactDimension {
  changeValueAbsolute?: number;
  changeValueRelative?: number;
  name?: string;
  unit?: string;
}

export interface RecommendedIndexProperties {
  action?: "Create" | "Drop" | "Rebuild";
  columns?: string[];
  created?: string;
  estimatedImpact?: ImpactDimension[];
  includedColumns?: string[];
  indexScript?: string;
  indexType?: "CLUSTERED" | "NONCLUSTERED" | "COLUMNSTORE" | "CLUSTERED COLUMNSTORE";
  lastModified?: string;
  reportedImpact?: ImpactDimension[];
  schema?: string;
  state?:
    | "Active"
    | "Pending"
    | "Executing"
    | "Verifying"
    | "Pending Revert"
    | "Reverting"
    | "Reverted"
    | "Ignored"
    | "Expired"
    | "Blocked"
    | "Success";
  table?: string;
}

export interface RecommendedIndex {
  id?: string;
  name?: string;
  type?: string;
  properties?: RecommendedIndexProperties;
}

export interface SloUsageMetric {
  inRangeTimeRatio?: number;
  serviceLevelObjective?: string;
  serviceLevelObjectiveId?: string;
}

export interface ServiceTierAdvisorProperties {
  activeTimeRatio?: number;
  avgDtu?: number;
  confidence?: number;
  currentServiceLevelObjective?: string;
  currentServiceLevelObjectiveId?: string;
  databaseSizeBasedRecommendationServiceLevelObjective?: string;
  databaseSizeBasedRecommendationServiceLevelObjectiveId?: string;
  disasterPlanBasedRecommendationServiceLevelObjective?: string;
  disasterPlanBasedRecommendationServiceLevelObjectiveId?: string;
  maxDtu?: number;
  maxSizeInGB?: number;
  minDtu?: number;
  observationPeriodEnd?: string;
  observationPeriodStart?: string;
  overallRecommendationServiceLevelObjective?: string;
  overallRecommendationServiceLevelObjectiveId?: string;
  serviceLevelObjectiveUsageMetrics?: SloUsageMetric[];
  usageBasedRecommendationServiceLevelObjective?: string;
  usageBasedRecommendationServiceLevelObjectiveId?: string;
}

export interface ServiceTierAdvisor {
  id?: string;
  name?: string;
  type?: string;
  properties?: ServiceTierAdvisorProperties;
}

export interface DatabaseProperties {
  collation?: string;
  containmentState?: number;
  createMode?: CreateMode;
  creationDate?: string;
  currentServiceObjectiveId?: string;
  databaseId?: string;
  defaultSecondaryLocation?: string;
  earliestRestoreDate?: string;
  edition?: DatabaseEdition;
  elasticPoolName?: string;
  failoverGroupId?: string;
  maxSizeBytes?: string;
  readScale?: ReadScale;
  recommendedIndex?: RecommendedIndex[];
  recoveryServicesRecoveryPointResourceId?: string;
  requestedServiceObjectiveId?: string;
  requestedServiceObjectiveName?: string;
  restorePointInTime?: string;
  sampleName?: SampleName;
  serviceLevelObjective?: string;
  serviceTierAdvisors?: ServiceTierAdvisor[];
  sourceDatabaseDeletionDate?: string;
  sourceDatabaseId?: string;
  status?: string;
  transparentDataEncryption?: TransparentDataEncryption[];
  zoneRedundant?: boolean;
}

export interface Database {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  kind?: string;
  properties?: DatabaseProperties;
}

export interface DatabaseUpdate {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  properties?: DatabaseProperties;
}

export interface DatabaseListResult {
  value: Database[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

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

const SERVER_DATABASES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases";
const DATABASE_PATH = `${SERVER_DATABASES_PATH}/{databaseName}`;
const ELASTIC_POOL_DATABASES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/databases";
const RECOMMENDED_ELASTIC_POOL_DATABASES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools/{recommendedElasticPoolName}/databases";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: SERVER_DATABASES_PATH, operationId: "Databases_ListByServer" },
  { method: "DELETE", path: DATABASE_PATH, operationId: "Databases_Delete" },
  { method: "GET", path: DATABASE_PATH, operationId: "Databases_Get" },
  { method: "PATCH", path: DATABASE_PATH, operationId: "Databases_Update" },
  { method: "PUT", path: DATABASE_PATH, operationId: "Databases_CreateOrUpdate" },
  { method: "POST", path: `${DATABASE_PATH}/pause`, operationId: "Databases_Pause" },
  { method: "POST", path: `${DATABASE_PATH}/resume`, operationId: "Databases_Resume" },
  { method: "GET", path: ELASTIC_POOL_DATABASES_PATH, operationId: "Databases_ListByElasticPool" },
  {
    method: "GET",
    path: `${ELASTIC_POOL_DATABASES_PATH}/{databaseName}`,
    operationId: "Databases_GetByElasticPool",
  },
  {
    method: "GET",
    path: RECOMMENDED_ELASTIC_POOL_DATABASES_PATH,
    operationId: "Databases_ListByRecommendedElasticPool",
  },
  {
    method: "GET",
    path: `${RECOMMENDED_ELASTIC_POOL_DATABASES_PATH}/{databaseName}`,
    operationId: "Databases_GetByRecommendedElasticPool",
  },
];

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2014-04-01";

export interface ServerScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  apiVersion?: string;
}

export interface ListDatabasesByServerParams extends ServerScopeParams {
  filter?: string;
  expand?: string;
}

export interface DatabaseParams extends ServerScopeParams {
  databaseName: string;
}

export interface GetDatabaseParams extends DatabaseParams {
  expand?: string;
}

export interface CreateOrUpdateDatabaseParams extends DatabaseParams {
  body: Database;
}

export interface UpdateDatabaseParams extends DatabaseParams {
  body: DatabaseUpdate;
}

export interface ElasticPoolDatabaseParams extends ServerScopeParams {
  elasticPoolName: string;
}

export interface ElasticPoolDatabaseByNameParams extends ElasticPoolDatabaseParams {
  databaseName: string;
}

export interface RecommendedElasticPoolDatabaseParams extends ServerScopeParams {
  recommendedElasticPoolName: string;
}

export interface RecommendedElasticPoolDatabaseByNameParams extends RecommendedElasticPoolDatabaseParams {
  databaseName: string;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SqlDatabasesClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.signal = options.signal;
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>,
    body?: unknown,
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = buildUrl(this.baseUrl, path, {
      ...query,
      "api-version": query["api-version"] ?? this.apiVersion,
    });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      this.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        this.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private scope(params: ServerScopeParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
    };
  }

  /** Lists databases in a server (GET .../servers/{serverName}/databases). */
  listByServer(params: ListDatabasesByServerParams): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>("GET", SERVER_DATABASES_PATH, this.scope(params), {
      $filter: params.filter,
      $expand: params.expand,
      "api-version": params.apiVersion,
    });
  }

  /** Deletes a database (DELETE .../databases/{databaseName}). */
  deleteDatabase(params: DatabaseParams): Promise<void> {
    return this.request<void>(
      "DELETE",
      DATABASE_PATH,
      { ...this.scope(params), databaseName: params.databaseName },
      { "api-version": params.apiVersion },
    );
  }

  /** Gets a database (GET .../databases/{databaseName}). */
  getDatabase(params: GetDatabaseParams): Promise<Database> {
    return this.request<Database>(
      "GET",
      DATABASE_PATH,
      { ...this.scope(params), databaseName: params.databaseName },
      { $expand: params.expand, "api-version": params.apiVersion },
    );
  }

  /** Updates an existing database (PATCH .../databases/{databaseName}). */
  updateDatabase(params: UpdateDatabaseParams): Promise<Database> {
    return this.request<Database>(
      "PATCH",
      DATABASE_PATH,
      { ...this.scope(params), databaseName: params.databaseName },
      { "api-version": params.apiVersion },
      params.body,
    );
  }

  /** Creates a new database or updates an existing database (PUT .../databases/{databaseName}). */
  createOrUpdateDatabase(params: CreateOrUpdateDatabaseParams): Promise<Database> {
    return this.request<Database>(
      "PUT",
      DATABASE_PATH,
      { ...this.scope(params), databaseName: params.databaseName },
      { "api-version": params.apiVersion },
      params.body,
    );
  }

  /** Pauses a data warehouse (POST .../databases/{databaseName}/pause). */
  pauseDatabase(params: DatabaseParams): Promise<void> {
    return this.request<void>(
      "POST",
      `${DATABASE_PATH}/pause`,
      { ...this.scope(params), databaseName: params.databaseName },
      { "api-version": params.apiVersion },
    );
  }

  /** Resumes a data warehouse (POST .../databases/{databaseName}/resume). */
  resumeDatabase(params: DatabaseParams): Promise<void> {
    return this.request<void>(
      "POST",
      `${DATABASE_PATH}/resume`,
      { ...this.scope(params), databaseName: params.databaseName },
      { "api-version": params.apiVersion },
    );
  }

  /** Lists databases in an elastic pool (GET .../elasticPools/{elasticPoolName}/databases). */
  listByElasticPool(params: ElasticPoolDatabaseParams): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      ELASTIC_POOL_DATABASES_PATH,
      { ...this.scope(params), elasticPoolName: params.elasticPoolName },
      { "api-version": params.apiVersion },
    );
  }

  /** Gets a database inside an elastic pool (GET .../elasticPools/{elasticPoolName}/databases/{databaseName}). */
  getByElasticPool(params: ElasticPoolDatabaseByNameParams): Promise<Database> {
    return this.request<Database>(
      "GET",
      `${ELASTIC_POOL_DATABASES_PATH}/{databaseName}`,
      {
        ...this.scope(params),
        elasticPoolName: params.elasticPoolName,
        databaseName: params.databaseName,
      },
      { "api-version": params.apiVersion },
    );
  }

  /** Lists databases inside a recommended elastic pool (GET .../recommendedElasticPools/{name}/databases). */
  listByRecommendedElasticPool(params: RecommendedElasticPoolDatabaseParams): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      RECOMMENDED_ELASTIC_POOL_DATABASES_PATH,
      { ...this.scope(params), recommendedElasticPoolName: params.recommendedElasticPoolName },
      { "api-version": params.apiVersion },
    );
  }

  /** Gets a database inside a recommended elastic pool (GET .../recommendedElasticPools/{name}/databases/{databaseName}). */
  getByRecommendedElasticPool(params: RecommendedElasticPoolDatabaseByNameParams): Promise<Database> {
    return this.request<Database>(
      "GET",
      `${RECOMMENDED_ELASTIC_POOL_DATABASES_PATH}/{databaseName}`,
      {
        ...this.scope(params),
        recommendedElasticPoolName: params.recommendedElasticPoolName,
        databaseName: params.databaseName,
      },
      { "api-version": params.apiVersion },
    );
  }
}

export function createClient(options: ClientOptions = {}): SqlDatabasesClient {
  return new SqlDatabasesClient(options);
}
