/**
 * Zero-dependency TypeScript SDK for the Azure Database for PostgreSQL
 * management API (`2017-12-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.DBforPostgreSQL/operations";
const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL";
const SERVER_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers";
const SERVER_PATH = `${SERVER_ROOT}/{serverName}`;

const PATHS = {
  operations: OPERATIONS_PATH,
  checkNameAvailability: `${SUBSCRIPTION_ROOT}/checkNameAvailability`,
  performanceTiers: `${SUBSCRIPTION_ROOT}/locations/{locationName}/performanceTiers`,
  servers: `${SUBSCRIPTION_ROOT}/servers`,
  serversByResourceGroup: SERVER_ROOT,
  server: SERVER_PATH,
  activeDirectoryAdministrator: `${SERVER_PATH}/Administrators/activeDirectory`,
  replicas: `${SERVER_PATH}/Replicas`,
  administrators: `${SERVER_PATH}/administrators`,
  configurations: `${SERVER_PATH}/configurations`,
  configuration: `${SERVER_PATH}/configurations/{configurationName}`,
  databases: `${SERVER_PATH}/databases`,
  database: `${SERVER_PATH}/databases/{databaseName}`,
  firewallRules: `${SERVER_PATH}/firewallRules`,
  firewallRule: `${SERVER_PATH}/firewallRules/{firewallRuleName}`,
  logFiles: `${SERVER_PATH}/logFiles`,
  restart: `${SERVER_PATH}/restart`,
  securityAlertPolicies: `${SERVER_PATH}/securityAlertPolicies/{securityAlertPolicyName}`,
  virtualNetworkRules: `${SERVER_PATH}/virtualNetworkRules`,
  virtualNetworkRule: `${SERVER_PATH}/virtualNetworkRules/{virtualNetworkRuleName}`,
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATHS.operations, operationId: "Operations_List" },
  { method: "POST", path: PATHS.checkNameAvailability, operationId: "CheckNameAvailability_Execute" },
  { method: "GET", path: PATHS.performanceTiers, operationId: "LocationBasedPerformanceTier_List" },
  { method: "GET", path: PATHS.servers, operationId: "Servers_List" },
  { method: "GET", path: PATHS.serversByResourceGroup, operationId: "Servers_ListByResourceGroup" },
  { method: "DELETE", path: PATHS.server, operationId: "Servers_Delete" },
  { method: "GET", path: PATHS.server, operationId: "Servers_Get" },
  { method: "PATCH", path: PATHS.server, operationId: "Servers_Update" },
  { method: "PUT", path: PATHS.server, operationId: "Servers_Create" },
  { method: "DELETE", path: PATHS.activeDirectoryAdministrator, operationId: "ServerAdministrators_Delete" },
  { method: "GET", path: PATHS.activeDirectoryAdministrator, operationId: "ServerAdministrators_Get" },
  { method: "PUT", path: PATHS.activeDirectoryAdministrator, operationId: "ServerAdministrators_CreateOrUpdate" },
  { method: "GET", path: PATHS.replicas, operationId: "Replicas_ListByServer" },
  { method: "GET", path: PATHS.administrators, operationId: "ServerAdministrators_ListByServer" },
  { method: "GET", path: PATHS.configurations, operationId: "Configurations_ListByServer" },
  { method: "GET", path: PATHS.configuration, operationId: "Configurations_Get" },
  { method: "PUT", path: PATHS.configuration, operationId: "Configurations_CreateOrUpdate" },
  { method: "GET", path: PATHS.databases, operationId: "Databases_ListByServer" },
  { method: "DELETE", path: PATHS.database, operationId: "Databases_Delete" },
  { method: "GET", path: PATHS.database, operationId: "Databases_Get" },
  { method: "PUT", path: PATHS.database, operationId: "Databases_CreateOrUpdate" },
  { method: "GET", path: PATHS.firewallRules, operationId: "FirewallRules_ListByServer" },
  { method: "DELETE", path: PATHS.firewallRule, operationId: "FirewallRules_Delete" },
  { method: "GET", path: PATHS.firewallRule, operationId: "FirewallRules_Get" },
  { method: "PUT", path: PATHS.firewallRule, operationId: "FirewallRules_CreateOrUpdate" },
  { method: "GET", path: PATHS.logFiles, operationId: "LogFiles_ListByServer" },
  { method: "POST", path: PATHS.restart, operationId: "Servers_Restart" },
  { method: "GET", path: PATHS.securityAlertPolicies, operationId: "ServerSecurityAlertPolicies_Get" },
  { method: "PUT", path: PATHS.securityAlertPolicies, operationId: "ServerSecurityAlertPolicies_CreateOrUpdate" },
  { method: "GET", path: PATHS.virtualNetworkRules, operationId: "VirtualNetworkRules_ListByServer" },
  { method: "DELETE", path: PATHS.virtualNetworkRule, operationId: "VirtualNetworkRules_Delete" },
  { method: "GET", path: PATHS.virtualNetworkRule, operationId: "VirtualNetworkRules_Get" },
  { method: "PUT", path: PATHS.virtualNetworkRule, operationId: "VirtualNetworkRules_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string>;

/** Scope of a subscription-wide operation; `subscriptionId` may come from the client. */
export interface SubscriptionScope {
  subscriptionId?: string;
}

