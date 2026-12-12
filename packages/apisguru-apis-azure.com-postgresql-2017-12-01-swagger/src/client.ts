/**
 * Zero-dependency TypeScript SDK for the Azure Database for PostgreSQL management API
 * (`apisguru-apis-azure.com-postgresql-2017-12-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (path parameters, query values, headers, JSON bodies, base URLs,
 * access tokens and response payloads) passes through the hardening helpers in
 * `./security` before it can reach the wire.
 */
import {
  assertSafePathTemplate,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizePathParam,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

const P = "/providers/Microsoft.DBforPostgreSQL";
const S = `/subscriptions/{subscriptionId}${P}`;
const G = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${P}`;
const V = `${G}/servers/{serverName}`;

/**
 * One row per operation: `[method name, operationId, HTTP method, path template, argument shape]`.
 *
 * The argument shape drives both path-parameter extraction and which positional
 * argument carries the request body / per-call options:
 * `0` none, `1` body, `2` resource group, `3` location, `4` server params,
 * `5` server params + body, `6` server child, `7` server child + body.
 */
type Row = readonly [string, string, string, string, number];

const ROWS: readonly Row[] = [
  ["listOperations", "Operations_List", "GET", `${P}/operations`, 0],
  ["checkNameAvailability", "CheckNameAvailability_Execute", "POST", `${S}/checkNameAvailability`, 1],
  ["listPerformanceTiers", "LocationBasedPerformanceTier_List", "GET", `${S}/locations/{locationName}/performanceTiers`, 3],
  ["listServers", "Servers_List", "GET", `${S}/servers`, 0],
  ["listByResourceGroup", "Servers_ListByResourceGroup", "GET", `${G}/servers`, 2],
  ["deleteServer", "Servers_Delete", "DELETE", V, 4],
  ["getServer", "Servers_Get", "GET", V, 4],
  ["updateServer", "Servers_Update", "PATCH", V, 5],
  ["createServer", "Servers_Create", "PUT", V, 5],
  ["listReplicas", "Replicas_ListByServer", "GET", `${V}/Replicas`, 4],
  ["listConfigurations", "Configurations_ListByServer", "GET", `${V}/configurations`, 4],
  ["getConfiguration", "Configurations_Get", "GET", `${V}/configurations/{configurationName}`, 6],
  ["updateConfiguration", "Configurations_CreateOrUpdate", "PUT", `${V}/configurations/{configurationName}`, 7],
  ["listDatabases", "Databases_ListByServer", "GET", `${V}/databases`, 4],
  ["deleteDatabase", "Databases_Delete", "DELETE", `${V}/databases/{databaseName}`, 6],
  ["getDatabase", "Databases_Get", "GET", `${V}/databases/{databaseName}`, 6],
  ["createOrUpdateDatabase", "Databases_CreateOrUpdate", "PUT", `${V}/databases/{databaseName}`, 7],
  ["listFirewallRules", "FirewallRules_ListByServer", "GET", `${V}/firewallRules`, 4],
  ["deleteFirewallRule", "FirewallRules_Delete", "DELETE", `${V}/firewallRules/{firewallRuleName}`, 6],
  ["getFirewallRule", "FirewallRules_Get", "GET", `${V}/firewallRules/{firewallRuleName}`, 6],
  ["createOrUpdateFirewallRule", "FirewallRules_CreateOrUpdate", "PUT", `${V}/firewallRules/{firewallRuleName}`, 7],
  ["listLogFiles", "LogFiles_ListByServer", "GET", `${V}/logFiles`, 4],
  ["restartServer", "Servers_Restart", "POST", `${V}/restart`, 4],
  ["getSecurityAlertPolicy", "ServerSecurityAlertPolicies_Get", "GET", `${V}/securityAlertPolicies/{securityAlertPolicyName}`, 6],
  ["createOrUpdateSecurityAlertPolicy", "ServerSecurityAlertPolicies_CreateOrUpdate", "PUT", `${V}/securityAlertPolicies/{securityAlertPolicyName}`, 7],
  ["listVirtualNetworkRules", "VirtualNetworkRules_ListByServer", "GET", `${V}/virtualNetworkRules`, 4],
  ["deleteVirtualNetworkRule", "VirtualNetworkRules_Delete", "DELETE", `${V}/virtualNetworkRules/{virtualNetworkRuleName}`, 6],
  ["getVirtualNetworkRule", "VirtualNetworkRules_Get", "GET", `${V}/virtualNetworkRules/{virtualNetworkRuleName}`, 6],
  ["createOrUpdateVirtualNetworkRule", "VirtualNetworkRules_CreateOrUpdate", "PUT", `${V}/virtualNetworkRules/{virtualNetworkRuleName}`, 7],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([, operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** An error response from the service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** An error response from the service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Resource properties. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource properties including location and tags. */
export interface TrackedResource extends ProxyResource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** The tier of a SKU. */
export type SkuTier = "Basic" | "GeneralPurpose" | "MemoryOptimized";

/** Billing information related properties of a server. */
export interface Sku {
  readonly name?: string;
  readonly tier?: SkuTier;
  readonly capacity?: number;
  readonly size?: string;
  readonly family?: string;
}

/** Enable ssl enforcement or not when connecting to the server. */
export type SslEnforcement = "Enabled" | "Disabled";

/** The version of a server. */
export type ServerVersion = "9.5" | "9.6" | "10" | "10.0" | "10.2" | "11";

/** A state of a server that is visible to the user. */
export type ServerState = "Ready" | "Dropping" | "Disabled";

/** Storage profile properties of a server. */
export interface StorageProfile {
  readonly backupRetentionDays?: number;
  readonly geoRedundantBackup?: "Enabled" | "Disabled";
  readonly storageAutogrow?: "Enabled" | "Disabled";
  readonly storageMB?: number;
}

/** The properties of a server. */
export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly earliestRestoreDate?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly masterServerId?: string;
  readonly replicaCapacity?: number;
  readonly replicationRole?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly userVisibleState?: ServerState;
  readonly version?: ServerVersion;
}

/** Represents a server. */
export interface Server extends TrackedResource {
  readonly sku?: Sku;
  readonly properties?: ServerProperties;
}

/** A list of servers. */
export interface ServerListResult {
  readonly value?: readonly Server[];
}

/** The mode used to create a new server. */
export type CreateMode = "Default" | "PointInTimeRestore" | "GeoRestore" | "Replica";

/** The properties used to create a new server. */
export interface ServerPropertiesForCreate {
  readonly createMode: CreateMode;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly version?: ServerVersion;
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
  readonly tags?: Record<string, string>;
}

/** Parameters allowed to update for a server. */
export interface ServerUpdateParameters {
  readonly properties?: {
    readonly administratorLoginPassword?: string;
    readonly replicationRole?: string;
    readonly sslEnforcement?: SslEnforcement;
    readonly storageProfile?: StorageProfile;
    readonly version?: ServerVersion;
  };
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Request from client to check resource name availability. */
export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

/** Represents a resource name availability. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Service level objectives for a performance tier. */
export interface PerformanceTierServiceLevelObjectives {
  readonly id?: string;
  readonly edition?: string;
  readonly vCore?: number;
  readonly hardwareGeneration?: string;
  readonly maxBackupRetentionDays?: number;
  readonly minBackupRetentionDays?: number;
  readonly maxStorageMB?: number;
  readonly minStorageMB?: number;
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

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** REST API operation definition. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: "NotSpecified" | "user" | "system";
  readonly properties?: Record<string, unknown>;
}

/** A list of resource provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** The properties of a configuration. */
export interface ConfigurationProperties {
  readonly value?: string;
  readonly description?: string;
  readonly defaultValue?: string;
  readonly dataType?: string;
  readonly allowedValues?: string;
  readonly source?: string;
}

/** Represents a configuration. */
export interface Configuration extends ProxyResource {
  readonly properties?: ConfigurationProperties;
}

/** A list of server configurations. */
export interface ConfigurationListResult {
  readonly value?: readonly Configuration[];
}

/** The properties of a database. */
export interface DatabaseProperties {
  readonly charset?: string;
  readonly collation?: string;
}

/** Represents a database. */
export interface Database extends ProxyResource {
  readonly properties?: DatabaseProperties;
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** The properties of a server firewall rule. */
export interface FirewallRuleProperties {
  readonly startIpAddress: string;
  readonly endIpAddress: string;
}

/** Represents a server firewall rule. */
export interface FirewallRule extends ProxyResource {
  readonly properties: FirewallRuleProperties;
}

/** A list of firewall rules. */
export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
}

/** The properties of a log file. */
export interface LogFileProperties {
  readonly sizeInKB?: number;
  readonly createdTime?: string;
  readonly lastModifiedTime?: string;
  readonly type?: string;
  readonly url?: string;
}

/** Represents a log file. */
export interface LogFile extends ProxyResource {
  readonly properties?: LogFileProperties;
}

/** A list of log files. */
export interface LogFileListResult {
  readonly value?: readonly LogFile[];
}

/** The state of a security alert policy. */
export type ServerSecurityAlertPolicyState = "Enabled" | "Disabled";

/** Properties of a security alert policy. */
export interface SecurityAlertPolicyProperties {
  readonly state: ServerSecurityAlertPolicyState;
  readonly disabledAlerts?: readonly string[];
  readonly emailAddresses?: readonly string[];
  readonly emailAccountAdmins?: boolean;
  readonly storageEndpoint?: string;
  readonly storageAccountAccessKey?: string;
  readonly retentionDays?: number;
}

/** A server security alert policy. */
export interface ServerSecurityAlertPolicy extends ProxyResource {
  readonly properties?: SecurityAlertPolicyProperties;
}

/** State of a virtual network rule. */
export type VirtualNetworkRuleState = "Initializing" | "InProgress" | "Ready" | "Deleting" | "Unknown";

/** Properties of a virtual network rule. */
export interface VirtualNetworkRuleProperties {
  readonly virtualNetworkSubnetId: string;
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly state?: VirtualNetworkRuleState;
}

/** A virtual network rule. */
export interface VirtualNetworkRule extends ProxyResource {
  readonly properties?: VirtualNetworkRuleProperties;
}

/** A list of virtual network rules. */
export interface VirtualNetworkRuleListResult {
  readonly value?: readonly VirtualNetworkRule[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one server. */
export interface ServerParams {
  readonly resourceGroupName: string;
  readonly serverName: string;
}

/** Parameters identifying one child resource of a server. */
export interface ServerChildParams extends ServerParams {
  readonly childName: string;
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

/** Error thrown when a call is aborted (caller signal or per-attempt timeout). */
export class AbortError extends Error {
  constructor(message = "Request aborted") {
    super(message);
    this.name = "AbortError";
  }
}

const RETRYABLE = /^(429|50[23]|504)$/;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const isAbort = (error: unknown): boolean => {
  const name = typeof error === "object" && error !== null ? (error as { name?: unknown }).name : undefined;
  return name === "AbortError" || name === "TimeoutError";
};

const abortError = (callerAborted: boolean): AbortError =>
  new AbortError(callerAborted ? "Request aborted by caller" : "Request timed out");

const parseBody = (text: string, ok: boolean, status: number): unknown => {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, redactSecrets(text));
    }
    return redactSecrets(text);
  }
};

type MethodFn = (this: OrchidClient, a?: unknown, b?: unknown, c?: unknown) => Promise<unknown>;

interface CallArgs {
  pathParams: Record<string, PathValue>;
  body: unknown;
  options: RequestOptions;
}

/** Map the positional arguments of one row onto path parameters, body and options. */
function callArgs(shape: number, path: string, a?: unknown, b?: unknown, c?: unknown): CallArgs {
  const options = (shape >= 5 ? c : shape === 0 ? a : b) ?? {};
  let pathParams: Record<string, PathValue> = {};
  if (shape === 2) {
    pathParams = { resourceGroupName: a as string };
  } else if (shape === 3) {
    pathParams = { locationName: a as string };
  } else if (shape >= 4) {
    pathParams = { ...(a as unknown as Record<string, PathValue>) };
    if (shape >= 6) {
      const key = /\{([^}]+)\}$/.exec(path)?.[1];
      if (key !== undefined) {
        pathParams[key] = (a as ServerChildParams).childName;
      }
    }
  }
  const body = shape === 1 ? a : shape === 5 || shape === 7 ? b : undefined;
  return { pathParams, body, options: options as RequestOptions };
}

/**
 * Typed client for the Azure Database for PostgreSQL management API.
 *
 * Every operation is one row of the endpoint table and is dispatched through the
 * single {@link OrchidClient.request} implementation.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const servers = await client.listServers();
 */
export interface OrchidClient {
  listOperations(options?: RequestOptions): Promise<OperationListResult>;
  checkNameAvailability(body: NameAvailabilityRequest, options?: RequestOptions): Promise<NameAvailability>;
  listPerformanceTiers(locationName: string, options?: RequestOptions): Promise<PerformanceTierListResult>;
  listServers(options?: RequestOptions): Promise<ServerListResult>;
  listByResourceGroup(resourceGroupName: string, options?: RequestOptions): Promise<ServerListResult>;
  deleteServer(params: ServerParams, options?: RequestOptions): Promise<void>;
  getServer(params: ServerParams, options?: RequestOptions): Promise<Server>;
  updateServer(params: ServerParams, body: ServerUpdateParameters, options?: RequestOptions): Promise<Server>;
  createServer(params: ServerParams, body: ServerForCreate, options?: RequestOptions): Promise<Server>;
  listReplicas(params: ServerParams, options?: RequestOptions): Promise<ServerListResult>;
  listConfigurations(params: ServerParams, options?: RequestOptions): Promise<ConfigurationListResult>;
  getConfiguration(params: ServerChildParams, options?: RequestOptions): Promise<Configuration>;
  updateConfiguration(params: ServerChildParams, body: Configuration, options?: RequestOptions): Promise<Configuration>;
  listDatabases(params: ServerParams, options?: RequestOptions): Promise<DatabaseListResult>;
  deleteDatabase(params: ServerChildParams, options?: RequestOptions): Promise<void>;
  getDatabase(params: ServerChildParams, options?: RequestOptions): Promise<Database>;
  createOrUpdateDatabase(params: ServerChildParams, body: Database, options?: RequestOptions): Promise<Database>;
  listFirewallRules(params: ServerParams, options?: RequestOptions): Promise<FirewallRuleListResult>;
  deleteFirewallRule(params: ServerChildParams, options?: RequestOptions): Promise<void>;
  getFirewallRule(params: ServerChildParams, options?: RequestOptions): Promise<FirewallRule>;
  createOrUpdateFirewallRule(
    params: ServerChildParams,
    body: FirewallRule,
    options?: RequestOptions
  ): Promise<FirewallRule>;
  listLogFiles(params: ServerParams, options?: RequestOptions): Promise<LogFileListResult>;
  restartServer(params: ServerParams, options?: RequestOptions): Promise<void>;
  getSecurityAlertPolicy(params: ServerChildParams, options?: RequestOptions): Promise<ServerSecurityAlertPolicy>;
  createOrUpdateSecurityAlertPolicy(
    params: ServerChildParams,
    body: ServerSecurityAlertPolicy,
    options?: RequestOptions
  ): Promise<ServerSecurityAlertPolicy>;
  listVirtualNetworkRules(params: ServerParams, options?: RequestOptions): Promise<VirtualNetworkRuleListResult>;
  deleteVirtualNetworkRule(params: ServerChildParams, options?: RequestOptions): Promise<void>;
  getVirtualNetworkRule(params: ServerChildParams, options?: RequestOptions): Promise<VirtualNetworkRule>;
  createOrUpdateVirtualNetworkRule(
    params: ServerChildParams,
    body: VirtualNetworkRule,
    options?: RequestOptions
  ): Promise<VirtualNetworkRule>;
}

export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private tokenInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? "2017-12-01";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? 8_388_608;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * @param pathTemplate - Endpoint template from {@link SDK_ENDPOINTS}.
   * @param pathParams - Values interpolated into `{placeholders}`.
   * @param query - Query parameters appended after validation.
   * @returns The resolved, origin-checked URL.
   */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = parseBaseUrl(this.baseUrl);
    const basePath = base.pathname.replace(/\/+$/, "");
    const resolved = assertSafePathTemplate(pathTemplate).replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (/[{}]/.test(resolved)) {
      throw new Error("Unresolved path parameter");
    }
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? "" : "/"}${resolved}`);
    if (url.origin !== base.origin || !url.pathname.startsWith(basePath)) {
      throw new Error("URL escaped the configured origin (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(String(value)));
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token exactly once per concurrent burst so racing requests
   * cannot trigger parallel OAuth refreshes or leak a half-refreshed token.
   *
   * @returns The bearer token, or `undefined` when the client is anonymous.
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return source;
    }
    let pending = this.tokenInFlight;
    if (pending === null) {
      pending = (async () => await source())();
      this.tokenInFlight = pending;
      const clear = (): void => {
        if (this.tokenInFlight === pending) {
          this.tokenInFlight = null;
        }
      };
      void pending.then(clear, clear);
    }
    return await pending;
  }

  /** Execute one operation with retries, timeouts and hardening. */
  async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, { "api-version": options.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));

    // One token per logical request: retries reuse it instead of refreshing again.
    const token = await this.resolveToken();

    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortError(true);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError("Response body exceeds size limit", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE.test(String(response.status)) || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
      } catch (error) {
        if (options.signal?.aborted || isAbort(error)) {
          throw abortError(options.signal?.aborted === true);
        }
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

for (const [name, , method, path, shape] of ROWS) {
  (OrchidClient.prototype as unknown as Record<string, MethodFn>)[name] = function (
    this: OrchidClient,
    a?: unknown,
    b?: unknown,
    c?: unknown
  ): Promise<unknown> {
    const { pathParams, body, options } = callArgs(shape, path, a, b, c);
    return this.request(method, path, pathParams, body, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
