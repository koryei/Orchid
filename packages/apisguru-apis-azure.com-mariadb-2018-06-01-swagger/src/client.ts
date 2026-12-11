/**
 * Zero-dependency TypeScript SDK for the Azure Database for MariaDB management
 * API (`apisguru-apis-azure.com-mariadb-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import * as P from "./paths";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON document with arbitrary nesting. */
export type JsonObject = { readonly [key: string]: JsonValue };
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Common Azure resource envelope fields. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

export interface TrackedResource extends ProxyResource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

export interface OperationDefinition {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: "NotSpecified" | "user" | "system";
  readonly properties?: JsonObject;
}

export interface OperationListResult {
  readonly value?: readonly OperationDefinition[];
}

export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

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

export interface PerformanceTierProperties {
  readonly id?: string;
  readonly serviceLevelObjectives?: readonly PerformanceTierServiceLevelObjectives[];
}

export interface PerformanceTierListResult {
  readonly value?: readonly PerformanceTierProperties[];
}

export interface RecommendedActionSessionsOperationStatus {
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

export interface RecommendationActionProperties {
  readonly actionId?: number;
  readonly advisorName?: string;
  readonly createdTime?: string;
  readonly details?: Record<string, string>;
  readonly expirationTime?: string;
  readonly reason?: string;
  readonly recommendationType?: string;
  readonly sessionId?: string;
}

export interface RecommendationAction extends ProxyResource {
  readonly properties?: RecommendationActionProperties;
}

export interface RecommendationActionsResultList {
  readonly nextLink?: string;
  readonly value?: readonly RecommendationAction[];
}

export interface AdvisorProperties {
  readonly [key: string]: never;
}

export interface Advisor extends ProxyResource {
  readonly properties?: AdvisorProperties;
}

export interface AdvisorsResultList {
  readonly nextLink?: string;
  readonly value?: readonly Advisor[];
}

export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: "Basic" | "GeneralPurpose" | "MemoryOptimized";
}

export type SslEnforcement = "Enabled" | "Disabled";
export type ServerVersion = "5.6" | "5.7";
export type GeoRedundantBackup = "Enabled" | "Disabled";
export type StorageAutogrow = "Enabled" | "Disabled";

export interface StorageProfile {
  readonly backupRetentionDays?: number;
  readonly geoRedundantBackup?: GeoRedundantBackup;
  readonly storageAutogrow?: StorageAutogrow;
  readonly storageMB?: number;
}

export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly earliestRestoreDate?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly masterServerId?: string;
  readonly replicaCapacity?: number;
  readonly replicationRole?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly userVisibleState?: "Ready" | "Dropping" | "Disabled";
  readonly version?: ServerVersion;
}

export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

export interface Server extends TrackedResource {
  readonly identity?: ResourceIdentity;
  readonly properties?: ServerProperties;
  readonly sku?: Sku;
}

export interface ServerListResult {
  readonly value?: readonly Server[];
}

export type CreateMode = "Default" | "PointInTimeRestore" | "GeoRestore" | "Replica";

export interface ServerPropertiesForCreate {
  readonly createMode: CreateMode;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly version?: ServerVersion;
}

