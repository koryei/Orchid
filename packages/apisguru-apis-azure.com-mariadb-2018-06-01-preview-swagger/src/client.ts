/**
 * Zero-dependency TypeScript SDK for the Azure MariaDB management API
 * (`apisguru-apis-azure.com-mariadb-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the MariaDB OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DBforMariaDB/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability",
    operationId: "CheckNameAvailability_Execute",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/performanceTiers",
    operationId: "LocationBasedPerformanceTier_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/servers",
    operationId: "Servers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers",
    operationId: "Servers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
    operationId: "Servers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
    operationId: "Servers_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
    operationId: "Servers_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
    operationId: "Servers_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/configurations",
    operationId: "Configurations_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/configurations/{configurationName}",
    operationId: "Configurations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/configurations/{configurationName}",
    operationId: "Configurations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases",
    operationId: "Databases_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules",
    operationId: "FirewallRules_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/logFiles",
    operationId: "LogFiles_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/replicas",
    operationId: "Replicas_ListByServer",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/restart",
    operationId: "Servers_Restart",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}",
    operationId: "ServerSecurityAlertPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}",
    operationId: "ServerSecurityAlertPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules",
    operationId: "VirtualNetworkRules_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
    operationId: "VirtualNetworkRules_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource properties common to Azure resources. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource with location and tags. */
export interface TrackedResource extends ProxyResource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Billing information of a server. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Azure Active Directory identity configuration. */
export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
}

/** Storage profile of a server. */
export interface StorageProfile {
  readonly backupRetentionDays?: number;
  readonly geoRedundantBackup?: string;
  readonly storageAutogrow?: string;
  readonly storageMB?: number;
}

/** Server properties as returned by the management API. */
export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly earliestRestoreDate?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly masterServerId?: string;
  readonly replicaCapacity?: number;
  readonly replicationRole?: string;
  readonly sslEnforcement?: string;
  readonly storageProfile?: StorageProfile;
  readonly userVisibleState?: string;
  readonly version?: string;
}

/** Represents a server. */
export interface Server extends TrackedResource {
  readonly identity?: ResourceIdentity;
  readonly properties?: ServerProperties;
  readonly sku?: Sku;
}

/** A list of servers. */
export interface ServerListResult {
  readonly value?: readonly Server[];
}

/** Properties used when creating a server. */
export interface ServerPropertiesForCreate {
  readonly createMode: string;
  readonly sslEnforcement?: string;
  readonly storageProfile?: StorageProfile;
  readonly version?: string;
}