/** Scope of a resource-group operation. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Scope of a server operation. */
export interface ServerScope extends ResourceGroupScope {
  serverName: string;
}

/** Scope of a configuration operation. */
export interface ConfigurationScope extends ServerScope {
  configurationName: string;
}

/** Scope of a database operation. */
export interface DatabaseScope extends ServerScope {
  databaseName: string;
}

/** Scope of a firewall rule operation. */
export interface FirewallRuleScope extends ServerScope {
  firewallRuleName: string;
}

/** Scope of a virtual network rule operation. */
export interface VirtualNetworkRuleScope extends ServerScope {
  virtualNetworkRuleName: string;
}

/** Scope of a security alert policy operation. */
export interface SecurityAlertPolicyScope extends ServerScope {
  securityAlertPolicyName: string;
}

/** Billing information for a server. */
export interface Sku {
  name?: string;
  tier?: "Basic" | "GeneralPurpose" | "MemoryOptimized";
  capacity?: number;
  size?: string;
  family?: string;
}

/** Storage profile of a server. */
export interface StorageProfile {
  storageMB?: number;
  backupRetentionDays?: number;
  geoRedundantBackup?: "Enabled" | "Disabled";
  storageAutogrow?: "Enabled" | "Disabled";
}

/** Supported PostgreSQL engine versions. */
export type ServerVersion = "9.5" | "9.6" | "10" | "10.0" | "10.2" | "11";

/** SSL enforcement toggle. */
export type SslEnforcement = "Enabled" | "Disabled";

/** Server creation modes. */
export type CreateMode = "Default" | "PointInTimeRestore" | "GeoRestore" | "Replica";

/** Properties used to create a server. */
export interface ServerPropertiesForCreate {
  createMode: CreateMode;
  version?: ServerVersion;
  sslEnforcement?: SslEnforcement;
  storageProfile?: StorageProfile;
  administratorLogin?: string;
  administratorLoginPassword?: string;
  sourceServerId?: string;
  restorePointInTime?: string;
}

/** Payload of `PUT .../servers/{serverName}`. */
export interface ServerForCreate {
  location: string;
  properties: ServerPropertiesForCreate;
  sku?: Sku;
  tags?: Record<string, string>;
}

/** Mutable server properties. */
export interface ServerUpdateProperties {
  administratorLoginPassword?: string;
  replicationRole?: string;
  sslEnforcement?: SslEnforcement;
  storageProfile?: StorageProfile;
  version?: ServerVersion;
}

/** Payload of `PATCH .../servers/{serverName}`. */
export interface ServerUpdateParameters {
  sku?: Sku;
  tags?: Record<string, string>;
  properties?: ServerUpdateProperties;
}

/** Payload of `PUT .../configurations/{configurationName}`. */
export interface ConfigurationInput {
  properties?: {
    value?: string;
    source?: string;
  };
}

