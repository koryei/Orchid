/**
 * Zero-dependency TypeScript SDK for the Azure MySQL management API
 * (`apisguru-apis-azure.com-mysql-2017-12-01-swagger`).
 *
 * Servers, databases, firewall rules, VNET rules, configurations, advisors,
 * query/wait statistics and administrators for Azure Database for MySQL, using
 * only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers";

/** 100% of the operations defined in the MySQL management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DBforMySQL/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability",
    operationId: "CheckNameAvailability_Execute",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers",
    operationId: "LocationBasedPerformanceTier_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
    operationId: "LocationBasedRecommendedActionSessionsResult_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers",
    operationId: "Servers_List",
  },
  {
    method: "GET",
    path: `${SERVERS}`,
    operationId: "Servers_ListByResourceGroup",
  },
  { method: "DELETE", path: `${SERVERS}/{serverName}`, operationId: "Servers_Delete" },
  { method: "GET", path: `${SERVERS}/{serverName}`, operationId: "Servers_Get" },
  { method: "PATCH", path: `${SERVERS}/{serverName}`, operationId: "Servers_Update" },
  { method: "PUT", path: `${SERVERS}/{serverName}`, operationId: "Servers_Create" },
  {
    method: "DELETE",
    path: `${SERVERS}/{serverName}/Administrators/activeDirectory`,
    operationId: "ServerAdministrators_Delete",
  },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/Administrators/activeDirectory`,
    operationId: "ServerAdministrators_Get",
  },
  {
    method: "PUT",
    path: `${SERVERS}/{serverName}/Administrators/activeDirectory`,
    operationId: "ServerAdministrators_CreateOrUpdate",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/administrators`, operationId: "ServerAdministrators_ListByServer" },
  { method: "GET", path: `${SERVERS}/{serverName}/advisors`, operationId: "Advisors_ListByServer" },
  { method: "GET", path: `${SERVERS}/{serverName}/advisors/{advisorName}`, operationId: "Advisors_Get" },
  {
    method: "POST",
    path: `${SERVERS}/{serverName}/advisors/{advisorName}/createRecommendedActionSession`,
    operationId: "CreateRecommendedActionSession",
  },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/advisors/{advisorName}/recommendedActions`,
    operationId: "RecommendedActions_ListByServer",
  },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`,
    operationId: "RecommendedActions_Get",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/configurations`, operationId: "Configurations_ListByServer" },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/configurations/{configurationName}`,
    operationId: "Configurations_Get",
  },
  {
    method: "PUT",
    path: `${SERVERS}/{serverName}/configurations/{configurationName}`,
    operationId: "Configurations_CreateOrUpdate",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/databases`, operationId: "Databases_ListByServer" },
  { method: "DELETE", path: `${SERVERS}/{serverName}/databases/{databaseName}`, operationId: "Databases_Delete" },
  { method: "GET", path: `${SERVERS}/{serverName}/databases/{databaseName}`, operationId: "Databases_Get" },
  { method: "PUT", path: `${SERVERS}/{serverName}/databases/{databaseName}`, operationId: "Databases_CreateOrUpdate" },
  { method: "GET", path: `${SERVERS}/{serverName}/firewallRules`, operationId: "FirewallRules_ListByServer" },
  {
    method: "DELETE",
    path: `${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`,
    operationId: "FirewallRules_Delete",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Get" },
  {
    method: "PUT",
    path: `${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`,
    operationId: "FirewallRules_CreateOrUpdate",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/logFiles`, operationId: "LogFiles_ListByServer" },
  { method: "GET", path: `${SERVERS}/{serverName}/queryTexts`, operationId: "QueryTexts_ListByServer" },
  { method: "GET", path: `${SERVERS}/{serverName}/queryTexts/{queryId}`, operationId: "QueryTexts_Get" },
  { method: "GET", path: `${SERVERS}/{serverName}/replicas`, operationId: "Replicas_ListByServer" },
  { method: "POST", path: `${SERVERS}/{serverName}/restart`, operationId: "Servers_Restart" },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`,
    operationId: "ServerSecurityAlertPolicies_Get",
  },
  {
    method: "PUT",
    path: `${SERVERS}/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`,
    operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/topQueryStatistics`, operationId: "TopQueryStatistics_ListByServer" },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/topQueryStatistics/{queryStatisticId}`,
    operationId: "TopQueryStatistics_Get",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/virtualNetworkRules`, operationId: "VirtualNetworkRules_ListByServer" },
  {
    method: "DELETE",
    path: `${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`,
    operationId: "VirtualNetworkRules_Delete",
  },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`,
    operationId: "VirtualNetworkRules_Get",
  },
  {
    method: "PUT",
    path: `${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`,
    operationId: "VirtualNetworkRules_CreateOrUpdate",
  },
  { method: "GET", path: `${SERVERS}/{serverName}/waitStatistics`, operationId: "WaitStatistics_ListByServer" },
  {
    method: "GET",
    path: `${SERVERS}/{serverName}/waitStatistics/{waitStatisticsId}`,
    operationId: "WaitStatistics_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Path parameters for a templated endpoint. */
