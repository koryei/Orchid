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

const SUB = "/subscriptions/{subscriptionId}";
const PV = "/providers/Microsoft.DBforMySQL";
const SVC = `${SUB}/resourceGroups/{resourceGroupName}${PV}/servers`;
const SV = `${SVC}/{serverName}`;

/**
 * Compact route table covering 100% of the operations defined in the MySQL
 * management OpenAPI document. Each row is `[method, path, operationId]` and
 * every SDK method addresses a row by index, so each path template and
 * operation id is stored exactly once.
 */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${PV}/operations`, "Operations_List"],
  ["POST", `${SUB}${PV}/checkNameAvailability`, "CheckNameAvailability_Execute"],
  ["GET", `${SUB}${PV}/locations/{locationName}/performanceTiers`, "LocationBasedPerformanceTier_List"],
  [
    "GET",
    `${SUB}${PV}/locations/{locationName}/recommendedActionSessionsAzureAsyncOperation/{operationId}`,
    "LocationBasedRecommendedActionSessionsOperationStatus_Get",
  ],
  [
    "GET",
    `${SUB}${PV}/locations/{locationName}/recommendedActionSessionsOperationResults/{operationId}`,
    "LocationBasedRecommendedActionSessionsResult_List",
  ],
  ["GET", `${SUB}${PV}/servers`, "Servers_List"],
  ["GET", SVC, "Servers_ListByResourceGroup"],
  ["DELETE", SV, "Servers_Delete"],
  ["GET", SV, "Servers_Get"],
  ["PATCH", SV, "Servers_Update"],
  ["PUT", SV, "Servers_Create"],
  ["DELETE", `${SV}/Administrators/activeDirectory`, "ServerAdministrators_Delete"],
  ["GET", `${SV}/Administrators/activeDirectory`, "ServerAdministrators_Get"],
  ["PUT", `${SV}/Administrators/activeDirectory`, "ServerAdministrators_CreateOrUpdate"],
  ["GET", `${SV}/administrators`, "ServerAdministrators_ListByServer"],
  ["GET", `${SV}/advisors`, "Advisors_ListByServer"],
  ["GET", `${SV}/advisors/{advisorName}`, "Advisors_Get"],
  ["POST", `${SV}/advisors/{advisorName}/createRecommendedActionSession`, "CreateRecommendedActionSession"],
  ["GET", `${SV}/advisors/{advisorName}/recommendedActions`, "RecommendedActions_ListByServer"],
  ["GET", `${SV}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`, "RecommendedActions_Get"],
  ["GET", `${SV}/configurations`, "Configurations_ListByServer"],
  ["GET", `${SV}/configurations/{configurationName}`, "Configurations_Get"],
  ["PUT", `${SV}/configurations/{configurationName}`, "Configurations_CreateOrUpdate"],
  ["GET", `${SV}/databases`, "Databases_ListByServer"],
  ["DELETE", `${SV}/databases/{databaseName}`, "Databases_Delete"],
  ["GET", `${SV}/databases/{databaseName}`, "Databases_Get"],
  ["PUT", `${SV}/databases/{databaseName}`, "Databases_CreateOrUpdate"],
  ["GET", `${SV}/firewallRules`, "FirewallRules_ListByServer"],
  ["DELETE", `${SV}/firewallRules/{firewallRuleName}`, "FirewallRules_Delete"],
  ["GET", `${SV}/firewallRules/{firewallRuleName}`, "FirewallRules_Get"],
  ["PUT", `${SV}/firewallRules/{firewallRuleName}`, "FirewallRules_CreateOrUpdate"],
  ["GET", `${SV}/logFiles`, "LogFiles_ListByServer"],
  ["GET", `${SV}/queryTexts`, "QueryTexts_ListByServer"],
  ["GET", `${SV}/queryTexts/{queryId}`, "QueryTexts_Get"],
  ["GET", `${SV}/replicas`, "Replicas_ListByServer"],
  ["POST", `${SV}/restart`, "Servers_Restart"],
  ["GET", `${SV}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_Get"],
  ["PUT", `${SV}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_CreateOrUpdate"],
  ["GET", `${SV}/topQueryStatistics`, "TopQueryStatistics_ListByServer"],
  ["GET", `${SV}/topQueryStatistics/{queryStatisticId}`, "TopQueryStatistics_Get"],
  ["GET", `${SV}/virtualNetworkRules`, "VirtualNetworkRules_ListByServer"],
  ["DELETE", `${SV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Delete"],
  ["GET", `${SV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Get"],
  ["PUT", `${SV}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_CreateOrUpdate"],
  ["GET", `${SV}/waitStatistics`, "WaitStatistics_ListByServer"],
  ["GET", `${SV}/waitStatistics/{waitStatisticsId}`, "WaitStatistics_Get"],
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/**
 * Source of OAuth2 bearer tokens.
 *
 * Returning a fresh token whenever it is called is enough: the client
 * single-flights concurrent refreshes, so a burst of 401 responses triggers at
 * most one source invocation at a time.
 */
export type TokenProvider = () => string | Promise<string>;

/** Constructor options for {@link MySqlClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-12-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Refreshing token source used on 401 and whenever `token` is absent. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504/401 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff sleep in milliseconds (default 2000). */
  maxDelayMs?: number;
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

/** Error thrown when a single attempt exceeds the configured timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-12-01";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

/** Object keys that can mutate a prototype chain when merged or parsed. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a request payload. */
const MAX_PAYLOAD_DEPTH = 64;

/** Maximum number of values walked in a request payload. */
const MAX_PAYLOAD_NODES = 100_000;

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameters shared by every server-scoped operation. */
function scope(subscriptionId: string, resourceGroupName: string, serverName: string): PathParams {
  return { subscriptionId, resourceGroupName, serverName };
}

/** Header names allowed by RFC 7230 `token`. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that would split a header line. */
const HEADER_BREAK = /[\r\n\0]/;

function sanitizeHeaderValue(value: string): string {
  if (HEADER_BREAK.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Percent-decode repeatedly so double/triple encoding cannot smuggle a segment. */
function fullyDecode(key: string, value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Malformed path parameter encoding: ${key}`);
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const decoded = fullyDecode(key, value);
    if (decoded === "." || decoded === ".." || /[\/\\\0\r\n]/.test(decoded)) {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
  });
}

/** Reject prototype-polluting keys, cycles and unbounded nesting in a payload. */
function assertSafePayload(value: unknown): void {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Request payload too large");
    }
    if (item.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Request payload nested too deeply");
    }
    const current = item.value;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const entry of current) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    for (const [key, entry] of Object.entries(current)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden payload key: ${key}`);
      }
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text, (key, value: unknown) => (FORBIDDEN_KEYS.has(key) ? undefined : value));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Parse `Retry-After` as delta-seconds or an HTTP-date into milliseconds. */
function parseRetryAfter(value: string | null): number {
  if (value === null || value.trim().length === 0) {
    return 0;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - Date.now());
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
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
  private token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Remove any known secret from text that may reach a log or an error message. */
  redact(text: string): string {
    const secret = this.token;
    if (secret === undefined || secret.length < 4) {
      return text;
    }
    return text.split(secret).join("[REDACTED]");
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const parsedBase = new URL(base);
    if (parsedBase.username !== "" || parsedBase.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    if (parsedBase.search !== "" || parsedBase.hash !== "") {
      throw new Error("Base URL must not contain a query string or fragment");
    }
    if (path.includes("\\") || path.includes("://")) {
      throw new Error("Absolute or backslash path rejected (SSRF blocked)");
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== parsedBase.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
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

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into one call.
   * Every caller awaiting the same generation shares the same promise, so a
   * burst of 401 responses triggers exactly one `tokenProvider` invocation.
   */
  private currentToken(forceRefresh: boolean): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return Promise.resolve(this.token);
    }
    if (!forceRefresh && this.token !== undefined) {
      return Promise.resolve(this.token);
    }
    if (this.refreshPromise === null) {
      const provider = this.tokenProvider;
      this.refreshPromise = Promise.resolve()
        .then(() => provider())
        .then((token) => {
          this.token = token;
          return token;
        })
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
  }

  /** Exponential backoff honouring a server hint, bounded by `maxDelayMs`. */
  private backoff(attempt: number, retryAfterMs: number): number {
    const exponential = this.baseDelayMs * 2 ** attempt;
    const hinted = retryAfterMs > 0 ? Math.min(retryAfterMs, this.maxDelayMs) : exponential;
    const jitter = Math.floor(Math.random() * (this.baseDelayMs + 1));
    return Math.min(Math.max(hinted, exponential) + jitter, this.maxDelayMs);
  }

  /**
   * Dispatch one route-table row.
   *
   * @param index row of {@link SDK_ENDPOINTS}
   * @param params path template values
   * @param options per-call options
   * @param send query parameters and/or JSON body
   */
  private op<T>(
    index: number,
    params: PathParams,
    options: RequestOptions = {},
    send: { query?: Record<string, QueryValue>; body?: unknown } = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index]!;
    return this.request<T>(endpoint.method, fillPath(endpoint.path, params), { ...send, signal: options.signal });
  }

  /** Row 0 - `GET /providers/Microsoft.DBforMySQL/operations`: all REST API operations. */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.op<OperationListResult>(0, {}, options);
  }

  /** Row 1 - `POST .../checkNameAvailability`: checks whether a resource name is available. */
  checkNameAvailability(
    subscriptionId: string,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    return this.op<NameAvailability>(1, { subscriptionId }, options, { body });
  }

  /** Row 2 - `GET .../locations/{locationName}/performanceTiers`: performance tiers. */
  listPerformanceTiers(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<PerformanceTierListResult> {
    return this.op<PerformanceTierListResult>(2, { subscriptionId, locationName }, options);
  }

  /** Row 3 - `GET .../recommendedActionSessionsAzureAsyncOperation/{operationId}`: status. */
  getRecommendedActionSessionOperationStatus(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<RecommendedActionSessionsOperationStatus> {
    return this.op<RecommendedActionSessionsOperationStatus>(3, { subscriptionId, locationName, operationId }, options);
  }

  /** Row 4 - `GET .../recommendedActionSessionsOperationResults/{operationId}`: results. */
  listRecommendedActionSessionResults(
    subscriptionId: string,
    locationName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    return this.op<RecommendationActionsResultList>(4, { subscriptionId, locationName, operationId }, options);
  }

  /** Row 5 - `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers`. */
  listServers(subscriptionId: string, options: RequestOptions = {}): Promise<ServerListResult> {
    return this.op<ServerListResult>(5, { subscriptionId }, options);
  }

  /** Row 6 - `GET .../resourceGroups/{resourceGroupName}/.../servers`. */
  listServersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    return this.op<ServerListResult>(6, { subscriptionId, resourceGroupName }, options);
  }

  /** Row 7 - `DELETE .../servers/{serverName}`: deletes a server. */
  deleteServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>(7, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 8 - `GET .../servers/{serverName}`: gets information about a server. */
  getServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<Server> {
    return this.op<Server>(8, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 9 - `PATCH .../servers/{serverName}`: updates an existing server. */
  updateServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Server> {
    return this.op<Server>(9, scope(subscriptionId, resourceGroupName, serverName), options, { body });
  }

  /** Row 10 - `PUT .../servers/{serverName}`: creates a server or updates an existing one. */
  createServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerForCreate,
    options: RequestOptions = {}
  ): Promise<Server> {
    return this.op<Server>(10, scope(subscriptionId, resourceGroupName, serverName), options, { body });
  }

  /** Row 11 - `DELETE .../servers/{serverName}/Administrators/activeDirectory`. */
  deleteServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>(11, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 12 - `GET .../servers/{serverName}/Administrators/activeDirectory`. */
  getServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerAdministratorResource> {
    return this.op<ServerAdministratorResource>(12, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 13 - `PUT .../servers/{serverName}/Administrators/activeDirectory`. */
  createOrUpdateServerAdministrator(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerAdministratorResource,
    options: RequestOptions = {}
  ): Promise<ServerAdministratorResource> {
    return this.op<ServerAdministratorResource>(13, scope(subscriptionId, resourceGroupName, serverName), options, {
      body,
    });
  }

  /** Row 14 - `GET .../servers/{serverName}/administrators`. */
  listServerAdministrators(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerAdministratorResourceListResult> {
    return this.op<ServerAdministratorResourceListResult>(
      14,
      scope(subscriptionId, resourceGroupName, serverName),
      options
    );
  }

  /** Row 15 - `GET .../servers/{serverName}/advisors`. */
  listAdvisors(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<AdvisorsResultList> {
    return this.op<AdvisorsResultList>(15, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 16 - `GET .../servers/{serverName}/advisors/{advisorName}`. */
  getAdvisor(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    options: RequestOptions = {}
  ): Promise<Advisor> {
    return this.op<Advisor>(16, { ...scope(subscriptionId, resourceGroupName, serverName), advisorName }, options);
  }

  /** Row 17 - `POST .../advisors/{advisorName}/createRecommendedActionSession`. */
  createRecommendedActionSession(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>(
      17,
      { ...scope(subscriptionId, resourceGroupName, serverName), advisorName },
      options,
      { query: { databaseName } }
    );
  }

  /** Row 18 - `GET .../advisors/{advisorName}/recommendedActions`. */
  listRecommendedActions(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    params: { sessionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<RecommendationActionsResultList> {
    return this.op<RecommendationActionsResultList>(
      18,
      { ...scope(subscriptionId, resourceGroupName, serverName), advisorName },
      options,
      { query: { sessionId: params.sessionId } }
    );
  }

  /** Row 19 - `GET .../advisors/{advisorName}/recommendedActions/{recommendedActionName}`. */
  getRecommendedAction(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    advisorName: string,
    recommendedActionName: string,
    options: RequestOptions = {}
  ): Promise<RecommendationAction> {
    return this.op<RecommendationAction>(
      19,
      { ...scope(subscriptionId, resourceGroupName, serverName), advisorName, recommendedActionName },
      options
    );
  }

  /** Row 20 - `GET .../servers/{serverName}/configurations`. */
  listConfigurations(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    return this.op<ConfigurationListResult>(20, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 21 - `GET .../servers/{serverName}/configurations/{configurationName}`. */
  getConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    return this.op<Configuration>(
      21,
      { ...scope(subscriptionId, resourceGroupName, serverName), configurationName },
      options
    );
  }

  /** Row 22 - `PUT .../servers/{serverName}/configurations/{configurationName}`. */
  createOrUpdateConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    body: Configuration,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    return this.op<Configuration>(
      22,
      { ...scope(subscriptionId, resourceGroupName, serverName), configurationName },
      options,
      { body }
    );
  }

  /** Row 23 - `GET .../servers/{serverName}/databases`. */
  listDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.op<DatabaseListResult>(23, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 24 - `DELETE .../servers/{serverName}/databases/{databaseName}`. */
  deleteDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>(24, { ...scope(subscriptionId, resourceGroupName, serverName), databaseName }, options);
  }

  /** Row 25 - `GET .../servers/{serverName}/databases/{databaseName}`. */
  getDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.op<Database>(25, { ...scope(subscriptionId, resourceGroupName, serverName), databaseName }, options);
  }

  /** Row 26 - `PUT .../servers/{serverName}/databases/{databaseName}`. */
  createOrUpdateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.op<Database>(
      26,
      { ...scope(subscriptionId, resourceGroupName, serverName), databaseName },
      options,
      { body }
    );
  }

  /** Row 27 - `GET .../servers/{serverName}/firewallRules`. */
  listFirewallRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRuleListResult> {
    return this.op<FirewallRuleListResult>(27, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 28 - `DELETE .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  deleteFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>(28, { ...scope(subscriptionId, resourceGroupName, serverName), firewallRuleName }, options);
  }

  /** Row 29 - `GET .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  getFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.op<FirewallRule>(
      29,
      { ...scope(subscriptionId, resourceGroupName, serverName), firewallRuleName },
      options
    );
  }

  /** Row 30 - `PUT .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  createOrUpdateFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    body: FirewallRule,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.op<FirewallRule>(
      30,
      { ...scope(subscriptionId, resourceGroupName, serverName), firewallRuleName },
      options,
      { body }
    );
  }

  /** Row 31 - `GET .../servers/{serverName}/logFiles`. */
  listLogFiles(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<LogFileListResult> {
    return this.op<LogFileListResult>(31, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 32 - `GET .../servers/{serverName}/queryTexts`. */
  listQueryTexts(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryIds: readonly string[],
    options: RequestOptions = {}
  ): Promise<QueryTextsResultList> {
    return this.op<QueryTextsResultList>(32, scope(subscriptionId, resourceGroupName, serverName), options, {
      query: { queryIds },
    });
  }

  /** Row 33 - `GET .../servers/{serverName}/queryTexts/{queryId}`. */
  getQueryText(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryId: string,
    options: RequestOptions = {}
  ): Promise<QueryText> {
    return this.op<QueryText>(33, { ...scope(subscriptionId, resourceGroupName, serverName), queryId }, options);
  }

  /** Row 34 - `GET .../servers/{serverName}/replicas`. */
  listReplicas(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    return this.op<ServerListResult>(34, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 35 - `POST .../servers/{serverName}/restart`: restarts a server. */
  restartServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>(35, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 36 - `GET .../securityAlertPolicies/{securityAlertPolicyName}`. */
  getSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    return this.op<ServerSecurityAlertPolicy>(
      36,
      { ...scope(subscriptionId, resourceGroupName, serverName), securityAlertPolicyName },
      options
    );
  }

  /** Row 37 - `PUT .../securityAlertPolicies/{securityAlertPolicyName}`. */
  createOrUpdateSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    body: ServerSecurityAlertPolicy,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    return this.op<ServerSecurityAlertPolicy>(
      37,
      { ...scope(subscriptionId, resourceGroupName, serverName), securityAlertPolicyName },
      options,
      { body }
    );
  }

  /** Row 38 - `GET .../servers/{serverName}/topQueryStatistics`. */
  listTopQueryStatistics(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: TopQueryStatisticsInput,
    options: RequestOptions = {}
  ): Promise<TopQueryStatisticsResultList> {
    return this.op<TopQueryStatisticsResultList>(38, scope(subscriptionId, resourceGroupName, serverName), options, {
      body,
    });
  }

  /** Row 39 - `GET .../servers/{serverName}/topQueryStatistics/{queryStatisticId}`. */
  getTopQueryStatistic(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    queryStatisticId: string,
    options: RequestOptions = {}
  ): Promise<QueryStatistic> {
    return this.op<QueryStatistic>(
      39,
      { ...scope(subscriptionId, resourceGroupName, serverName), queryStatisticId },
      options
    );
  }

  /** Row 40 - `GET .../servers/{serverName}/virtualNetworkRules`. */
  listVirtualNetworkRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    return this.op<VirtualNetworkRuleListResult>(40, scope(subscriptionId, resourceGroupName, serverName), options);
  }

  /** Row 41 - `DELETE .../virtualNetworkRules/{virtualNetworkRuleName}`. */
  deleteVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op<void>(
      41,
      { ...scope(subscriptionId, resourceGroupName, serverName), virtualNetworkRuleName },
      options
    );
  }

  /** Row 42 - `GET .../virtualNetworkRules/{virtualNetworkRuleName}`. */
  getVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.op<VirtualNetworkRule>(
      42,
      { ...scope(subscriptionId, resourceGroupName, serverName), virtualNetworkRuleName },
      options
    );
  }

  /** Row 43 - `PUT .../virtualNetworkRules/{virtualNetworkRuleName}`. */
  createOrUpdateVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    body: VirtualNetworkRule,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.op<VirtualNetworkRule>(
      43,
      { ...scope(subscriptionId, resourceGroupName, serverName), virtualNetworkRuleName },
      options,
      { body }
    );
  }

  /** Row 44 - `GET .../servers/{serverName}/waitStatistics`. */
  listWaitStatistics(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: WaitStatisticsInput,
    options: RequestOptions = {}
  ): Promise<WaitStatisticsResultList> {
    return this.op<WaitStatisticsResultList>(44, scope(subscriptionId, resourceGroupName, serverName), options, {
      body,
    });
  }

  /** Row 45 - `GET .../servers/{serverName}/waitStatistics/{waitStatisticsId}`. */
  getWaitStatistic(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    waitStatisticsId: string,
    options: RequestOptions = {}
  ): Promise<WaitStatistic> {
    return this.op<WaitStatistic>(
      45,
      { ...scope(subscriptionId, resourceGroupName, serverName), waitStatisticsId },
      options
    );
  }

  private async request<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(options.signal)) {
        throw new DOMException("The operation was aborted", "AbortError");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const retry = attempt < this.maxRetries;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.currentToken(false);
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && retry) {
          await this.currentToken(true);
          continue;
        }
        if (retry && RETRYABLE_STATUS.includes(response.status)) {
          await sleep(this.backoff(attempt, parseRetryAfter(response.headers.get("Retry-After"))));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (timedOut) {
          if (!retry) {
            throw new TimeoutError(this.timeoutMs);
          }
          await sleep(this.backoff(attempt, 0));
          continue;
        }
        if (isAbortError(error) || controller.signal.aborted) {
          throw error;
        }
        if (!retry) {
          throw error;
        }
        await sleep(this.backoff(attempt, 0));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new MySqlClient(options)`. */
export function createClient(options: ClientOptions = {}): MySqlClient {
  return new MySqlClient(options);
}
