/**
 * Zero-dependency TypeScript SDK for the Azure MySQL management API
 * (Microsoft.DBforMySQL, api-version 2017-04-30-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Resource properties shared by every ARM proxy resource. */
export interface ProxyResource {
  id?: string;
  name?: string;
  type?: string;
}

/** ARM tracked resource: proxy resource plus location and tags. */
export interface TrackedResource extends ProxyResource {
  location: string;
  tags?: Record<string, string>;
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export type OperationOrigin = "NotSpecified" | "user" | "system";

export interface Operation {
  display?: OperationDisplay;
  name?: string;
  origin?: OperationOrigin;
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

export interface PerformanceTierServiceLevelObjectives {
  dtu?: number;
  edition?: string;
  id?: string;
  storageMB?: number;
}

export interface PerformanceTierProperties {
  backupRetentionDays?: number;
  id?: string;
  serviceLevelObjectives?: PerformanceTierServiceLevelObjectives[];
}

export interface PerformanceTierListResult {
  value?: PerformanceTierProperties[];
}

export type SkuTier = "Basic" | "Standard";

export interface Sku {
  capacity?: number;
  family?: string;
  name?: string;
  size?: string;
  tier?: SkuTier;
}

export type SslEnforcement = "Enabled" | "Disabled";

export type ServerVersion = "5.6" | "5.7";

export type ServerState = "Ready" | "Dropping" | "Disabled";

export interface ServerProperties {
  administratorLogin?: string;
  fullyQualifiedDomainName?: string;
  sslEnforcement?: SslEnforcement;
  storageMB?: number;
  userVisibleState?: ServerState;
  version?: ServerVersion;
}

export interface Server extends TrackedResource {
  properties?: ServerProperties;
  sku?: Sku;
}

export interface ServerListResult {
  value?: Server[];
}

export type CreateMode = "Default" | "PointInTimeRestore";

/** Base of the polymorphic create payload, discriminated by `createMode`. */
export interface ServerPropertiesForCreate {
  createMode: CreateMode;
  sslEnforcement?: SslEnforcement;
  storageMB?: number;
  version?: ServerVersion;
}

export interface ServerPropertiesForDefaultCreate extends ServerPropertiesForCreate {
  createMode: "Default";
  administratorLogin: string;
  administratorLoginPassword: string;
}

export interface ServerPropertiesForRestore extends ServerPropertiesForCreate {
  createMode: "PointInTimeRestore";
  restorePointInTime: string;
  sourceServerId: string;
}

export type ServerCreateProperties =
  | ServerPropertiesForCreate
  | ServerPropertiesForDefaultCreate
  | ServerPropertiesForRestore;

export interface ServerForCreate {
  location: string;
  properties: ServerCreateProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

export interface ServerUpdateParametersProperties {
  administratorLoginPassword?: string;
  sslEnforcement?: SslEnforcement;
  storageMB?: number;
  version?: ServerVersion;
}

export interface ServerUpdateParameters {
  properties?: ServerUpdateParametersProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

export interface ConfigurationProperties {
  allowedValues?: string;
  dataType?: string;
  defaultValue?: string;
  description?: string;
  source?: string;
  value?: string;
}

export interface Configuration extends ProxyResource {
  properties?: ConfigurationProperties;
}

export interface ConfigurationListResult {
  value?: Configuration[];
}

export interface DatabaseProperties {
  charset?: string;
  collation?: string;
}

export interface Database extends ProxyResource {
  properties?: DatabaseProperties;
}

export interface DatabaseListResult {
  value?: Database[];
}

export interface FirewallRuleProperties {
  endIpAddress: string;
  startIpAddress: string;
}

export interface FirewallRule extends ProxyResource {
  properties: FirewallRuleProperties;
}

export interface FirewallRuleListResult {
  value?: FirewallRule[];
}

export interface LogFileProperties {
  createdTime?: string;
  lastModifiedTime?: string;
  name?: string;
  sizeInKB?: number;
  type?: string;
  url?: string;
}

export interface LogFile extends ProxyResource {
  properties?: LogFileProperties;
}

export interface LogFileListResult {
  value?: LogFile[];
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

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ServerScope extends ResourceGroupScope {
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

export interface LocationScope extends SubscriptionScope {
  locationName: string;
}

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/performanceTiers",
    operationId: "PerformanceTiers_List",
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
    operationId: "Servers_CreateOrUpdate",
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
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-30-preview";

/** Rejects traversal, control characters and encoded dots in a path parameter. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes every `{param}` placeholder of an OpenAPI path template. */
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

export class MySQLManagementClient {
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
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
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

  private serverPath(scope: ServerScope, suffix = ""): string {
    return buildPath(
      `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}${suffix}`,
      {
        subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
        serverName: requireValue("serverName", scope.serverName),
      }
    );
  }

  private resourceGroupPath(scope: ResourceGroupScope, suffix: string): string {
    return buildPath(
      `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL${suffix}`,
      {
        subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      }
    );
  }

  private subscriptionPath(scope: SubscriptionScope, suffix: string): string {
    return buildPath(`/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL${suffix}`, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    });
  }

  /** Lists all of the available REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.DBforMySQL/operations", {});
  }

  /** Checks the availability of a resource name. */
  async checkNameAvailability(
    params: SubscriptionScope & { body: NameAvailabilityRequest }
  ): Promise<NameAvailability | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NameAvailability | undefined>(
      "POST",
      this.subscriptionPath(params, "/checkNameAvailability"),
      {},
      params.body
    );
  }