export type PathParams = Readonly<Record<string, string>>;

/** Resource properties shared by every Azure resource. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource properties including location and tags. */
export interface TrackedResource extends ProxyResource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Billing information related properties of a server. */
export interface Sku {
  readonly name?: string;
  readonly tier?: "Basic" | "GeneralPurpose" | "MemoryOptimized";
  readonly capacity?: number;
  readonly size?: string;
  readonly family?: string;
}

/** Storage profile properties of a server. */
export interface StorageProfile {
  readonly backupRetentionDays?: number;
  readonly geoRedundantBackup?: "Enabled" | "Disabled";
  readonly storageMB?: number;
  readonly storageAutogrow?: "Enabled" | "Disabled";
}

/** The properties of a server. */
export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly earliestRestoreDate?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly masterServerId?: string;
  readonly replicaCapacity?: number;
  readonly replicationRole?: string;
  readonly sslEnforcement?: "Enabled" | "Disabled";
  readonly storageProfile?: StorageProfile;
  readonly userVisibleState?: "Ready" | "Dropping" | "Disabled";
  readonly version?: "5.6" | "5.7";
}

/** Represents a server. */
export interface Server extends TrackedResource {
  readonly properties?: ServerProperties;
  readonly sku?: Sku;
}

/** The properties used to create a new server. */
export interface ServerPropertiesForCreate {
  readonly createMode: "Default" | "PointInTimeRestore" | "GeoRestore" | "Replica";
  readonly sslEnforcement?: "Enabled" | "Disabled";
  readonly storageProfile?: StorageProfile;
  readonly version?: "5.6" | "5.7";
  readonly administratorLogin?: string;
  readonly administratorLoginPassword?: string;
  readonly sourceServerId?: string;
  readonly restorePointInTime?: string;
}

