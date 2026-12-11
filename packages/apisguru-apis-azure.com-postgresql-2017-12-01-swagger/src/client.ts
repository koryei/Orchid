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
  assertSafeInput,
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

const P = "/providers/Microsoft.DBforPostgreSQL";
const S = `/subscriptions/{subscriptionId}${P}`;
const G = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${P}`;
const V = `${G}/servers/{serverName}`;

const op = (method: string, path: string, operationId: string): EndpointSpec => ({ method, path, operationId });

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  op("GET", `${P}/operations`, "Operations_List"),
  op("POST", `${S}/checkNameAvailability`, "CheckNameAvailability_Execute"),
  op("GET", `${S}/locations/{locationName}/performanceTiers`, "LocationBasedPerformanceTier_List"),
  op("GET", `${S}/servers`, "Servers_List"),
  op("GET", `${G}/servers`, "Servers_ListByResourceGroup"),
  op("DELETE", V, "Servers_Delete"),
  op("GET", V, "Servers_Get"),
  op("PATCH", V, "Servers_Update"),
  op("PUT", V, "Servers_Create"),
  op("GET", `${V}/Replicas`, "Replicas_ListByServer"),
  op("GET", `${V}/configurations`, "Configurations_ListByServer"),
  op("GET", `${V}/configurations/{configurationName}`, "Configurations_Get"),
  op("PUT", `${V}/configurations/{configurationName}`, "Configurations_CreateOrUpdate"),
  op("GET", `${V}/databases`, "Databases_ListByServer"),
  op("DELETE", `${V}/databases/{databaseName}`, "Databases_Delete"),
  op("GET", `${V}/databases/{databaseName}`, "Databases_Get"),
  op("PUT", `${V}/databases/{databaseName}`, "Databases_CreateOrUpdate"),
  op("GET", `${V}/firewallRules`, "FirewallRules_ListByServer"),
  op("DELETE", `${V}/firewallRules/{firewallRuleName}`, "FirewallRules_Delete"),
  op("GET", `${V}/firewallRules/{firewallRuleName}`, "FirewallRules_Get"),
  op("PUT", `${V}/firewallRules/{firewallRuleName}`, "FirewallRules_CreateOrUpdate"),
  op("GET", `${V}/logFiles`, "LogFiles_ListByServer"),
  op("POST", `${V}/restart`, "Servers_Restart"),
  op("GET", `${V}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_Get"),
  op("PUT", `${V}/securityAlertPolicies/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_CreateOrUpdate"),
  op("GET", `${V}/virtualNetworkRules`, "VirtualNetworkRules_ListByServer"),
  op("DELETE", `${V}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Delete"),
  op("GET", `${V}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_Get"),
  op("PUT", `${V}/virtualNetworkRules/{virtualNetworkRuleName}`, "VirtualNetworkRules_CreateOrUpdate"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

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

const isAbort = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  typeof (error as { name?: unknown }).name === "string" &&
  ((error as { name: string }).name === "AbortError" || (error as { name: string }).name === "TimeoutError");

function abortError(callerAborted: boolean): AbortError {
  return new AbortError(callerAborted ? "Request aborted by caller" : "Request timed out");
}

function parseBody(text: string, ok: boolean, status: number): unknown {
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
}

/**
 * Typed client for the Azure Database for PostgreSQL management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const servers = await client.listServers();
 */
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

  /** `GET /providers/Microsoft.DBforPostgreSQL/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", `${P}/operations`, {}, undefined, options);
  }

  /** `POST .../checkNameAvailability` — check resource name availability. */
  async checkNameAvailability(
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    return this.request<NameAvailability>("POST", `${S}/checkNameAvailability`, {}, body, options);
  }

  /** `GET .../locations/{locationName}/performanceTiers` — performance tiers at a location. */
  async listPerformanceTiers(locationName: string, options: RequestOptions = {}): Promise<PerformanceTierListResult> {
    return this.request<PerformanceTierListResult>(
      "GET",
      `${S}/locations/{locationName}/performanceTiers`,
      { locationName },
      undefined,
      options
    );
  }

  /** `GET .../providers/Microsoft.DBforPostgreSQL/servers` — all servers in the subscription. */
  async listServers(options: RequestOptions = {}): Promise<ServerListResult> {
    return this.request<ServerListResult>("GET", `${S}/servers`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../servers` — servers in one resource group. */
  async listByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<ServerListResult> {
    return this.request<ServerListResult>("GET", `${G}/servers`, { resourceGroupName }, undefined, options);
  }

  /** `GET .../servers/{serverName}` — information about a server. */
  async getServer(params: ServerParams, options: RequestOptions = {}): Promise<Server> {
    return this.srv<Server>("GET", "", params, undefined, options);
  }

  /** `PUT .../servers/{serverName}` — create or overwrite a server (long running). */
  async createServer(params: ServerParams, body: ServerForCreate, options: RequestOptions = {}): Promise<Server> {
    return this.srv<Server>("PUT", "", params, body, options);
  }

  /** `PATCH .../servers/{serverName}` — update an existing server (long running). */
  async updateServer(
    params: ServerParams,
    body: ServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Server> {
    return this.srv<Server>("PATCH", "", params, body, options);
  }

  /** `DELETE .../servers/{serverName}` — delete a server (long running). */
  async deleteServer(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    await this.srv<unknown>("DELETE", "", params, undefined, options);
  }

  /** `POST .../servers/{serverName}/restart` — restart a server (long running). */
  async restartServer(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    await this.srv<unknown>("POST", "/restart", params, undefined, options);
  }

  /** `GET .../servers/{serverName}/Replicas` — replicas of a server. */
  async listReplicas(params: ServerParams, options: RequestOptions = {}): Promise<ServerListResult> {
    return this.srv<ServerListResult>("GET", "/Replicas", params, undefined, options);
  }

  /** `GET .../servers/{serverName}/configurations` — configurations of a server. */
  async listConfigurations(params: ServerParams, options: RequestOptions = {}): Promise<ConfigurationListResult> {
    return this.srv<ConfigurationListResult>("GET", "/configurations", params, undefined, options);
  }

  /** `GET .../configurations/{configurationName}` — one server configuration. */
  async getConfiguration(params: ServerChildParams, options: RequestOptions = {}): Promise<Configuration> {
    return this.child<Configuration>("GET", "configurations", "configurationName", params, undefined, options);
  }

  /** `PUT .../configurations/{configurationName}` — update a server configuration (long running). */
  async updateConfiguration(
    params: ServerChildParams,
    body: Configuration,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    return this.child<Configuration>("PUT", "configurations", "configurationName", params, body, options);
  }

  /** `GET .../servers/{serverName}/databases` — databases of a server. */
  async listDatabases(params: ServerParams, options: RequestOptions = {}): Promise<DatabaseListResult> {
    return this.srv<DatabaseListResult>("GET", "/databases", params, undefined, options);
  }

  /** `GET .../databases/{databaseName}` — one database. */
  async getDatabase(params: ServerChildParams, options: RequestOptions = {}): Promise<Database> {
    return this.child<Database>("GET", "databases", "databaseName", params, undefined, options);
  }

  /** `PUT .../databases/{databaseName}` — create or update a database (long running). */
  async createOrUpdateDatabase(
    params: ServerChildParams,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.child<Database>("PUT", "databases", "databaseName", params, body, options);
  }

  /** `DELETE .../databases/{databaseName}` — delete a database (long running). */
  async deleteDatabase(params: ServerChildParams, options: RequestOptions = {}): Promise<void> {
    await this.child<unknown>("DELETE", "databases", "databaseName", params, undefined, options);
  }

  /** `GET .../servers/{serverName}/firewallRules` — firewall rules of a server. */
  async listFirewallRules(params: ServerParams, options: RequestOptions = {}): Promise<FirewallRuleListResult> {
    return this.srv<FirewallRuleListResult>("GET", "/firewallRules", params, undefined, options);
  }

  /** `GET .../firewallRules/{firewallRuleName}` — one firewall rule. */
  async getFirewallRule(params: ServerChildParams, options: RequestOptions = {}): Promise<FirewallRule> {
    return this.child<FirewallRule>("GET", "firewallRules", "firewallRuleName", params, undefined, options);
  }

  /** `PUT .../firewallRules/{firewallRuleName}` — create or update a firewall rule (long running). */
  async createOrUpdateFirewallRule(
    params: ServerChildParams,
    body: FirewallRule,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.child<FirewallRule>("PUT", "firewallRules", "firewallRuleName", params, body, options);
  }

  /** `DELETE .../firewallRules/{firewallRuleName}` — delete a firewall rule (long running). */
  async deleteFirewallRule(params: ServerChildParams, options: RequestOptions = {}): Promise<void> {
    await this.child<unknown>("DELETE", "firewallRules", "firewallRuleName", params, undefined, options);
  }

  /** `GET .../servers/{serverName}/logFiles` — log files of a server. */
  async listLogFiles(params: ServerParams, options: RequestOptions = {}): Promise<LogFileListResult> {
    return this.srv<LogFileListResult>("GET", "/logFiles", params, undefined, options);
  }

  /** `GET .../securityAlertPolicies/{securityAlertPolicyName}` — one security alert policy. */
  async getSecurityAlertPolicy(
    params: ServerChildParams,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    return this.child<ServerSecurityAlertPolicy>(
      "GET",
      "securityAlertPolicies",
      "securityAlertPolicyName",
      params,
      undefined,
      options
    );
  }

  /** `PUT .../securityAlertPolicies/{securityAlertPolicyName}` — set a security alert policy (long running). */
  async createOrUpdateSecurityAlertPolicy(
    params: ServerChildParams,
    body: ServerSecurityAlertPolicy,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    return this.child<ServerSecurityAlertPolicy>(
      "PUT",
      "securityAlertPolicies",
      "securityAlertPolicyName",
      params,
      body,
      options
    );
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules` — virtual network rules of a server. */
  async listVirtualNetworkRules(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    return this.srv<VirtualNetworkRuleListResult>("GET", "/virtualNetworkRules", params, undefined, options);
  }

  /** `GET .../virtualNetworkRules/{virtualNetworkRuleName}` — one virtual network rule. */
  async getVirtualNetworkRule(
    params: ServerChildParams,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.child<VirtualNetworkRule>("GET", "virtualNetworkRules", "virtualNetworkRuleName", params, undefined, options);
  }

  /** `PUT .../virtualNetworkRules/{virtualNetworkRuleName}` — create or update a virtual network rule (long running). */
  async createOrUpdateVirtualNetworkRule(
    params: ServerChildParams,
    body: VirtualNetworkRule,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.child<VirtualNetworkRule>("PUT", "virtualNetworkRules", "virtualNetworkRuleName", params, body, options);
  }

  /** `DELETE .../virtualNetworkRules/{virtualNetworkRuleName}` — delete a virtual network rule (long running). */
  async deleteVirtualNetworkRule(params: ServerChildParams, options: RequestOptions = {}): Promise<void> {
    await this.child<unknown>("DELETE", "virtualNetworkRules", "virtualNetworkRuleName", params, undefined, options);
  }

  /** Dispatch an operation on `/servers/{serverName}` (plus an optional suffix). */
  private srv<T>(
    method: string,
    suffix: string,
    params: ServerParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, `${V}${suffix}`, { ...params }, body, options);
  }

  /** Dispatch an operation on a named child resource of a server. */
  private child<T>(
    method: string,
    segment: string,
    name: string,
    params: ServerChildParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, `${V}/${segment}/{${name}}`, { ...params, [name]: params.childName }, body, options);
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

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, { "api-version": options.apiVersion ?? this.apiVersion });
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeInput(body);
      payload = JSON.stringify(sanitizeJsonValue(body));
    }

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
