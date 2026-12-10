/**
 * Zero-dependency TypeScript SDK for the Azure SQL Database API
 * (`apisguru-apis-azure.com-sql-sql.core-2014-04-01-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/serviceTierAdvisors",
    operationId: "ServiceTierAdvisors_ListByDatabase",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/serviceTierAdvisors/{serviceTierAdvisorName}",
    operationId: "ServiceTierAdvisors_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}",
    operationId: "TransparentDataEncryptions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}",
    operationId: "TransparentDataEncryptions_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/transparentDataEncryption/{transparentDataEncryptionName}/operationResults",
    operationId: "TransparentDataEncryptionActivities_ListByConfiguration",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/elasticPoolActivity",
    operationId: "ElasticPoolActivities_ListByElasticPool",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/elasticPoolDatabaseActivity",
    operationId: "ElasticPoolDatabaseActivities_ListByElasticPool",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every database-scoped operation. */
export interface DatabaseScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  databaseName: string;
}

/** Path parameters shared by every elastic-pool-scoped operation. */
export interface ElasticPoolScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  elasticPoolName: string;
}

/** Properties of a service tier advisor. */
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
  serviceLevelObjectiveUsageMetrics?: readonly SloUsageMetric[];
  usageBasedRecommendationServiceLevelObjective?: string;
  usageBasedRecommendationServiceLevelObjectiveId?: string;
}

/** A SLO usage metric entry. */
export interface SloUsageMetric {
  inRangeTimeRatio?: number;
  serviceLevelObjective?: string;
  serviceLevelObjectiveId?: string;
}

/** An Azure resource with ARM envelope fields. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** A service tier advisor resource. */
export interface ServiceTierAdvisor extends ArmResource {
  properties?: ServiceTierAdvisorProperties;
}

/** The list response for service tier advisors. */
export interface ServiceTierAdvisorListResult {
  value: readonly ServiceTierAdvisor[];
}

/** Transparent data encryption properties. */
export interface TransparentDataEncryptionProperties {
  status?: "Enabled" | "Disabled";
}

/** A transparent data encryption configuration. */
export interface TransparentDataEncryption extends ArmResource {
  location?: string;
  properties?: TransparentDataEncryptionProperties;
}

/** Transparent data encryption activity properties. */
export interface TransparentDataEncryptionActivityProperties {
  percentComplete?: number;
  status?: string;
}

/** A transparent data encryption activity entry. */
export interface TransparentDataEncryptionActivity extends ArmResource {
  location?: string;
  properties?: TransparentDataEncryptionActivityProperties;
}

/** The list response for transparent data encryption activities. */
export interface TransparentDataEncryptionActivityListResult {
  value: readonly TransparentDataEncryptionActivity[];
}

/** Properties describing an elastic pool activity. */
export interface ElasticPoolActivityProperties {
  elasticPoolName?: string;
  endTime?: string;
  errorCode?: number;
  errorMessage?: string;
  errorSeverity?: number;
  operation?: string;
  operationId?: string;
  percentComplete?: number;
  requestedDatabaseDtuCap?: number;
  requestedDatabaseDtuGuarantee?: number;
  requestedDatabaseDtuMax?: number;
  requestedDatabaseDtuMin?: number;
  requestedDtu?: number;
  requestedDtuGuarantee?: number;
  requestedElasticPoolName?: string;
  requestedStorageLimitInGB?: number;
  requestedStorageLimitInMB?: number;
  serverName?: string;
  startTime?: string;
  state?: string;
}

/** An elastic pool activity entry. */
export interface ElasticPoolActivity extends ArmResource {
  location?: string;
  properties?: ElasticPoolActivityProperties;
}

/** The list response for elastic pool activities. */
export interface ElasticPoolActivityListResult {
  value: readonly ElasticPoolActivity[];
}

/** Properties describing an elastic pool database activity. */
export interface ElasticPoolDatabaseActivityProperties {
  currentElasticPoolName?: string;
  currentServiceObjective?: string;
  databaseName?: string;
  endTime?: string;
  errorCode?: number;
  errorMessage?: string;
  errorSeverity?: number;
  operation?: string;
  operationId?: string;
  percentComplete?: number;
  requestedElasticPoolName?: string;
  requestedServiceObjective?: string;
  serverName?: string;
  startTime?: string;
  state?: string;
}

/** An elastic pool database activity entry. */
export interface ElasticPoolDatabaseActivity extends ArmResource {
  location?: string;
  properties?: ElasticPoolDatabaseActivityProperties;
}