/** Represents a server to be created. */
export interface ServerForCreate {
  readonly location: string;
  readonly properties: ServerPropertiesForCreate;
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Parameters allowed to update for a server. */
export interface ServerUpdateParameters {
  readonly properties?: {
    readonly administratorLoginPassword?: string;
    readonly replicationRole?: string;
    readonly sslEnforcement?: "Enabled" | "Disabled";
    readonly storageProfile?: StorageProfile;
    readonly version?: "5.6" | "5.7";
  };
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** A list of servers. */
export interface ServerListResult {
  readonly value?: readonly Server[];
}

/** Represents a Configuration. */
export interface Configuration extends ProxyResource {
  readonly properties?: {
    readonly allowedValues?: string;
    readonly dataType?: string;
    readonly defaultValue?: string;
    readonly description?: string;
    readonly source?: string;
    readonly value?: string;
  };
}

/** A list of server configurations. */
export interface ConfigurationListResult {
  readonly value?: readonly Configuration[];
}

/** Represents a Database. */
export interface Database extends ProxyResource {
  readonly properties?: { readonly charset?: string; readonly collation?: string };
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** Represents a server firewall rule. */
export interface FirewallRule extends ProxyResource {
  readonly properties?: {
    readonly startIpAddress?: string;
    readonly endIpAddress?: string;
  };
}

/** A list of firewall rules. */
export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
}

/** Represents a log file. */
export interface LogFile extends ProxyResource {
  readonly properties?: {
    readonly createdTime?: string;
    readonly lastModifiedTime?: string;
    readonly sizeInKB?: number;
    readonly type?: string;
    readonly url?: string;
  };
}

/** A list of log files. */
export interface LogFileListResult {
  readonly value?: readonly LogFile[];
}

/** Represents a Query Text. */
export interface QueryText extends ProxyResource {
  readonly properties?: { readonly queryId?: string; readonly queryText?: string };
}

/** A list of query texts. */
export interface QueryTextsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryText[];
}

/** Represents a recommendation action advisor. */
export interface Advisor extends ProxyResource {
  readonly properties?: Readonly<Record<string, never>>;
}

/** A list of advisors. */
export interface AdvisorsResultList {
  readonly nextLink?: string;
  readonly value?: readonly Advisor[];
}

/** Represents a Recommendation Action. */
export interface RecommendationAction extends ProxyResource {
  readonly properties?: {
    readonly actionId?: number;
    readonly advisorName?: string;
    readonly createdTime?: string;
    readonly details?: Readonly<Record<string, string>>;
    readonly expirationTime?: string;
    readonly reason?: string;
    readonly recommendationType?: string;
    readonly sessionId?: string;
  };
}

/** A list of recommendation actions. */
export interface RecommendationActionsResultList {
  readonly nextLink?: string;
  readonly value?: readonly RecommendationAction[];
}

/** REST API operation display metadata. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation definition. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: "NotSpecified" | "user" | "system";
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A list of resource provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Represents a resource name availability check request. */
export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

/** Represents a resource name availability result. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Service level objective for a performance tier. */
export interface PerformanceTierServiceLevelObjectives {
  readonly edition?: string;
  readonly hardwareGeneration?: string;
  readonly id?: string;
  readonly maxBackupRetentionDays?: number;
  readonly maxStorageMB?: number;
  readonly minBackupRetentionDays?: number;
  readonly minStorageMB?: number;
  readonly vCore?: number;
}

/** Performance tier properties. */
export interface PerformanceTierProperties {
  readonly id?: string;
  readonly serviceLevelObjectives?: readonly PerformanceTierServiceLevelObjectives[];
}

/** A list of performance tiers. */
export interface PerformanceTierListResult {
  readonly value?: readonly PerformanceTierProperties[];
}

/** Recommendation action session operation status. */
export interface RecommendedActionSessionsOperationStatus {
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** The properties of an Azure AD server administrator. */
export interface ServerAdministratorProperties {
  readonly administratorType: "ActiveDirectory";
  readonly login: string;
  readonly sid: string;
  readonly tenantId: string;
}

/** Represents an external administrator to be created. */
export interface ServerAdministratorResource extends ProxyResource {
  readonly properties?: ServerAdministratorProperties;
}

/** The response to a list Active Directory Administrators request. */
export interface ServerAdministratorResourceListResult {
  readonly value?: readonly ServerAdministratorResource[];
}

/** Properties of a security alert policy. */
export interface SecurityAlertPolicyProperties {
  readonly disabledAlerts?: readonly string[];
  readonly emailAccountAdmins?: boolean;
  readonly emailAddresses?: readonly string[];
  readonly retentionDays?: number;
  readonly state: "Enabled" | "Disabled";
  readonly storageAccountAccessKey?: string;
  readonly storageEndpoint?: string;
}

/** A server security alert policy. */
export interface ServerSecurityAlertPolicy extends ProxyResource {
  readonly properties?: SecurityAlertPolicyProperties;
}

/** Represents a Query Statistic. */
export interface QueryStatistic extends ProxyResource {
  readonly properties?: {
    readonly aggregationFunction?: string;
    readonly databaseNames?: readonly string[];
    readonly endTime?: string;
    readonly metricDisplayName?: string;
    readonly metricName?: string;
    readonly metricValue?: number;
    readonly metricValueUnit?: string;
    readonly queryExecutionCount?: number;
    readonly queryId?: string;
    readonly startTime?: string;
  };
}

/** Input to get top query statistics. */
export interface TopQueryStatisticsInput {
  readonly properties: {
    readonly aggregationFunction: string;
    readonly aggregationWindow: string;
    readonly numberOfTopQueries: number;
    readonly observationEndTime: string;
    readonly observationStartTime: string;
    readonly observedMetric: string;
  };
}

/** A list of top query statistics. */
export interface TopQueryStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryStatistic[];
}

/** A virtual network rule. */
export interface VirtualNetworkRule extends ProxyResource {
  readonly properties?: {
    readonly ignoreMissingVnetServiceEndpoint?: boolean;
    readonly state?: "Initializing" | "InProgress" | "Ready" | "Deleting" | "Unknown";
    readonly virtualNetworkSubnetId?: string;
  };
}

/** A list of virtual network rules. */
export interface VirtualNetworkRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkRule[];
}