/** Payload for creating a server. */
export interface ServerForCreate {
  readonly location: string;
  readonly properties: ServerPropertiesForCreate;
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Payload for updating a server. */
export interface ServerUpdateParameters {
  readonly properties?: {
    readonly administratorLoginPassword?: string;
    readonly replicationRole?: string;
    readonly sslEnforcement?: string;
    readonly storageProfile?: StorageProfile;
    readonly version?: string;
  };
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Represents a configuration. */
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

/** Represents a database. */
export interface Database extends ProxyResource {
  readonly properties?: {
    readonly charset?: string;
    readonly collation?: string;
  };
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** Represents a server firewall rule. */
export interface FirewallRule extends ProxyResource {
  readonly properties: {
    readonly startIpAddress: string;
    readonly endIpAddress: string;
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

/** Represents a server security alert policy. */
export interface ServerSecurityAlertPolicy extends ProxyResource {
  readonly properties?: {
    readonly disabledAlerts?: readonly string[];
    readonly emailAccountAdmins?: boolean;
    readonly emailAddresses?: readonly string[];
    readonly retentionDays?: number;
    readonly state: string;
    readonly storageAccountAccessKey?: string;
    readonly storageEndpoint?: string;
  };
}

/** A virtual network rule. */
export interface VirtualNetworkRule extends ProxyResource {
  readonly properties?: {
    readonly ignoreMissingVnetServiceEndpoint?: boolean;
    readonly state?: string;
    readonly virtualNetworkSubnetId: string;
  };
}

/** A list of virtual network rules. */
export interface VirtualNetworkRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkRule[];
}

/** A resource name availability answer. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Request to check resource name availability. */
export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

/** REST API operation definition. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
}

/** A list of resource provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Service level objectives for a performance tier. */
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

/** Constructor options for {@link MariaDBClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01-preview`. */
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(key, value);
    })
    .replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure MariaDB management API.
 *
 * @example
 * const client = new MariaDBClient({ token: process.env.AZURE_TOKEN });
 * const servers = await client.listServers("subscription-id");
 */
export class MariaDBClient {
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.DBforMariaDB/operations` - list available REST operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.DBforMariaDB/operations", {
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability", {
      subscriptionId,
    });
    return this.send<NameAvailability>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/performanceTiers`. */
  async listPerformanceTiers(
    subscriptionId: string,
    locationName: string,
    options: RequestOptions = {}
  ): Promise<PerformanceTierListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/performanceTiers",
      { subscriptionId, locationName }
    );
    return this.send<PerformanceTierListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/servers`. */
  async listServers(subscriptionId: string, options: RequestOptions = {}): Promise<ServerListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/servers", {
      subscriptionId,
    });
    return this.send<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers`. */
  async listServersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}` - gets information about a server. */
  async getServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<Server>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}` - creates or updates a server. */
  async createServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerForCreate,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<Server>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../servers/{serverName}` - updates an existing server. */
  async updateServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    body: ServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Server> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<Server>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}` - deletes a server. */
  async deleteServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}",
      { subscriptionId, resourceGroupName, serverName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../servers/{serverName}/restart` - restarts a server. */
  async restartServer(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/restart",
      { subscriptionId, resourceGroupName, serverName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/configurations`. */
  async listConfigurations(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/configurations",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<ConfigurationListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/configurations/{configurationName}`. */
  async getConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/configurations/{configurationName}",
      { subscriptionId, resourceGroupName, serverName, configurationName }
    );
    return this.send<Configuration>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/configurations/{configurationName}`. */
  async createOrUpdateConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    configurationName: string,
    body: Configuration,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/configurations/{configurationName}",
      { subscriptionId, resourceGroupName, serverName, configurationName }
    );
    return this.send<Configuration>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/databases`. */
  async listDatabases(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<DatabaseListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/databases/{databaseName}`. */
  async getDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases/{databaseName}",
      { subscriptionId, resourceGroupName, serverName, databaseName }
    );
    return this.send<Database>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/databases/{databaseName}`. */
  async createOrUpdateDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases/{databaseName}",
      { subscriptionId, resourceGroupName, serverName, databaseName }
    );
    return this.send<Database>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}/databases/{databaseName}`. */
  async deleteDatabase(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    databaseName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/databases/{databaseName}",
      { subscriptionId, resourceGroupName, serverName, databaseName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/firewallRules`. */
  async listFirewallRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRuleListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<FirewallRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  async getFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules/{firewallRuleName}",
      { subscriptionId, resourceGroupName, serverName, firewallRuleName }
    );
    return this.send<FirewallRule>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  async createOrUpdateFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    body: FirewallRule,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules/{firewallRuleName}",
      { subscriptionId, resourceGroupName, serverName, firewallRuleName }
    );
    return this.send<FirewallRule>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  async deleteFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/firewallRules/{firewallRuleName}",
      { subscriptionId, resourceGroupName, serverName, firewallRuleName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/logFiles`. */
  async listLogFiles(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<LogFileListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/logFiles",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<LogFileListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/replicas`. */
  async listReplicas(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/replicas",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<ServerListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`. */
  async getSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}",
      { subscriptionId, resourceGroupName, serverName, securityAlertPolicyName }
    );
    return this.send<ServerSecurityAlertPolicy>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`. */
  async createOrUpdateSecurityAlertPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    securityAlertPolicyName: string,
    body: ServerSecurityAlertPolicy,
    options: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}",
      { subscriptionId, resourceGroupName, serverName, securityAlertPolicyName }
    );
    return this.send<ServerSecurityAlertPolicy>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules`. */
  async listVirtualNetworkRules(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules",
      { subscriptionId, resourceGroupName, serverName }
    );
    return this.send<VirtualNetworkRuleListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  async getVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
      { subscriptionId, resourceGroupName, serverName, virtualNetworkRuleName }
    );
    return this.send<VirtualNetworkRule>("GET", path, { signal: options.signal });
  }

  /** `PUT .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  async createOrUpdateVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    body: VirtualNetworkRule,
    options: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
      { subscriptionId, resourceGroupName, serverName, virtualNetworkRuleName }
    );
    return this.send<VirtualNetworkRule>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  async deleteVirtualNetworkRule(
    subscriptionId: string,
    resourceGroupName: string,
    serverName: string,
    virtualNetworkRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}",
      { subscriptionId, resourceGroupName, serverName, virtualNetworkRuleName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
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
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new MariaDBClient(options)`. */
export function createClient(options: ClientOptions = {}): MariaDBClient {
  return new MariaDBClient(options);
}
