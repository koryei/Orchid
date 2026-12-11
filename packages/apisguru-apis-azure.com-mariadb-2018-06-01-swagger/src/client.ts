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

/** Union of every parameter accepted by any operation of this SDK. */
export interface Params extends Partial<ServerChildParams> {
  locationName?: string;
  operationId?: string;
  queryIds?: readonly string[];
  sessionId?: string;
  databaseName?: string;
  body?: unknown;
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
const FIXED_PARAMS = "subscriptionId,resourceGroupName,serverName,locationName,operationId";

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
      if (!UNSAFE_KEYS.has(key)) {
        out[key] = sanitizeJson(entry, depth + 1);
      }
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
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Interpolate every templated segment of a path template. */
function fillPath(template: string, values: Params): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const record = values as unknown as Record<string, unknown>;
    const raw = record[key] ?? (FIXED_PARAMS.includes(key) ? undefined : values.resourceName);
    if (typeof raw !== "string") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(raw, key);
  });
}

/** `Servers_ListByResourceGroup` -> `serversListByResourceGroup`. */
function methodName(operationId: string): string {
  return operationId
    .split("_")
    .map((part, index) => {
      const head = part.charAt(0);
      return (index === 0 ? head.toLowerCase() : head.toUpperCase()) + part.slice(1);
    })
    .join("");
}