  /** Lists the performance tiers available at a location. */
  async listLocationPerformanceTiers(params: LocationScope): Promise<PerformanceTierListResult | undefined> {
    const locationName = requireValue("locationName", params.locationName);
    return this.request<PerformanceTierListResult | undefined>(
      "GET",
      this.subscriptionPath(params, buildPath("/locations/{locationName}/performanceTiers", { locationName })),
      {}
    );
  }

  /** Lists the performance tiers of a subscription. */
  async listPerformanceTiers(params: SubscriptionScope): Promise<PerformanceTierListResult | undefined> {
    return this.request<PerformanceTierListResult | undefined>(
      "GET",
      this.subscriptionPath(params, "/performanceTiers"),
      {}
    );
  }

  /** Lists all servers in a subscription. */
  async listServers(params: SubscriptionScope): Promise<ServerListResult | undefined> {
    return this.request<ServerListResult | undefined>("GET", this.subscriptionPath(params, "/servers"), {});
  }

  /** Lists all servers in a resource group. */
  async listServersByResourceGroup(params: ResourceGroupScope): Promise<ServerListResult | undefined> {
    return this.request<ServerListResult | undefined>("GET", this.resourceGroupPath(params, "/servers"), {});
  }

  /** Deletes a server. */
  async deleteServer(params: ServerScope): Promise<void> {
    await this.request<undefined>("DELETE", this.serverPath(params), {});
  }

  /** Gets information about a server. */
  async getServer(params: ServerScope): Promise<Server | undefined> {
    return this.request<Server | undefined>("GET", this.serverPath(params), {});
  }

  /** Updates an existing server. */
  async updateServer(params: ServerScope & { body: ServerUpdateParameters }): Promise<Server | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Server | undefined>("PATCH", this.serverPath(params), {}, params.body);
  }

  /** Creates a new server or updates an existing server. */
  async createOrUpdateServer(params: ServerScope & { body: ServerForCreate }): Promise<Server | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Server | undefined>("PUT", this.serverPath(params), {}, params.body);
  }

  /** Lists all configurations of a server. */
  async listConfigurations(params: ServerScope): Promise<ConfigurationListResult | undefined> {
    return this.request<ConfigurationListResult | undefined>("GET", this.serverPath(params, "/configurations"), {});
  }