/** Payload of `PUT .../databases/{databaseName}`. */
export interface DatabaseInput {
  properties?: {
    charset?: string;
    collation?: string;
  };
}

/** Payload of `PUT .../firewallRules/{firewallRuleName}`. */
export interface FirewallRuleInput {
  properties: {
    startIpAddress: string;
    endIpAddress: string;
  };
}

/** Payload of `PUT .../virtualNetworkRules/{virtualNetworkRuleName}`. */
export interface VirtualNetworkRuleInput {
  properties: {
    virtualNetworkSubnetId: string;
    ignoreMissingVnetServiceEndpoint?: boolean;
  };
}

/** Payload of `PUT .../securityAlertPolicies/{securityAlertPolicyName}`. */
export interface SecurityAlertPolicyInput {
  properties: {
    state: "Enabled" | "Disabled";
    disabledAlerts?: string[];
    emailAccountAdmins?: boolean;
    emailAddresses?: string[];
    retentionDays?: number;
    storageAccountAccessKey?: string;
    storageEndpoint?: string;
  };
}

/** Payload of `PUT .../Administrators/activeDirectory`. */
export interface ServerAdministratorInput {
  properties: {
    administratorType: "ActiveDirectory";
    login: string;
    sid: string;
    tenantId: string;
  };
}

/** Payload of `POST .../checkNameAvailability`. */
export interface NameAvailabilityRequest {
  name: string;
  type?: string;
}

/** Generic Azure resource envelope. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  sku?: Sku;
  identity?: {
    principalId?: string;
    tenantId?: string;
    type?: string;
  };
  properties?: Record<string, unknown>;
}

/** Generic Azure list envelope. */
export interface ListResult<T> {
  value?: T[];
  nextLink?: string;
}

/** A REST API operation definition. */
export interface Operation {
  name?: string;
  origin?: string;
  display?: {
    provider?: string;
    resource?: string;
    operation?: string;
    description?: string;
  };
  properties?: Record<string, unknown>;
}

/** Result of a name availability probe. */
export interface NameAvailability {
  nameAvailable?: boolean;
  message?: string;
  reason?: string;
}

/** A service level objective of a performance tier. */
export interface PerformanceTierServiceLevelObjective {
  id?: string;
  edition?: string;
  hardwareGeneration?: string;
  vCore?: number;
  minStorageMB?: number;
  maxStorageMB?: number;
  minBackupRetentionDays?: number;
  maxBackupRetentionDays?: number;
}