export interface ServerForCreate {
  readonly location: string;
  readonly properties: ServerPropertiesForCreate;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

export interface ServerUpdateProperties {
  readonly administratorLoginPassword?: string;
  readonly replicationRole?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly version?: ServerVersion;
}

export interface ServerUpdateParameters {
  readonly properties?: ServerUpdateProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

export interface SecurityAlertPolicyProperties {
  readonly disabledAlerts?: readonly string[];
  readonly emailAccountAdmins?: boolean;
  readonly emailAddresses?: readonly string[];
  readonly retentionDays?: number;
  readonly state: "Enabled" | "Disabled";
  readonly storageAccountAccessKey?: string;
  readonly storageEndpoint?: string;
}

export interface ServerSecurityAlertPolicy extends ProxyResource {
  readonly properties?: SecurityAlertPolicyProperties;
}

export interface ConfigurationProperties {
  readonly allowedValues?: string;
  readonly dataType?: string;
  readonly defaultValue?: string;
  readonly description?: string;
  readonly source?: string;
  readonly value?: string;
}

export interface Configuration extends ProxyResource {
  readonly properties?: ConfigurationProperties;
}

export interface ConfigurationListResult {
  readonly value?: readonly Configuration[];
}

export interface DatabaseProperties {
  readonly charset?: string;
  readonly collation?: string;
}

export interface Database extends ProxyResource {
  readonly properties?: DatabaseProperties;
}

export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

export interface FirewallRuleProperties {
  readonly endIpAddress: string;
  readonly startIpAddress: string;
}

export interface FirewallRule extends ProxyResource {
  readonly properties: FirewallRuleProperties;
}

export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
}

export interface LogFileProperties {
  readonly createdTime?: string;
  readonly lastModifiedTime?: string;
  readonly sizeInKB?: number;
  readonly type?: string;
  readonly url?: string;
}

export interface LogFile extends ProxyResource {
  readonly properties?: LogFileProperties;
}

export interface LogFileListResult {
  readonly value?: readonly LogFile[];
}

export interface QueryTextProperties {
  readonly queryId?: string;
  readonly queryText?: string;
}

export interface QueryText extends ProxyResource {
  readonly properties?: QueryTextProperties;
}

export interface QueryTextsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryText[];
}

export interface QueryStatisticProperties {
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
}

export interface QueryStatistic extends ProxyResource {
  readonly properties?: QueryStatisticProperties;
}

export interface TopQueryStatisticsInputProperties {
  readonly aggregationFunction: string;
  readonly aggregationWindow: string;
  readonly numberOfTopQueries: number;
  readonly observationEndTime: string;
  readonly observationStartTime: string;
  readonly observedMetric: string;
}

export interface TopQueryStatisticsInput {
  readonly properties: TopQueryStatisticsInputProperties;
}

export interface TopQueryStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryStatistic[];
}

export interface WaitStatisticProperties {
  readonly count?: number;
  readonly databaseName?: string;
  readonly endTime?: string;
  readonly eventName?: string;
  readonly eventTypeName?: string;
  readonly queryId?: number;
  readonly startTime?: string;
  readonly totalTimeInMs?: number;
  readonly userId?: number;
}

export interface WaitStatistic extends ProxyResource {
  readonly properties?: WaitStatisticProperties;
}

export interface WaitStatisticsInputProperties {
  readonly aggregationWindow: string;
  readonly observationEndTime: string;
  readonly observationStartTime: string;
}

export interface WaitStatisticsInput {
  readonly properties: WaitStatisticsInputProperties;
}

export interface WaitStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly WaitStatistic[];
}

export type VirtualNetworkRuleState = "Initializing" | "InProgress" | "Ready" | "Deleting" | "Unknown";

export interface VirtualNetworkRuleProperties {
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly state?: VirtualNetworkRuleState;
  readonly virtualNetworkSubnetId: string;
}

export interface VirtualNetworkRule extends ProxyResource {
  readonly properties?: VirtualNetworkRuleProperties;
}

export interface VirtualNetworkRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkRule[];
}

export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryDelayMs?: number;
  fetch?: FetchLike;
}

/** Path parameters identifying a subscription-scoped collection. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters identifying a server-scoped collection. */
export interface ServerParams extends SubscriptionParams {
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters identifying a single named child resource of a server. */
export interface ServerChildParams extends ServerParams {
  resourceName: string;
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
const DEFAULT_API_VERSION = "2018-06-01";
const DEFAULT_MAX_RETRY_DELAY_MS = 2_000;
const MAX_JSON_DEPTH = 256;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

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

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error && reason.name !== "AbortError") {
    return reason;
  }
  return new Error("The operation was aborted");
}

/** Abort-aware sleep so retry backoff never outlives the caller's signal. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(abortError(signal));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal as AbortSignal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Depth-limited, prototype-pollution-safe rebuild of a parsed JSON document. */
function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new ApiError("Response JSON nested too deeply", 200, undefined);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
  }
  return value;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return sanitizeJson(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Parse a `Retry-After` header expressed as delta-seconds or an HTTP date. */
function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - Date.now());
}