/** The list response for elastic pool database activities. */
export interface ElasticPoolDatabaseActivityListResult {
  value: readonly ElasticPoolDatabaseActivity[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
const DEFAULT_API_VERSION = "2014-04-01";
const SQL_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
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
 * Typed client for the Azure SQL Database API.
 *
 * @example
 * const client = new OrchidClient();
 * const advisors = await client.serviceTierAdvisorsListByDatabase({
 *   subscriptionId: "00000000-1111-2222-3333-444444444444",
 *   resourceGroupName: "sqlcrudtest-6852",
 *   serverName: "sqlcrudtest-2080",
 *   databaseName: "sqlcrudtest-9187",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { apiVersion?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a concrete path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private databasePath(scope: DatabaseScope): string {
    return `${SQL_ROOT.replace("{subscriptionId}", encodeSegment(scope.subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(scope.resourceGroupName))
      .replace("{serverName}", encodeSegment(scope.serverName))}/databases/${encodeSegment(scope.databaseName)}`;
  }

  private elasticPoolPath(scope: ElasticPoolScope): string {
    return `${SQL_ROOT.replace("{subscriptionId}", encodeSegment(scope.subscriptionId))
      .replace("{resourceGroupName}", encodeSegment(scope.resourceGroupName))
      .replace("{serverName}", encodeSegment(scope.serverName))}/elasticPools/${encodeSegment(scope.elasticPoolName)}`;
  }

  /** `GET .../databases/{databaseName}/serviceTierAdvisors` — list service tier advisors. */
  async serviceTierAdvisorsListByDatabase(
    scope: DatabaseScope,
    options: RequestOptions = {}
  ): Promise<ServiceTierAdvisorListResult> {
    return this.request<ServiceTierAdvisorListResult>(
      "GET",
      `${this.databasePath(scope)}/serviceTierAdvisors`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}/serviceTierAdvisors/{name}` — get one advisor. */
  async serviceTierAdvisorsGet(
    scope: DatabaseScope & { serviceTierAdvisorName: string },
    options: RequestOptions = {}
  ): Promise<ServiceTierAdvisor> {
    return this.request<ServiceTierAdvisor>(
      "GET",
      `${this.databasePath(scope)}/serviceTierAdvisors/${encodeSegment(scope.serviceTierAdvisorName)}`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}/transparentDataEncryption/{name}` — get TDE config. */
  async transparentDataEncryptionsGet(
    scope: DatabaseScope & { transparentDataEncryptionName: string },
    options: RequestOptions = {}
  ): Promise<TransparentDataEncryption> {
    return this.request<TransparentDataEncryption>(
      "GET",
      `${this.databasePath(scope)}/transparentDataEncryption/${encodeSegment(scope.transparentDataEncryptionName)}`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../databases/{databaseName}/transparentDataEncryption/{name}` — create or update TDE. */
  async transparentDataEncryptionsCreateOrUpdate(
    scope: DatabaseScope & { transparentDataEncryptionName: string },
    body: TransparentDataEncryption,
    options: RequestOptions = {}
  ): Promise<TransparentDataEncryption> {
    return this.request<TransparentDataEncryption>(
      "PUT",
      `${this.databasePath(scope)}/transparentDataEncryption/${encodeSegment(scope.transparentDataEncryptionName)}`,
      { "api-version": this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../transparentDataEncryption/{name}/operationResults` — list TDE activities. */
  async transparentDataEncryptionActivitiesListByConfiguration(
    scope: DatabaseScope & { transparentDataEncryptionName: string },
    options: RequestOptions = {}
  ): Promise<TransparentDataEncryptionActivityListResult> {
    return this.request<TransparentDataEncryptionActivityListResult>(
      "GET",
      `${this.databasePath(scope)}/transparentDataEncryption/${encodeSegment(scope.transparentDataEncryptionName)}/operationResults`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../elasticPools/{elasticPoolName}/elasticPoolActivity` — list pool activities. */
  async elasticPoolActivitiesListByElasticPool(
    scope: ElasticPoolScope,
    options: RequestOptions = {}
  ): Promise<ElasticPoolActivityListResult> {
    return this.request<ElasticPoolActivityListResult>(
      "GET",
      `${this.elasticPoolPath(scope)}/elasticPoolActivity`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../elasticPools/{elasticPoolName}/elasticPoolDatabaseActivity` — list database activities. */
  async elasticPoolDatabaseActivitiesListByElasticPool(
    scope: ElasticPoolScope,
    options: RequestOptions = {}
  ): Promise<ElasticPoolDatabaseActivityListResult> {
    return this.request<ElasticPoolDatabaseActivityListResult>(
      "GET",
      `${this.elasticPoolPath(scope)}/elasticPoolDatabaseActivity`,
      { "api-version": this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