/** A performance tier available at a location. */
export interface PerformanceTier {
  id?: string;
  serviceLevelObjectives?: PerformanceTierServiceLevelObjective[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription used when a path parameter is not supplied per call. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** `api-version` query parameter (default `2017-12-01-preview`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Database for PostgreSQL management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const servers = await client.serversList({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand `{name}` path placeholders with percent-encoded values. */
  private expand(path: string, params: PathParams): string {
    const expanded = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    if (expanded.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    return expanded;
  }

  private subscription(params: SubscriptionScope): string {
    const value = params.subscriptionId || this.subscriptionId;
    if (!value) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return value;
  }

  /** `GET /providers/Microsoft.DBforPostgreSQL/operations` */
  async operationsList(options: RequestOptions = {}): Promise<ListResult<Operation>> {
    return this.call<ListResult<Operation>>("GET", PATHS.operations, {}, options);
  }

  /** `POST .../checkNameAvailability` */
  async checkNameAvailabilityExecute(
    params: SubscriptionScope,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    return this.call<NameAvailability>(
      "POST",
      PATHS.checkNameAvailability,
      { subscriptionId: this.subscription(params) },
      options,
      {},
      body
    );
  }

  /** `GET .../locations/{locationName}/performanceTiers` */
  async locationBasedPerformanceTierList(
    params: SubscriptionScope & { locationName: string },
    options: RequestOptions = {}
  ): Promise<ListResult<PerformanceTier>> {
    return this.call<ListResult<PerformanceTier>>(
      "GET",
      PATHS.performanceTiers,
      { subscriptionId: this.subscription(params), locationName: params.locationName },
      options
    );
  }

  /** `GET .../servers` */
  async serversList(params: SubscriptionScope, options: RequestOptions = {}): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>(
      "GET",
      PATHS.servers,
      { subscriptionId: this.subscription(params) },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers` */
  async serversListByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>(
      "GET",
      PATHS.serversByResourceGroup,
      { subscriptionId: this.subscription(params), resourceGroupName: params.resourceGroupName },
      options
    );
  }

  /** `GET .../servers/{serverName}` */
  async serversGet(params: ServerScope, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>("GET", PATHS.server, this.serverParams(params), options);
  }

  /** `PUT .../servers/{serverName}` */
  async serversCreate(
    params: ServerScope,
    body: ServerForCreate,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>("PUT", PATHS.server, this.serverParams(params), options, {}, body);
  }

  /** `PATCH .../servers/{serverName}` */
  async serversUpdate(
    params: ServerScope,
    body: ServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>("PATCH", PATHS.server, this.serverParams(params), options, {}, body);
  }

  /** `DELETE .../servers/{serverName}` */
  async serversDelete(params: ServerScope, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>("DELETE", PATHS.server, this.serverParams(params), options);
  }

  /** `POST .../servers/{serverName}/restart` */
  async serversRestart(params: ServerScope, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>("POST", PATHS.restart, this.serverParams(params), options);
  }

  /** `GET .../servers/{serverName}/administrators` */
  async serverAdministratorsListByServer(
    params: ServerScope,
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>("GET", PATHS.administrators, this.serverParams(params), options);
  }

  /** `GET .../servers/{serverName}/Administrators/activeDirectory` */
  async serverAdministratorsGet(params: ServerScope, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      PATHS.activeDirectoryAdministrator,
      this.serverParams(params),
      options
    );
  }

  /** `PUT .../servers/{serverName}/Administrators/activeDirectory` */
  async serverAdministratorsCreateOrUpdate(
    params: ServerScope,
    body: ServerAdministratorInput,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "PUT",
      PATHS.activeDirectoryAdministrator,
      this.serverParams(params),
      options,
      {},
      body
    );
  }

  /** `DELETE .../servers/{serverName}/Administrators/activeDirectory` */
  async serverAdministratorsDelete(params: ServerScope, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      PATHS.activeDirectoryAdministrator,
      this.serverParams(params),
      options
    );
  }

  /** `GET .../servers/{serverName}/Replicas` */
  async replicasListByServer(params: ServerScope, options: RequestOptions = {}): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>("GET", PATHS.replicas, this.serverParams(params), options);
  }

  /** `GET .../servers/{serverName}/configurations` */
  async configurationsListByServer(
    params: ServerScope,
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>("GET", PATHS.configurations, this.serverParams(params), options);
  }

  /** `GET .../servers/{serverName}/configurations/{configurationName}` */
  async configurationsGet(params: ConfigurationScope, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      PATHS.configuration,
      { ...this.serverParams(params), configurationName: params.configurationName },
      options
    );
  }

  /** `PUT .../servers/{serverName}/configurations/{configurationName}` */
  async configurationsCreateOrUpdate(
    params: ConfigurationScope,
    body: ConfigurationInput,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "PUT",
      PATHS.configuration,
      { ...this.serverParams(params), configurationName: params.configurationName },
      options,
      {},
      body
    );
  }

  /** `GET .../servers/{serverName}/databases` */
  async databasesListByServer(params: ServerScope, options: RequestOptions = {}): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>("GET", PATHS.databases, this.serverParams(params), options);
  }

  /** `GET .../servers/{serverName}/databases/{databaseName}` */
  async databasesGet(params: DatabaseScope, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      PATHS.database,
      { ...this.serverParams(params), databaseName: params.databaseName },
      options
    );
  }

  /** `PUT .../servers/{serverName}/databases/{databaseName}` */
  async databasesCreateOrUpdate(
    params: DatabaseScope,
    body: DatabaseInput,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "PUT",
      PATHS.database,
      { ...this.serverParams(params), databaseName: params.databaseName },
      options,
      {},
      body
    );
  }

  /** `DELETE .../servers/{serverName}/databases/{databaseName}` */
  async databasesDelete(params: DatabaseScope, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      PATHS.database,
      { ...this.serverParams(params), databaseName: params.databaseName },
      options
    );
  }

  /** `GET .../servers/{serverName}/firewallRules` */
  async firewallRulesListByServer(
    params: ServerScope,
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>("GET", PATHS.firewallRules, this.serverParams(params), options);
  }

  /** `GET .../servers/{serverName}/firewallRules/{firewallRuleName}` */
  async firewallRulesGet(params: FirewallRuleScope, options: RequestOptions = {}): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      PATHS.firewallRule,
      { ...this.serverParams(params), firewallRuleName: params.firewallRuleName },
      options
    );
  }

  /** `PUT .../servers/{serverName}/firewallRules/{firewallRuleName}` */
  async firewallRulesCreateOrUpdate(
    params: FirewallRuleScope,
    body: FirewallRuleInput,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "PUT",
      PATHS.firewallRule,
      { ...this.serverParams(params), firewallRuleName: params.firewallRuleName },
      options,
      {},
      body
    );
  }

  /** `DELETE .../servers/{serverName}/firewallRules/{firewallRuleName}` */
  async firewallRulesDelete(params: FirewallRuleScope, options: RequestOptions = {}): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      PATHS.firewallRule,
      { ...this.serverParams(params), firewallRuleName: params.firewallRuleName },
      options
    );
  }

  /** `GET .../servers/{serverName}/logFiles` */
  async logFilesListByServer(params: ServerScope, options: RequestOptions = {}): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>("GET", PATHS.logFiles, this.serverParams(params), options);
  }

  /** `GET .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}` */
  async serverSecurityAlertPoliciesGet(
    params: SecurityAlertPolicyScope,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      PATHS.securityAlertPolicies,
      { ...this.serverParams(params), securityAlertPolicyName: params.securityAlertPolicyName },
      options
    );
  }

  /** `PUT .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}` */
  async serverSecurityAlertPoliciesCreateOrUpdate(
    params: SecurityAlertPolicyScope,
    body: SecurityAlertPolicyInput,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "PUT",
      PATHS.securityAlertPolicies,
      { ...this.serverParams(params), securityAlertPolicyName: params.securityAlertPolicyName },
      options,
      {},
      body
    );
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules` */
  async virtualNetworkRulesListByServer(
    params: ServerScope,
    options: RequestOptions = {}
  ): Promise<ListResult<Resource>> {
    return this.call<ListResult<Resource>>(
      "GET",
      PATHS.virtualNetworkRules,
      this.serverParams(params),
      options
    );
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesGet(
    params: VirtualNetworkRuleScope,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "GET",
      PATHS.virtualNetworkRule,
      { ...this.serverParams(params), virtualNetworkRuleName: params.virtualNetworkRuleName },
      options
    );
  }

  /** `PUT .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesCreateOrUpdate(
    params: VirtualNetworkRuleScope,
    body: VirtualNetworkRuleInput,
    options: RequestOptions = {}
  ): Promise<Resource> {
    return this.call<Resource>(
      "PUT",
      PATHS.virtualNetworkRule,
      { ...this.serverParams(params), virtualNetworkRuleName: params.virtualNetworkRuleName },
      options,
      {},
      body
    );
  }

  /** `DELETE .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}` */
  async virtualNetworkRulesDelete(
    params: VirtualNetworkRuleScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call<undefined>(
      "DELETE",
      PATHS.virtualNetworkRule,
      { ...this.serverParams(params), virtualNetworkRuleName: params.virtualNetworkRuleName },
      options
    );
  }

  private serverParams(params: ServerScope): PathParams {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
    };
  }

  private async call<T>(
    method: string,
    path: string,
    pathParams: PathParams,
    options: RequestOptions,
    query: Record<string, QueryValue> = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(this.expand(path, pathParams), {
      ...query,
      "api-version": this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