/** Build a collection path with every templated segment interpolated. */
function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value, key);
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P.OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "POST", path: P.CHECK_NAME_AVAILABILITY_PATH, operationId: "CheckNameAvailability_Execute" },
  { method: "GET", path: P.PERFORMANCE_TIERS_PATH, operationId: "LocationBasedPerformanceTier_List" },
  {
    method: "GET",
    path: P.RECOMMENDED_ACTION_SESSION_STATUS_PATH,
    operationId: "LocationBasedRecommendedActionSessionsOperationStatus_Get",
  },
  {
    method: "GET",
    path: P.RECOMMENDED_ACTION_SESSION_RESULT_PATH,
    operationId: "LocationBasedRecommendedActionSessionsResult_List",
  },
  { method: "GET", path: P.SERVERS_SUBSCRIPTION_PATH, operationId: "Servers_List" },
  { method: "GET", path: P.SERVERS_RESOURCE_GROUP_PATH, operationId: "Servers_ListByResourceGroup" },
  { method: "DELETE", path: P.SERVER_PATH, operationId: "Servers_Delete" },
  { method: "GET", path: P.SERVER_PATH, operationId: "Servers_Get" },
  { method: "PATCH", path: P.SERVER_PATH, operationId: "Servers_Update" },
  { method: "PUT", path: P.SERVER_PATH, operationId: "Servers_Create" },
  { method: "GET", path: P.ADVISORS_PATH, operationId: "Advisors_ListByServer" },
  { method: "GET", path: P.ADVISOR_PATH, operationId: "Advisors_Get" },
  { method: "POST", path: P.RECOMMENDED_ACTION_SESSION_PATH, operationId: "CreateRecommendedActionSession" },
  { method: "GET", path: P.RECOMMENDED_ACTIONS_PATH, operationId: "RecommendedActions_ListByServer" },
  { method: "GET", path: P.RECOMMENDED_ACTION_PATH, operationId: "RecommendedActions_Get" },
  { method: "GET", path: P.CONFIGURATIONS_PATH, operationId: "Configurations_ListByServer" },
  { method: "GET", path: P.CONFIGURATION_PATH, operationId: "Configurations_Get" },
  { method: "PUT", path: P.CONFIGURATION_PATH, operationId: "Configurations_CreateOrUpdate" },
  { method: "GET", path: P.DATABASES_PATH, operationId: "Databases_ListByServer" },
  { method: "DELETE", path: P.DATABASE_PATH, operationId: "Databases_Delete" },
  { method: "GET", path: P.DATABASE_PATH, operationId: "Databases_Get" },
  { method: "PUT", path: P.DATABASE_PATH, operationId: "Databases_CreateOrUpdate" },
  { method: "GET", path: P.FIREWALL_RULES_PATH, operationId: "FirewallRules_ListByServer" },
  { method: "DELETE", path: P.FIREWALL_RULE_PATH, operationId: "FirewallRules_Delete" },
  { method: "GET", path: P.FIREWALL_RULE_PATH, operationId: "FirewallRules_Get" },
  { method: "PUT", path: P.FIREWALL_RULE_PATH, operationId: "FirewallRules_CreateOrUpdate" },
  { method: "GET", path: P.LOG_FILES_PATH, operationId: "LogFiles_ListByServer" },
  { method: "GET", path: P.QUERY_TEXTS_PATH, operationId: "QueryTexts_ListByServer" },
  { method: "GET", path: P.QUERY_TEXT_PATH, operationId: "QueryTexts_Get" },
  { method: "GET", path: P.REPLICAS_PATH, operationId: "Replicas_ListByServer" },
  { method: "POST", path: P.RESTART_PATH, operationId: "Servers_Restart" },
  { method: "GET", path: P.SECURITY_ALERT_POLICY_PATH, operationId: "ServerSecurityAlertPolicies_Get" },
  {
    method: "PUT",
    path: P.SECURITY_ALERT_POLICY_PATH,
    operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
  },
  { method: "GET", path: P.TOP_QUERY_STATISTICS_PATH, operationId: "TopQueryStatistics_ListByServer" },
  { method: "GET", path: P.TOP_QUERY_STATISTIC_PATH, operationId: "TopQueryStatistics_Get" },
  { method: "GET", path: P.VIRTUAL_NETWORK_RULES_PATH, operationId: "VirtualNetworkRules_ListByServer" },
  { method: "DELETE", path: P.VIRTUAL_NETWORK_RULE_PATH, operationId: "VirtualNetworkRules_Delete" },
  { method: "GET", path: P.VIRTUAL_NETWORK_RULE_PATH, operationId: "VirtualNetworkRules_Get" },
  { method: "PUT", path: P.VIRTUAL_NETWORK_RULE_PATH, operationId: "VirtualNetworkRules_CreateOrUpdate" },
  { method: "GET", path: P.WAIT_STATISTICS_PATH, operationId: "WaitStatistics_ListByServer" },
  { method: "GET", path: P.WAIT_STATISTIC_PATH, operationId: "WaitStatistics_Get" },
];