/** Every operation of the OpenAPI document as `[method, path, operationId]`. */
const OPS = [
  ["GET", P.OPERATIONS_PATH, "Operations_List"],
  ["POST", P.CHECK_NAME_AVAILABILITY_PATH, "CheckNameAvailability_Execute"],
  ["GET", P.PERFORMANCE_TIERS_PATH, "LocationBasedPerformanceTier_List"],
  ["GET", P.RECOMMENDED_ACTION_SESSION_STATUS_PATH, "LocationBasedRecommendedActionSessionsOperationStatus_Get"],
  ["GET", P.RECOMMENDED_ACTION_SESSION_RESULT_PATH, "LocationBasedRecommendedActionSessionsResult_List"],
  ["GET", P.SERVERS_SUBSCRIPTION_PATH, "Servers_List"],
  ["GET", P.SERVERS_RESOURCE_GROUP_PATH, "Servers_ListByResourceGroup"],
  ["DELETE", P.SERVER_PATH, "Servers_Delete"],
  ["GET", P.SERVER_PATH, "Servers_Get"],
  ["PATCH", P.SERVER_PATH, "Servers_Update"],
  ["PUT", P.SERVER_PATH, "Servers_Create"],
  ["GET", P.ADVISORS_PATH, "Advisors_ListByServer"],
  ["GET", P.ADVISOR_PATH, "Advisors_Get"],
  ["POST", P.RECOMMENDED_ACTION_SESSION_PATH, "CreateRecommendedActionSession"],
  ["GET", P.RECOMMENDED_ACTIONS_PATH, "RecommendedActions_ListByServer"],
  ["GET", P.RECOMMENDED_ACTION_PATH, "RecommendedActions_Get"],
  ["GET", P.CONFIGURATIONS_PATH, "Configurations_ListByServer"],
  ["GET", P.CONFIGURATION_PATH, "Configurations_Get"],
  ["PUT", P.CONFIGURATION_PATH, "Configurations_CreateOrUpdate"],
  ["GET", P.DATABASES_PATH, "Databases_ListByServer"],
  ["DELETE", P.DATABASE_PATH, "Databases_Delete"],
  ["GET", P.DATABASE_PATH, "Databases_Get"],
  ["PUT", P.DATABASE_PATH, "Databases_CreateOrUpdate"],
  ["GET", P.FIREWALL_RULES_PATH, "FirewallRules_ListByServer"],
  ["DELETE", P.FIREWALL_RULE_PATH, "FirewallRules_Delete"],
  ["GET", P.FIREWALL_RULE_PATH, "FirewallRules_Get"],
  ["PUT", P.FIREWALL_RULE_PATH, "FirewallRules_CreateOrUpdate"],
  ["GET", P.LOG_FILES_PATH, "LogFiles_ListByServer"],
  ["GET", P.QUERY_TEXTS_PATH, "QueryTexts_ListByServer"],
  ["GET", P.QUERY_TEXT_PATH, "QueryTexts_Get"],
  ["GET", P.REPLICAS_PATH, "Replicas_ListByServer"],
  ["POST", P.RESTART_PATH, "Servers_Restart"],
  ["GET", P.SECURITY_ALERT_POLICY_PATH, "ServerSecurityAlertPolicies_Get"],
  ["PUT", P.SECURITY_ALERT_POLICY_PATH, "ServerSecurityAlertPolicies_CreateOrUpdate"],
  ["GET", P.TOP_QUERY_STATISTICS_PATH, "TopQueryStatistics_ListByServer"],
  ["GET", P.TOP_QUERY_STATISTIC_PATH, "TopQueryStatistics_Get"],
  ["GET", P.VIRTUAL_NETWORK_RULES_PATH, "VirtualNetworkRules_ListByServer"],
  ["DELETE", P.VIRTUAL_NETWORK_RULE_PATH, "VirtualNetworkRules_Delete"],
  ["GET", P.VIRTUAL_NETWORK_RULE_PATH, "VirtualNetworkRules_Get"],
  ["PUT", P.VIRTUAL_NETWORK_RULE_PATH, "VirtualNetworkRules_CreateOrUpdate"],
  ["GET", P.WAIT_STATISTICS_PATH, "WaitStatistics_ListByServer"],
  ["GET", P.WAIT_STATISTIC_PATH, "WaitStatistics_Get"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map((op) => ({
  method: op[0],
  path: op[1],
  operationId: op[2],
}));

/**
 * Typed client for the Azure Database for MariaDB management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const servers = await client.serversList({ subscriptionId: "sub" });
 */
export interface OrchidClient {
  operationsList(params?: Params, options?: RequestOptions): Promise<OperationListResult>;
  checkNameAvailabilityExecute(params?: Params, options?: RequestOptions): Promise<NameAvailability>;
  locationBasedPerformanceTierList(params?: Params, options?: RequestOptions): Promise<PerformanceTierListResult>;
  locationBasedRecommendedActionSessionsOperationStatusGet(
    params?: Params,
    options?: RequestOptions
  ): Promise<RecommendedActionSessionsOperationStatus>;
  locationBasedRecommendedActionSessionsResultList(
    params?: Params,
    options?: RequestOptions
  ): Promise<RecommendationActionsResultList>;
  serversList(params?: Params, options?: RequestOptions): Promise<ServerListResult>;
  serversListByResourceGroup(params?: Params, options?: RequestOptions): Promise<ServerListResult>;
  serversDelete(params?: Params, options?: RequestOptions): Promise<void>;
  serversGet(params?: Params, options?: RequestOptions): Promise<Server>;
  serversUpdate(params?: Params, options?: RequestOptions): Promise<Server>;
  serversCreate(params?: Params, options?: RequestOptions): Promise<Server>;
  advisorsListByServer(params?: Params, options?: RequestOptions): Promise<AdvisorsResultList>;
  advisorsGet(params?: Params, options?: RequestOptions): Promise<Advisor>;
  createRecommendedActionSession(params?: Params, options?: RequestOptions): Promise<void>;
  recommendedActionsListByServer(params?: Params, options?: RequestOptions): Promise<RecommendationActionsResultList>;
  recommendedActionsGet(params?: Params, options?: RequestOptions): Promise<RecommendationAction>;
  configurationsListByServer(params?: Params, options?: RequestOptions): Promise<ConfigurationListResult>;
  configurationsGet(params?: Params, options?: RequestOptions): Promise<Configuration>;
  configurationsCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<Configuration>;
  databasesListByServer(params?: Params, options?: RequestOptions): Promise<DatabaseListResult>;
  databasesDelete(params?: Params, options?: RequestOptions): Promise<void>;
  databasesGet(params?: Params, options?: RequestOptions): Promise<Database>;
  databasesCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<Database>;
  firewallRulesListByServer(params?: Params, options?: RequestOptions): Promise<FirewallRuleListResult>;
  firewallRulesDelete(params?: Params, options?: RequestOptions): Promise<void>;
  firewallRulesGet(params?: Params, options?: RequestOptions): Promise<FirewallRule>;
  firewallRulesCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<FirewallRule>;
  logFilesListByServer(params?: Params, options?: RequestOptions): Promise<LogFileListResult>;
  queryTextsListByServer(params?: Params, options?: RequestOptions): Promise<QueryTextsResultList>;
  queryTextsGet(params?: Params, options?: RequestOptions): Promise<QueryText>;
  replicasListByServer(params?: Params, options?: RequestOptions): Promise<ServerListResult>;
  serversRestart(params?: Params, options?: RequestOptions): Promise<void>;
  serverSecurityAlertPoliciesGet(params?: Params, options?: RequestOptions): Promise<ServerSecurityAlertPolicy>;
  serverSecurityAlertPoliciesCreateOrUpdate(
    params?: Params,
    options?: RequestOptions
  ): Promise<ServerSecurityAlertPolicy>;
  topQueryStatisticsListByServer(params?: Params, options?: RequestOptions): Promise<TopQueryStatisticsResultList>;
  topQueryStatisticsGet(params?: Params, options?: RequestOptions): Promise<QueryStatistic>;
  virtualNetworkRulesListByServer(params?: Params, options?: RequestOptions): Promise<VirtualNetworkRuleListResult>;
  virtualNetworkRulesDelete(params?: Params, options?: RequestOptions): Promise<void>;
  virtualNetworkRulesGet(params?: Params, options?: RequestOptions): Promise<VirtualNetworkRule>;
  virtualNetworkRulesCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<VirtualNetworkRule>;
  waitStatisticsListByServer(params?: Params, options?: RequestOptions): Promise<WaitStatisticsResultList>;
  waitStatisticsGet(params?: Params, options?: RequestOptions): Promise<WaitStatistic>;
}

/** Table-driven client: one shared request pipeline for every operation. */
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** Execute one table row: interpolate, add query parameters, dispatch. */
  send<T>(
    method: string,
    path: string,
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(path, params), {
      "api-version": params.apiVersion ?? this.apiVersion,
    });
    for (const queryId of params.queryIds ?? []) {
      url.searchParams.append("queryIds", queryId);
    }
    if (params.sessionId !== undefined) {
      url.searchParams.set("sessionId", params.sessionId);
    }
    if (params.databaseName !== undefined) {
      url.searchParams.set("databaseName", params.databaseName);
    }
    return this.dispatch<T>(method, url, params.body, options);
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
        const parsed = parseBody(await response.text(), response.ok);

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
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryDelayMs);
  }
}

const prototype = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const op of OPS) {
  prototype[methodName(op[2])] = function (
    this: OrchidClient,
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(op[0], op[1], params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
