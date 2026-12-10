/**
 * Zero-dependency TypeScript SDK for the Azure Database for MySQL management
 * API (2017-12-01-preview). Uses only Web Standards: fetch, URL, Headers and
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface TrackedResource extends Resource {
  location?: string;
  tags?: Record<string, string>;
}

export type ServerVersion = "5.6" | "5.7" | "8.0";

export type SslEnforcement = "Enabled" | "Disabled";

export type ServerState = "Ready" | "Dropping" | "Disabled";

export type CreateMode = "Default" | "PointInTimeRestore" | "GeoRestore" | "Replica";

export interface Sku {
  capacity?: number;
  family?: string;
  name?: string;
  size?: string;
  tier?: "Basic" | "GeneralPurpose" | "MemoryOptimized";
}

export interface StorageProfile {
  backupRetentionDays?: number;
  geoRedundantBackup?: "Enabled" | "Disabled";
  storageAutogrow?: "Enabled" | "Disabled";
  storageMB?: number;
}

export interface ServerProperties {
  administratorLogin?: string;
  earliestRestoreDate?: string;
  fullyQualifiedDomainName?: string;
  masterServerId?: string;
  replicaCapacity?: number;
  replicationRole?: string;
  sslEnforcement?: SslEnforcement;
  storageProfile?: StorageProfile;
  userVisibleState?: ServerState;
  version?: ServerVersion;
}

export interface Server extends TrackedResource {
  identity?: ResourceIdentity;
  properties?: ServerProperties;
  sku?: Sku;
}

export interface ResourceIdentity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned";
}

export interface ServerListResult {
  value?: Server[];
}

export interface ServerPropertiesForCreate {
  createMode: CreateMode;
  sslEnforcement?: SslEnforcement;
  storageProfile?: StorageProfile;
  version?: ServerVersion;
}

export interface ServerPropertiesForDefaultCreate extends ServerPropertiesForCreate {
  administratorLogin: string;
  administratorLoginPassword: string;
}

export interface ServerPropertiesForRestore extends ServerPropertiesForCreate {
  sourceServerId: string;
  restorePointInTime: string;
}

export interface ServerPropertiesForReplica extends ServerPropertiesForCreate {
  sourceServerId: string;
}

export interface ServerPropertiesForGeoRestore extends ServerPropertiesForCreate {
  sourceServerId: string;
}

export interface ServerForCreate {
  location: string;
  properties: ServerPropertiesForCreate;
  sku?: Sku;
  tags?: Record<string, string>;
}

export interface ServerUpdateParameters {
  properties?: {
    administratorLoginPassword?: string;
    replicationRole?: string;
    sslEnforcement?: SslEnforcement;
    storageProfile?: StorageProfile;
    version?: ServerVersion;
  };
  sku?: Sku;
  tags?: Record<string, string>;
}

export interface ServerAdministratorProperties {
  administratorType: "ActiveDirectory";
  login: string;
  sid: string;
  tenantId: string;
}

export interface ServerAdministratorResource extends Resource {
  properties?: ServerAdministratorProperties;
}

export interface ServerAdministratorResourceListResult {
  value?: ServerAdministratorResource[];
}

export interface ConfigurationProperties {
  allowedValues?: string;
  dataType?: string;
  defaultValue?: string;
  description?: string;
  source?: string;
  value?: string;
}

export interface Configuration extends Resource {
  properties?: ConfigurationProperties;
}

export interface ConfigurationListResult {
  value?: Configuration[];
}

export interface DatabaseProperties {
  charset?: string;
  collation?: string;
}

export interface Database extends Resource {
  properties?: DatabaseProperties;
}

export interface DatabaseListResult {
  value?: Database[];
}

export interface FirewallRuleProperties {
  endIpAddress: string;
  startIpAddress: string;
}

export interface FirewallRule extends Resource {
  properties: FirewallRuleProperties;
}

export interface FirewallRuleListResult {
  value?: FirewallRule[];
}

export interface LogFileProperties {
  createdTime?: string;
  lastModifiedTime?: string;
  sizeInKB?: number;
  type?: string;
  url?: string;
}

export interface LogFile extends Resource {
  properties?: LogFileProperties;
}

export interface LogFileListResult {
  value?: LogFile[];
}

export interface SecurityAlertPolicyProperties {
  disabledAlerts?: string[];
  emailAccountAdmins?: boolean;
  emailAddresses?: string[];
  retentionDays?: number;
  state: "Enabled" | "Disabled";
  storageAccountAccessKey?: string;
  storageEndpoint?: string;
}

export interface ServerSecurityAlertPolicy extends Resource {
  properties?: SecurityAlertPolicyProperties;
}

export interface VirtualNetworkRuleProperties {
  ignoreMissingVnetServiceEndpoint?: boolean;
  state?: "Initializing" | "InProgress" | "Ready" | "Deleting" | "Unknown";
  virtualNetworkSubnetId: string;
}

export interface VirtualNetworkRule extends Resource {
  properties?: VirtualNetworkRuleProperties;
}

export interface VirtualNetworkRuleListResult {
  nextLink?: string;
  value?: VirtualNetworkRule[];
}

export interface PerformanceTierServiceLevelObjectives {
  edition?: string;
  hardwareGeneration?: string;
  id?: string;
  maxBackupRetentionDays?: number;
  maxStorageMB?: number;
  minBackupRetentionDays?: number;
  minStorageMB?: number;
  vCore?: number;
}

export interface PerformanceTierProperties {
  id?: string;
  serviceLevelObjectives?: PerformanceTierServiceLevelObjectives[];
}

export interface PerformanceTierListResult {
  value?: PerformanceTierProperties[];
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
  origin?: "NotSpecified" | "user" | "system";
  properties?: Record<string, object>;
}

export interface OperationListResult {
  value?: Operation[];
}

export interface NameAvailabilityRequest {
  name: string;
  type?: string;
}

export interface NameAvailability {
  message?: string;
  nameAvailable?: boolean;
  reason?: string;
}

export interface CloudErrorBody {
  code?: string;
  details?: CloudErrorBody[];
  message?: string;
  target?: string;
}

export interface CloudError {
  error?: CloudErrorBody;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ServerScope extends SubscriptionScope {
  resourceGroupName: string;
  serverName: string;
}

export interface ConfigurationScope extends ServerScope {
  configurationName: string;
}

export interface DatabaseScope extends ServerScope {
  databaseName: string;
}

export interface FirewallRuleScope extends ServerScope {
  firewallRuleName: string;
}

export interface VirtualNetworkRuleScope extends ServerScope {
  virtualNetworkRuleName: string;
}

export interface SecurityAlertPolicyScope extends ServerScope {
  securityAlertPolicyName: string;
}

export interface ListServersParams extends SubscriptionScope {
  resourceGroupName?: string;
}

export interface PerformanceTiersParams extends SubscriptionScope {
  locationName: string;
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

const API_VERSION = "2017-12-01-preview";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers",
    operationId: "Servers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers",
    operationId: "Servers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
    operationId: "Servers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
    operationId: "Servers_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
    operationId: "Servers_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
    operationId: "Servers_Create",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/Administrators/activeDirectory",
    operationId: "ServerAdministrators_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/Administrators/activeDirectory",
    operationId: "ServerAdministrators_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/Administrators/activeDirectory",
    operationId: "ServerAdministrators_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/administrators",
    operationId: "ServerAdministrators_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations",
    operationId: "Configurations_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations/{configurationName}",
    operationId: "Configurations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/configurations/{configurationName}",
    operationId: "Configurations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases",
    operationId: "Databases_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules",
    operationId: "FirewallRules_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/logFiles",
    operationId: "LogFiles_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/replicas",
    operationId: "Replicas_ListByServer",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/restart",
    operationId: "Servers_Restart",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}",
    operationId: "ServerSecurityAlertPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}",
    operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/virtualNetworkRules",
    operationId: "VirtualNetworkRules_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_CreateOrUpdate",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MySqlManagementClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
      }
    }
    throw lastError;
  }

  /** Lists all of the available REST API operations. */
  async operationsList(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.DBforMySQL/operations",
      {}
    );
  }

  /** Checks the availability of a resource name. */
  async checkNameAvailability(params: SubscriptionScope & { body: NameAvailabilityRequest }): Promise<
    NameAvailability | undefined
  > {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NameAvailability | undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability", {
        subscriptionId,
      }),
      {},
      params.body
    );
  }

  /** Lists all the performance tiers at a specified location. */
  async performanceTiersList(params: PerformanceTiersParams): Promise<PerformanceTierListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const locationName = requireValue("locationName", params.locationName);
    return this.request<PerformanceTierListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers",
        { subscriptionId, locationName }
      ),
      {}
    );
  }

  /** Lists all the servers in a subscription. */
  async serversList(params: SubscriptionScope): Promise<ServerListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ServerListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers", { subscriptionId }),
      {}
    );
  }

  /** Lists all the servers in a resource group. */
  async serversListByResourceGroup(params: SubscriptionScope & { resourceGroupName: string }): Promise<
    ServerListResult | undefined
  > {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ServerListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Gets information about a server. */
  async serversGet(params: ServerScope): Promise<Server | undefined> {
    return this.request<Server | undefined>("GET", this.serverPath(params), {});
  }

  /** Creates a new server or updates an existing server. */
  async serversCreate(params: ServerScope & { body: ServerForCreate }): Promise<Server | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Server | undefined>("PUT", this.serverPath(params), {}, params.body);
  }

  /** Updates an existing server. */
  async serversUpdate(params: ServerScope & { body: ServerUpdateParameters }): Promise<Server | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Server | undefined>("PATCH", this.serverPath(params), {}, params.body);
  }

  /** Deletes a server. */
  async serversDelete(params: ServerScope): Promise<void> {
    await this.request<undefined>("DELETE", this.serverPath(params), {});
  }

  /** Restarts a server. */
  async serversRestart(params: ServerScope): Promise<void> {
    await this.request<undefined>("POST", `${this.serverPath(params)}/restart`, {});
  }

  /** Gets information about an AAD server administrator. */
  async serverAdministratorsGet(params: ServerScope): Promise<ServerAdministratorResource | undefined> {
    return this.request<ServerAdministratorResource | undefined>(
      "GET",
      `${this.serverPath(params)}/Administrators/activeDirectory`,
      {}
    );
  }

  /** Creates or updates an AAD administrator on an existing server. */
  async serverAdministratorsCreateOrUpdate(
    params: ServerScope & { body: ServerAdministratorResource }
  ): Promise<ServerAdministratorResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ServerAdministratorResource | undefined>(
      "PUT",
      `${this.serverPath(params)}/Administrators/activeDirectory`,
      {},
      params.body
    );
  }

  /** Deletes an AAD administrator. */
  async serverAdministratorsDelete(params: ServerScope): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `${this.serverPath(params)}/Administrators/activeDirectory`,
      {}
    );
  }

  /** Returns a list of server administrators. */
  async serverAdministratorsListByServer(params: ServerScope): Promise<
    ServerAdministratorResourceListResult | undefined
  > {
    return this.request<ServerAdministratorResourceListResult | undefined>(
      "GET",
      `${this.serverPath(params)}/administrators`,
      {}
    );
  }

  /** Lists all the configurations in a given server. */
  async configurationsListByServer(params: ServerScope): Promise<ConfigurationListResult | undefined> {
    return this.request<ConfigurationListResult | undefined>(
      "GET",
      `${this.serverPath(params)}/configurations`,
      {}
    );
  }

  /** Gets information about a configuration of a server. */
  async configurationsGet(params: ConfigurationScope): Promise<Configuration | undefined> {
    return this.request<Configuration | undefined>("GET", this.configurationPath(params), {});
  }

  /** Updates a configuration of a server. */
  async configurationsCreateOrUpdate(
    params: ConfigurationScope & { body: Configuration }
  ): Promise<Configuration | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Configuration | undefined>("PUT", this.configurationPath(params), {}, params.body);
  }

  /** Lists all the databases in a given server. */
  async databasesListByServer(params: ServerScope): Promise<DatabaseListResult | undefined> {
    return this.request<DatabaseListResult | undefined>("GET", `${this.serverPath(params)}/databases`, {});
  }

  /** Gets information about a database. */
  async databasesGet(params: DatabaseScope): Promise<Database | undefined> {
    return this.request<Database | undefined>("GET", this.databasePath(params), {});
  }

  /** Creates a new database or updates an existing database. */
  async databasesCreateOrUpdate(params: DatabaseScope & { body: Database }): Promise<Database | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Database | undefined>("PUT", this.databasePath(params), {}, params.body);
  }

  /** Deletes a database. */
  async databasesDelete(params: DatabaseScope): Promise<void> {
    await this.request<undefined>("DELETE", this.databasePath(params), {});
  }

  /** Lists all the firewall rules in a given server. */
  async firewallRulesListByServer(params: ServerScope): Promise<FirewallRuleListResult | undefined> {
    return this.request<FirewallRuleListResult | undefined>(
      "GET",
      `${this.serverPath(params)}/firewallRules`,
      {}
    );
  }

  /** Gets information about a server firewall rule. */
  async firewallRulesGet(params: FirewallRuleScope): Promise<FirewallRule | undefined> {
    return this.request<FirewallRule | undefined>("GET", this.firewallRulePath(params), {});
  }

  /** Creates a new firewall rule or updates an existing firewall rule. */
  async firewallRulesCreateOrUpdate(
    params: FirewallRuleScope & { body: FirewallRule }
  ): Promise<FirewallRule | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<FirewallRule | undefined>("PUT", this.firewallRulePath(params), {}, params.body);
  }

  /** Deletes a server firewall rule. */
  async firewallRulesDelete(params: FirewallRuleScope): Promise<void> {
    await this.request<undefined>("DELETE", this.firewallRulePath(params), {});
  }

  /** Lists all the log files in a given server. */
  async logFilesListByServer(params: ServerScope): Promise<LogFileListResult | undefined> {
    return this.request<LogFileListResult | undefined>("GET", `${this.serverPath(params)}/logFiles`, {});
  }

  /** Lists all the replicas for a given server. */
  async replicasListByServer(params: ServerScope): Promise<ServerListResult | undefined> {
    return this.request<ServerListResult | undefined>("GET", `${this.serverPath(params)}/replicas`, {});
  }

  /** Gets a server's security alert policy. */
  async serverSecurityAlertPoliciesGet(
    params: SecurityAlertPolicyScope
  ): Promise<ServerSecurityAlertPolicy | undefined> {
    return this.request<ServerSecurityAlertPolicy | undefined>(
      "GET",
      this.securityAlertPolicyPath(params),
      {}
    );
  }

  /** Creates or updates a threat detection policy. */
  async serverSecurityAlertPoliciesCreateOrUpdate(
    params: SecurityAlertPolicyScope & { body: ServerSecurityAlertPolicy }
  ): Promise<ServerSecurityAlertPolicy | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ServerSecurityAlertPolicy | undefined>(
      "PUT",
      this.securityAlertPolicyPath(params),
      {},
      params.body
    );
  }

  /** Gets a list of virtual network rules in a server. */
  async virtualNetworkRulesListByServer(params: ServerScope): Promise<VirtualNetworkRuleListResult | undefined> {
    return this.request<VirtualNetworkRuleListResult | undefined>(
      "GET",
      `${this.serverPath(params)}/virtualNetworkRules`,
      {}
    );
  }

  /** Gets a virtual network rule. */
  async virtualNetworkRulesGet(params: VirtualNetworkRuleScope): Promise<VirtualNetworkRule | undefined> {
    return this.request<VirtualNetworkRule | undefined>("GET", this.virtualNetworkRulePath(params), {});
  }

  /** Creates or updates an existing virtual network rule. */
  async virtualNetworkRulesCreateOrUpdate(
    params: VirtualNetworkRuleScope & { body: VirtualNetworkRule }
  ): Promise<VirtualNetworkRule | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<VirtualNetworkRule | undefined>(
      "PUT",
      this.virtualNetworkRulePath(params),
      {},
      params.body
    );
  }

  /** Deletes the virtual network rule with the given name. */
  async virtualNetworkRulesDelete(params: VirtualNetworkRuleScope): Promise<void> {
    await this.request<undefined>("DELETE", this.virtualNetworkRulePath(params), {});
  }

  private serverPath(params: ServerScope): string {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const serverName = requireValue("serverName", params.serverName);
    return buildPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}",
      { subscriptionId, resourceGroupName, serverName }
    );
  }

  private configurationPath(params: ConfigurationScope): string {
    const configurationName = requireValue("configurationName", params.configurationName);
    return `${this.serverPath(params)}/configurations/${sanitizePathParam(configurationName)}`;
  }

  private databasePath(params: DatabaseScope): string {
    const databaseName = requireValue("databaseName", params.databaseName);
    return `${this.serverPath(params)}/databases/${sanitizePathParam(databaseName)}`;
  }

  private firewallRulePath(params: FirewallRuleScope): string {
    const firewallRuleName = requireValue("firewallRuleName", params.firewallRuleName);
    return `${this.serverPath(params)}/firewallRules/${sanitizePathParam(firewallRuleName)}`;
  }

  private virtualNetworkRulePath(params: VirtualNetworkRuleScope): string {
    const virtualNetworkRuleName = requireValue("virtualNetworkRuleName", params.virtualNetworkRuleName);
    return `${this.serverPath(params)}/virtualNetworkRules/${sanitizePathParam(virtualNetworkRuleName)}`;
  }

  private securityAlertPolicyPath(params: SecurityAlertPolicyScope): string {
    const securityAlertPolicyName = requireValue("securityAlertPolicyName", params.securityAlertPolicyName);
    return `${this.serverPath(params)}/securityAlertPolicies/${sanitizePathParam(securityAlertPolicyName)}`;
  }
}

export function createClient(options: ClientOptions = {}): MySqlManagementClient {
  return new MySqlManagementClient(options);
}