/**
 * Typed client for the Azure Database for MariaDB management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const servers = await client.serversList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? DEFAULT_MAX_RETRY_DELAY_MS;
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

  private serverPath(params: ServerParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
    };
  }

  private childPath(params: ServerChildParams): Record<string, string> {
    const name = params.resourceName;
    return {
      ...this.serverPath(params),
      advisorName: name,
      recommendedActionName: name,
      configurationName: name,
      databaseName: name,
      firewallRuleName: name,
      queryId: name,
      queryStatisticId: name,
      securityAlertPolicyName: name,
      virtualNetworkRuleName: name,
      waitStatisticsId: name,
    };
  }

  /** `GET /providers/Microsoft.DBforMariaDB/operations` */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request(
      "GET",
      P.OPERATIONS_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability` */
  async checkNameAvailabilityExecute(
    params: SubscriptionParams & { body: NameAvailabilityRequest },
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    const path = fillPath(P.CHECK_NAME_AVAILABILITY_PATH, { subscriptionId: params.subscriptionId });
    return this.request("POST", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../locations/{locationName}/performanceTiers` */
  async locationBasedPerformanceTierList(
    params: SubscriptionParams & { locationName: string },
    options: RequestOptions = {}
  ): Promise<PerformanceTierListResult> {
    const path = fillPath(P.PERFORMANCE_TIERS_PATH, {
      subscriptionId: params.subscriptionId,
      locationName: params.locationName,
    });
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}` */
  async locationBasedRecommendedActionSessionsOperationStatusGet(
    params: SubscriptionParams & { locationName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<RecommendedActionSessionsOperationStatus> {
    const path = fillPath(P.RECOMMENDED_ACTION_SESSION_STATUS_PATH, {
      subscriptionId: params.subscriptionId,
      locationName: params.locationName,
      operationId: params.operationId,
    });
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}` */
  async locationBasedRecommendedActionSessionsResultList(
    params: SubscriptionParams & { locationName: string; operationId: string },
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    const path = fillPath(P.RECOMMENDED_ACTION_SESSION_RESULT_PATH, {
      subscriptionId: params.subscriptionId,
      locationName: params.locationName,
      operationId: params.operationId,
    });
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/servers` */
  async serversList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ServerListResult> {
    const path = fillPath(P.SERVERS_SUBSCRIPTION_PATH, { subscriptionId: params.subscriptionId });
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers` */
  async serversListByResourceGroup(
    params: SubscriptionParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    const path = fillPath(P.SERVERS_RESOURCE_GROUP_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE .../servers/{serverName}` */
  async serversDelete(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(P.SERVER_PATH, this.serverPath(params));
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../servers/{serverName}` */
  async serversGet(params: ServerParams, options: RequestOptions = {}): Promise<Server> {
    const path = fillPath(P.SERVER_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PATCH .../servers/{serverName}` */
  async serversUpdate(
    params: ServerParams & { body: ServerUpdateParameters },
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(P.SERVER_PATH, this.serverPath(params));
    return this.request("PATCH", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `PUT .../servers/{serverName}` */
  async serversCreate(params: ServerParams & { body: ServerForCreate }, options: RequestOptions = {}): Promise<Server> {
    const path = fillPath(P.SERVER_PATH, this.serverPath(params));
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../servers/{serverName}/advisors` */
  async advisorsListByServer(params: ServerParams, options: RequestOptions = {}): Promise<AdvisorsResultList> {
    const path = fillPath(P.ADVISORS_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../servers/{serverName}/advisors/{advisorName}` */
  async advisorsGet(params: ServerChildParams, options: RequestOptions = {}): Promise<Advisor> {
    const path = fillPath(P.ADVISOR_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `POST .../advisors/{advisorName}/createRecommendedActionSession?databaseName=` */
  async createRecommendedActionSession(
    params: ServerChildParams & { databaseName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(P.RECOMMENDED_ACTION_SESSION_PATH, this.childPath(params));
    await this.request(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, databaseName: params.databaseName },
      undefined,
      options
    );
  }

  /** `GET .../advisors/{advisorName}/recommendedActions` */
  async recommendedActionsListByServer(
    params: ServerChildParams & { sessionId?: string },
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    const path = fillPath(P.RECOMMENDED_ACTIONS_PATH, this.childPath(params));
    return this.request(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, sessionId: params.sessionId },
      undefined,
      options
    );
  }

  /** `GET .../recommendedActions/{recommendedActionName}` */
  async recommendedActionsGet(
    params: ServerParams & { advisorName: string; recommendedActionName: string },
    options: RequestOptions = {}
  ): Promise<RecommendationAction> {
    const path = fillPath(P.RECOMMENDED_ACTION_PATH, {
      ...this.serverPath(params),
      advisorName: params.advisorName,
      recommendedActionName: params.recommendedActionName,
    });
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../servers/{serverName}/configurations` */
  async configurationsListByServer(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    const path = fillPath(P.CONFIGURATIONS_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../configurations/{configurationName}` */
  async configurationsGet(params: ServerChildParams, options: RequestOptions = {}): Promise<Configuration> {
    const path = fillPath(P.CONFIGURATION_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT .../configurations/{configurationName}` */
  async configurationsCreateOrUpdate(
    params: ServerChildParams & { body: Configuration },
    options: RequestOptions = {}
  ): Promise<Configuration> {
    const path = fillPath(P.CONFIGURATION_PATH, this.childPath(params));
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../servers/{serverName}/databases` */
  async databasesListByServer(params: ServerParams, options: RequestOptions = {}): Promise<DatabaseListResult> {
    const path = fillPath(P.DATABASES_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE .../databases/{databaseName}` */
  async databasesDelete(params: ServerChildParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(P.DATABASE_PATH, this.childPath(params));
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../databases/{databaseName}` */
  async databasesGet(params: ServerChildParams, options: RequestOptions = {}): Promise<Database> {
    const path = fillPath(P.DATABASE_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT .../databases/{databaseName}` */
  async databasesCreateOrUpdate(
    params: ServerChildParams & { body: Database },
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(P.DATABASE_PATH, this.childPath(params));
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../servers/{serverName}/firewallRules` */
  async firewallRulesListByServer(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<FirewallRuleListResult> {
    const path = fillPath(P.FIREWALL_RULES_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE .../firewallRules/{firewallRuleName}` */
  async firewallRulesDelete(params: ServerChildParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(P.FIREWALL_RULE_PATH, this.childPath(params));
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../firewallRules/{firewallRuleName}` */
  async firewallRulesGet(params: ServerChildParams, options: RequestOptions = {}): Promise<FirewallRule> {
    const path = fillPath(P.FIREWALL_RULE_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT .../firewallRules/{firewallRuleName}` */
  async firewallRulesCreateOrUpdate(
    params: ServerChildParams & { body: FirewallRule },
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    const path = fillPath(P.FIREWALL_RULE_PATH, this.childPath(params));
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../servers/{serverName}/logFiles` */
  async logFilesListByServer(params: ServerParams, options: RequestOptions = {}): Promise<LogFileListResult> {
    const path = fillPath(P.LOG_FILES_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../servers/{serverName}/queryTexts?queryIds=` */
  async queryTextsListByServer(
    params: ServerParams & { queryIds: readonly string[] },
    options: RequestOptions = {}
  ): Promise<QueryTextsResultList> {
    const path = fillPath(P.QUERY_TEXTS_PATH, this.serverPath(params));
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });
    for (const queryId of params.queryIds) {
      url.searchParams.append("queryIds", queryId);
    }
    return this.dispatch<QueryTextsResultList>("GET", url, undefined, options);
  }

  /** `GET .../queryTexts/{queryId}` */
  async queryTextsGet(params: ServerChildParams, options: RequestOptions = {}): Promise<QueryText> {
    const path = fillPath(P.QUERY_TEXT_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../servers/{serverName}/replicas` */
  async replicasListByServer(params: ServerParams, options: RequestOptions = {}): Promise<ServerListResult> {
    const path = fillPath(P.REPLICAS_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `POST .../servers/{serverName}/restart` */
  async serversRestart(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(P.RESTART_PATH, this.serverPath(params));
    await this.request("POST", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../securityAlertPolicies/{securityAlertPolicyName}` */
  async serverSecurityAlertPoliciesGet(
    params: ServerChildParams,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    const path = fillPath(P.SECURITY_ALERT_POLICY_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT .../securityAlertPolicies/{securityAlertPolicyName}` */
  async serverSecurityAlertPoliciesCreateOrUpdate(
    params: ServerChildParams & { body: ServerSecurityAlertPolicy },
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    const path = fillPath(P.SECURITY_ALERT_POLICY_PATH, this.childPath(params));
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../servers/{serverName}/topQueryStatistics` */
  async topQueryStatisticsListByServer(
    params: ServerParams & { body: TopQueryStatisticsInput },
    options: RequestOptions = {}
  ): Promise<TopQueryStatisticsResultList> {
    const path = fillPath(P.TOP_QUERY_STATISTICS_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../topQueryStatistics/{queryStatisticId}` */
  async topQueryStatisticsGet(params: ServerChildParams, options: RequestOptions = {}): Promise<QueryStatistic> {
    const path = fillPath(P.TOP_QUERY_STATISTIC_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules` */
  async virtualNetworkRulesListByServer(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    const path = fillPath(P.VIRTUAL_NETWORK_RULES_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `DELETE .../virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesDelete(params: ServerChildParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(P.VIRTUAL_NETWORK_RULE_PATH, this.childPath(params));
    await this.request("DELETE", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `GET .../virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesGet(params: ServerChildParams, options: RequestOptions = {}): Promise<VirtualNetworkRule> {
    const path = fillPath(P.VIRTUAL_NETWORK_RULE_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  /** `PUT .../virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesCreateOrUpdate(
    params: ServerChildParams & { body: VirtualNetworkRule },
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    const path = fillPath(P.VIRTUAL_NETWORK_RULE_PATH, this.childPath(params));
    return this.request("PUT", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../servers/{serverName}/waitStatistics` */
  async waitStatisticsListByServer(
    params: ServerParams & { body: WaitStatisticsInput },
    options: RequestOptions = {}
  ): Promise<WaitStatisticsResultList> {
    const path = fillPath(P.WAIT_STATISTICS_PATH, this.serverPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, params.body, options);
  }

  /** `GET .../waitStatistics/{waitStatisticsId}` */
  async waitStatisticsGet(params: ServerChildParams, options: RequestOptions = {}): Promise<WaitStatistic> {
    const path = fillPath(P.WAIT_STATISTIC_PATH, this.childPath(params));
    return this.request("GET", path, { "api-version": params.apiVersion ?? this.apiVersion }, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.dispatch<T>(method, this.buildUrl(path, query), body, options);
  }

  private async dispatch<T>(method: string, url: URL, body: unknown, options: RequestOptions): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortError(options.signal);
      }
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortError(options.signal);
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return Math.min(retryAfter, this.maxRetryDelayMs);
    }
    const backoff = this.baseDelayMs * 2 ** attempt;
    return Math.min(backoff, this.maxRetryDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