  /** Gets information about a server configuration. */
  async getConfiguration(params: ConfigurationScope): Promise<Configuration | undefined> {
    const configurationName = requireValue("configurationName", params.configurationName);
    return this.request<Configuration | undefined>(
      "GET",
      this.serverPath(params, buildPath("/configurations/{configurationName}", { configurationName })),
      {}
    );
  }

  /** Updates a server configuration. */
  async createOrUpdateConfiguration(
    params: ConfigurationScope & { body: Configuration }
  ): Promise<Configuration | undefined> {
    const configurationName = requireValue("configurationName", params.configurationName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Configuration | undefined>(
      "PUT",
      this.serverPath(params, buildPath("/configurations/{configurationName}", { configurationName })),
      {},
      params.body
    );
  }

  /** Lists all databases of a server. */
  async listDatabases(params: ServerScope): Promise<DatabaseListResult | undefined> {
    return this.request<DatabaseListResult | undefined>("GET", this.serverPath(params, "/databases"), {});
  }

  /** Deletes a database. */
  async deleteDatabase(params: DatabaseScope): Promise<void> {
    const databaseName = requireValue("databaseName", params.databaseName);
    await this.request<undefined>(
      "DELETE",
      this.serverPath(params, buildPath("/databases/{databaseName}", { databaseName })),
      {}
    );
  }

  /** Gets information about a database. */
  async getDatabase(params: DatabaseScope): Promise<Database | undefined> {
    const databaseName = requireValue("databaseName", params.databaseName);
    return this.request<Database | undefined>(
      "GET",
      this.serverPath(params, buildPath("/databases/{databaseName}", { databaseName })),
      {}
    );
  }

  /** Creates a new database or updates an existing database. */
  async createOrUpdateDatabase(params: DatabaseScope & { body: Database }): Promise<Database | undefined> {
    const databaseName = requireValue("databaseName", params.databaseName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Database | undefined>(
      "PUT",
      this.serverPath(params, buildPath("/databases/{databaseName}", { databaseName })),
      {},
      params.body
    );
  }

  /** Lists all firewall rules of a server. */
  async listFirewallRules(params: ServerScope): Promise<FirewallRuleListResult | undefined> {
    return this.request<FirewallRuleListResult | undefined>("GET", this.serverPath(params, "/firewallRules"), {});
  }

  /** Deletes a server firewall rule. */
  async deleteFirewallRule(params: FirewallRuleScope): Promise<void> {
    const firewallRuleName = requireValue("firewallRuleName", params.firewallRuleName);
    await this.request<undefined>(
      "DELETE",
      this.serverPath(params, buildPath("/firewallRules/{firewallRuleName}", { firewallRuleName })),
      {}
    );
  }

  /** Gets information about a server firewall rule. */
  async getFirewallRule(params: FirewallRuleScope): Promise<FirewallRule | undefined> {
    const firewallRuleName = requireValue("firewallRuleName", params.firewallRuleName);
    return this.request<FirewallRule | undefined>(
      "GET",
      this.serverPath(params, buildPath("/firewallRules/{firewallRuleName}", { firewallRuleName })),
      {}
    );
  }

  /** Creates a new firewall rule or updates an existing firewall rule. */
  async createOrUpdateFirewallRule(
    params: FirewallRuleScope & { body: FirewallRule }
  ): Promise<FirewallRule | undefined> {
    const firewallRuleName = requireValue("firewallRuleName", params.firewallRuleName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<FirewallRule | undefined>(
      "PUT",
      this.serverPath(params, buildPath("/firewallRules/{firewallRuleName}", { firewallRuleName })),
      {},
      params.body
    );
  }

  /** Lists all log files of a server. */
  async listLogFiles(params: ServerScope): Promise<LogFileListResult | undefined> {
    return this.request<LogFileListResult | undefined>("GET", this.serverPath(params, "/logFiles"), {});
  }
}

export function createClient(options: ClientOptions = {}): MySQLManagementClient {
  return new MySQLManagementClient(options);
}