/** Represents a Wait Statistic. */
export interface WaitStatistic extends ProxyResource {
  readonly properties?: {
    readonly count?: number;
    readonly databaseName?: string;
    readonly endTime?: string;
    readonly eventName?: string;
    readonly eventTypeName?: string;
    readonly queryId?: number;
    readonly startTime?: string;
    readonly totalTimeInMs?: number;
    readonly userId?: number;
  };
}

/** Input to get wait statistics. */
export interface WaitStatisticsInput {
  readonly properties: {
    readonly aggregationWindow: string;
    readonly observationEndTime: string;
    readonly observationStartTime: string;
  };
}

/** A list of wait statistics. */
export interface WaitStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly WaitStatistic[];
}

/** An error response from the MySQL management service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response envelope. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link MySqlClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-12-01`. */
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
const DEFAULT_API_VERSION = "2017-12-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/")) {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure MySQL management API.
 *
 * @example
 * const client = new MySqlClient({ token: process.env.AZURE_TOKEN });
 * const servers = await client.listServers("subscription-id");
 */
export class MySqlClient {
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.DBforMySQL/operations` - lists all available REST API operations. */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.DBforMySQL/operations", {
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability`. */
  checkNameAvailability(
    subscriptionId: string,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability", {
      subscriptionId,
    });
    return this.request<NameAvailability>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers`. */
  listPerformanceTiers(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<PerformanceTierListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers",
      { subscriptionId, locationName }
    );
    return this.request<PerformanceTierListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}`. */
  getRecommendedActionSessionOperationStatus(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<RecommendedActionSessionsOperationStatus> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}",
      { subscriptionId, locationName, operationId }
    );
    return this.request<RecommendedActionSessionsOperationStatus>("GET", path, { signal: options.signal });
  }

  /** `GET .../locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}`. */
  listRecommendedActionSessionResults(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}",
      { subscriptionId, locationName, operationId }
    );
    return this.request<RecommendationActionsResultList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers`. */
  listServers(subscriptionId: string, options: RequestOptions = {}): Promise<ServerListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers", { subscriptionId });
    return this.request<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers`. */
  listServersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    const path = fillPath(SERVERS, { subscriptionId, resourceGroupName });
    return this.request<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}` - deletes a server. */
  async deleteServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${SERVERS}/{serverName}`, { subscriptionId, resourceGroupName, serverName });
    await this.request<unknown>("DELETE", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}` - gets information about a server. */
  getServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(`${SERVERS}/{serverName}`, { subscriptionId, resourceGroupName, serverName });
    return this.request<Server>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../servers/{serverName}` - updates an existing server. */
  updateServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(`${SERVERS}/{serverName}`, { subscriptionId, resourceGroupName, serverName });
    return this.request<Server>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../servers/{serverName}` - creates a new server or updates an existing one. */
  createServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerForCreate,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(`${SERVERS}/{serverName}`, { subscriptionId, resourceGroupName, serverName });
    return this.request<Server>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}/Administrators/activeDirectory`. */
  async deleteServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${SERVERS}/{serverName}/Administrators/activeDirectory`, {
      subscriptionId,
      resourceGroupName,
      serverName,
    });
    await this.request<unknown>("DELETE", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/Administrators/activeDirectory`. */
  getServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerAdministratorResource> {
    const path = fillPath(`${SERVERS}/{serverName}/Administrators/activeDirectory`, {
      subscriptionId,
      resourceGroupName,
      serverName,
    });
    return this.request<ServerAdministratorResource>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/Administrators/activeDirectory`. */
  createOrUpdateServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerAdministratorResource,
    options: RequestOptions = {}
  ): Promise<ServerAdministratorResource> {
    const path = fillPath(`${SERVERS}/{serverName}/Administrators/activeDirectory`, {
      subscriptionId,
      resourceGroupName,
      serverName,
    });
    return this.request<ServerAdministratorResource>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/administrators`. */
  listServerAdministrators(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerAdministratorResourceListResult> {
    const path = fillPath(`${SERVERS}/{serverName}/administrators`, { subscriptionId, resourceGroupName, serverName });
    return this.request<ServerAdministratorResourceListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/advisors`. */
  listAdvisors(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<AdvisorsResultList> {
    const path = fillPath(`${SERVERS}/{serverName}/advisors`, { subscriptionId, resourceGroupName, serverName });
    return this.request<AdvisorsResultList>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/advisors/{advisorName}`. */
  getAdvisor(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    const path = fillPath(`${SERVERS}/{serverName}/advisors/{advisorName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      advisorName,
    });
    return this.request<Advisor>("GET", path, { signal: options.signal });
  }

  /** `POST .../servers/{serverName}/advisors/{advisorName}/createRecommendedActionSession`. */
  async createRecommendedActionSession(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${SERVERS}/{serverName}/advisors/{advisorName}/createRecommendedActionSession`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      advisorName,
    });
    await this.request<unknown>("POST", path, { query: { databaseName }, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/advisors/{advisorName}/recommendedActions`. */
  listRecommendedActions(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    params: { sessionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    const path = fillPath(`${SERVERS}/{serverName}/advisors/{advisorName}/recommendedActions`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      advisorName,
    });
    return this.request<RecommendationActionsResultList>("GET", path, {
      query: { sessionId: params.sessionId },
      signal: options.signal,
    });
  }

  /** `GET .../servers/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`. */
  getRecommendedAction(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    recommendedActionName: string,
    options: RequestOptions = {}
  ): Promise<RecommendationAction> {
    const path = fillPath(`${SERVERS}/{serverName}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      advisorName,
      recommendedActionName,
    });
    return this.request<RecommendationAction>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/configurations`. */
  listConfigurations(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    const path = fillPath(`${SERVERS}/{serverName}/configurations`, {
      subscriptionId,
      resourceGroupName,
      serverName,
    });
    return this.request<ConfigurationListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/configurations/{configurationName}`. */
  getConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    const path = fillPath(`${SERVERS}/{serverName}/configurations/{configurationName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      configurationName,
    });
    return this.request<Configuration>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/configurations/{configurationName}`. */
  createOrUpdateConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    body: Configuration,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    const path = fillPath(`${SERVERS}/{serverName}/configurations/{configurationName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      configurationName,
    });
    return this.request<Configuration>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/databases`. */
  listDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    const path = fillPath(`${SERVERS}/{serverName}/databases`, { subscriptionId, resourceGroupName, serverName });
    return this.request<DatabaseListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}/databases/{databaseName}`. */
  async deleteDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${SERVERS}/{serverName}/databases/{databaseName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      databaseName,
    });
    await this.request<unknown>("DELETE", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/databases/{databaseName}`. */
  getDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(`${SERVERS}/{serverName}/databases/{databaseName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      databaseName,
    });
    return this.request<Database>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/databases/{databaseName}`. */
  createOrUpdateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(`${SERVERS}/{serverName}/databases/{databaseName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      databaseName,
    });
    return this.request<Database>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/firewallRules`. */
  listFirewallRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRuleListResult> {
    const path = fillPath(`${SERVERS}/{serverName}/firewallRules`, { subscriptionId, resourceGroupName, serverName });
    return this.request<FirewallRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  async deleteFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      firewallRuleName,
    });
    await this.request<unknown>("DELETE", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  getFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    const path = fillPath(`${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      firewallRuleName,
    });
    return this.request<FirewallRule>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  createOrUpdateFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    body: FirewallRule,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    const path = fillPath(`${SERVERS}/{serverName}/firewallRules/{firewallRuleName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      firewallRuleName,
    });
    return this.request<FirewallRule>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/logFiles`. */
  listLogFiles(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<LogFileListResult> {
    const path = fillPath(`${SERVERS}/{serverName}/logFiles`, { subscriptionId, resourceGroupName, serverName });
    return this.request<LogFileListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/queryTexts`. */
  listQueryTexts(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<QueryTextsResultList> {
    const path = fillPath(`${SERVERS}/{serverName}/queryTexts`, { subscriptionId, resourceGroupName, serverName });
    return this.request<QueryTextsResultList>("GET", path, { query: { queryIds }, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/queryTexts/{queryId}`. */
  getQueryText(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryId: string,
    options: RequestOptions = {}
  ): Promise<QueryText> {
    const path = fillPath(`${SERVERS}/{serverName}/queryTexts/{queryId}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      queryId,
    });
    return this.request<QueryText>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/replicas`. */
  listReplicas(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    const path = fillPath(`${SERVERS}/{serverName}/replicas`, { subscriptionId, resourceGroupName, serverName });
    return this.request<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `POST .../servers/{serverName}/restart` - restarts a server. */
  async restartServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${SERVERS}/{serverName}/restart`, { subscriptionId, resourceGroupName, serverName });
    await this.request<unknown>("POST", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`. */
  getSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    const path = fillPath(`${SERVERS}/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      securityAlertPolicyName,
    });
    return this.request<ServerSecurityAlertPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`. */
  createOrUpdateSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    body: ServerSecurityAlertPolicy,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    const path = fillPath(`${SERVERS}/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      securityAlertPolicyName,
    });
    return this.request<ServerSecurityAlertPolicy>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/topQueryStatistics`. */
  listTopQueryStatistics(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: TopQueryStatisticsInput,
    options: RequestOptions = {}
  ): Promise<TopQueryStatisticsResultList> {
    const path = fillPath(`${SERVERS}/{serverName}/topQueryStatistics`, {
      subscriptionId,
      resourceGroupName,
      serverName,
    });
    return this.request<TopQueryStatisticsResultList>("GET", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/topQueryStatistics/{queryStatisticId}`. */
  getTopQueryStatistic(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryStatisticId: string,
    options: RequestOptions = {}
  ): Promise<QueryStatistic> {
    const path = fillPath(`${SERVERS}/{serverName}/topQueryStatistics/{queryStatisticId}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      queryStatisticId,
    });
    return this.request<QueryStatistic>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules`. */
  listVirtualNetworkRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    const path = fillPath(`${SERVERS}/{serverName}/virtualNetworkRules`, {
      subscriptionId,
      resourceGroupName,
      serverName,
    });
    return this.request<VirtualNetworkRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  async deleteVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      virtualNetworkRuleName,
    });
    await this.request<unknown>("DELETE", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  getVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    const path = fillPath(`${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      virtualNetworkRuleName,
    });
    return this.request<VirtualNetworkRule>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  createOrUpdateVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    body: VirtualNetworkRule,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    const path = fillPath(`${SERVERS}/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      virtualNetworkRuleName,
    });
    return this.request<VirtualNetworkRule>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/waitStatistics`. */
  listWaitStatistics(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: WaitStatisticsInput,
    options: RequestOptions = {}
  ): Promise<WaitStatisticsResultList> {
    const path = fillPath(`${SERVERS}/{serverName}/waitStatistics`, {
      subscriptionId,
      resourceGroupName,
      serverName,
    });
    return this.request<WaitStatisticsResultList>("GET", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/waitStatistics/{waitStatisticsId}`. */
  getWaitStatistic(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    waitStatisticsId: string,
    options: RequestOptions = {}
  ): Promise<WaitStatistic> {
    const path = fillPath(`${SERVERS}/{serverName}/waitStatistics/{waitStatisticsId}`, {
      subscriptionId,
      resourceGroupName,
      serverName,
      waitStatisticsId,
    });
    return this.request<WaitStatistic>("GET", path, { signal: options.signal });
  }

  private async request<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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

/** Convenience factory mirroring `new MySqlClient(options)`. */
export function createClient(options: ClientOptions = {}): MySqlClient {
  return new MySqlClient(options);
}
