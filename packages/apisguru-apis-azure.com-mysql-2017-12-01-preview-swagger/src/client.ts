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

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const MYSQL = "/providers/Microsoft.DBforMySQL";
const SERVERS = `${MYSQL}/servers`;
const SERVER = `${SUB}${RG}${SERVERS}/{serverName}`;
const ADMIN = `${SERVER}/Administrators/activeDirectory`;
const CONFIGS = `${SERVER}/configurations`;
const DATABASES = `${SERVER}/databases`;
const FIREWALL = `${SERVER}/firewallRules`;
const POLICIES = `${SERVER}/securityAlertPolicies`;
const VNET = `${SERVER}/virtualNetworkRules`;
const OPS = `${MYSQL}/operations`;

type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", OPS, "Operations_List"],
  ["POST", `${SUB}${MYSQL}/checkNameAvailability`, "CheckNameAvailability_Execute"],
  ["GET", `${SUB}${MYSQL}/locations/{locationName}/performanceTiers`, "LocationBasedPerformanceTier_List"],
  ["GET", `${SUB}${SERVERS}`, "Servers_List"],
  ["GET", `${SUB}${RG}${SERVERS}`, "Servers_ListByResourceGroup"],
  ["DELETE", SERVER, "Servers_Delete"],
  ["GET", SERVER, "Servers_Get"],
  ["PATCH", SERVER, "Servers_Update"],
  ["PUT", SERVER, "Servers_Create"],
  ["DELETE", ADMIN, "ServerAdministrators_Delete"],
  ["GET", ADMIN, "ServerAdministrators_Get"],
  ["PUT", ADMIN, "ServerAdministrators_CreateOrUpdate"],
  ["GET", `${SERVER}/administrators`, "ServerAdministrators_ListByServer"],
  ["GET", CONFIGS, "Configurations_ListByServer"],
  ["GET", `${CONFIGS}/{configurationName}`, "Configurations_Get"],
  ["PUT", `${CONFIGS}/{configurationName}`, "Configurations_CreateOrUpdate"],
  ["GET", DATABASES, "Databases_ListByServer"],
  ["DELETE", `${DATABASES}/{databaseName}`, "Databases_Delete"],
  ["GET", `${DATABASES}/{databaseName}`, "Databases_Get"],
  ["PUT", `${DATABASES}/{databaseName}`, "Databases_CreateOrUpdate"],
  ["GET", FIREWALL, "FirewallRules_ListByServer"],
  ["DELETE", `${FIREWALL}/{firewallRuleName}`, "FirewallRules_Delete"],
  ["GET", `${FIREWALL}/{firewallRuleName}`, "FirewallRules_Get"],
  ["PUT", `${FIREWALL}/{firewallRuleName}`, "FirewallRules_CreateOrUpdate"],
  ["GET", `${SERVER}/logFiles`, "LogFiles_ListByServer"],
  ["GET", `${SERVER}/replicas`, "Replicas_ListByServer"],
  ["POST", `${SERVER}/restart`, "Servers_Restart"],
  ["GET", `${POLICIES}/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_Get"],
  ["PUT", `${POLICIES}/{securityAlertPolicyName}`, "ServerSecurityAlertPolicies_CreateOrUpdate"],
  ["GET", VNET, "VirtualNetworkRules_ListByServer"],
  ["DELETE", `${VNET}/{virtualNetworkRuleName}`, "VirtualNetworkRules_Delete"],
  ["GET", `${VNET}/{virtualNetworkRuleName}`, "VirtualNetworkRules_Get"],
  ["PUT", `${VNET}/{virtualNetworkRuleName}`, "VirtualNetworkRules_CreateOrUpdate"],
];

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (!raw || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw.split("/").map(encodeURIComponent).join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template
    .replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    })
    .replace(/\/{2,}/g, "/");
  return resolved.startsWith("/") ? resolved : `/${resolved}`;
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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? "2017-12-01-preview";
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt++) {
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
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        let parsed: unknown;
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
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await delay(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async op<T>(method: string, template: string, params: object = {}): Promise<T> {
    const values: Record<string, string> = {};
    let body: unknown;
    for (const [key, value] of Object.entries(params)) {
      if (key === "body") {
        if (!value) {
          throw new Error("body is required");
        }
        body = value;
      } else if (template.includes(`{${key}}`)) {
        if (!value) {
          throw new Error(`${key} is required`);
        }
        values[key] = String(value);
      }
    }
    return this.request<T>(method, buildPath(template, values), body);
  }

  /** Lists all of the available REST API operations. */
  operationsList = (): Promise<OperationListResult | undefined> =>
    this.op<OperationListResult | undefined>("GET", OPS);

  /** Checks the availability of a resource name. */
  checkNameAvailability = (
    params: SubscriptionScope & { body: NameAvailabilityRequest }
  ): Promise<NameAvailability | undefined> =>
    this.op<NameAvailability | undefined>("POST", `${SUB}${MYSQL}/checkNameAvailability`, params);

  /** Lists all the performance tiers at a specified location. */
  performanceTiersList = (params: PerformanceTiersParams): Promise<PerformanceTierListResult | undefined> =>
    this.op<PerformanceTierListResult | undefined>(
      "GET",
      `${SUB}${MYSQL}/locations/{locationName}/performanceTiers`,
      params
    );

  /** Lists all the servers in a subscription. */
  serversList = (params: SubscriptionScope): Promise<ServerListResult | undefined> =>
    this.op<ServerListResult | undefined>("GET", `${SUB}${SERVERS}`, params);

  /** Lists all the servers in a resource group. */
  serversListByResourceGroup = (
    params: SubscriptionScope & { resourceGroupName: string }
  ): Promise<ServerListResult | undefined> =>
    this.op<ServerListResult | undefined>("GET", `${SUB}${RG}${SERVERS}`, params);

  /** Gets information about a server. */
  serversGet = (params: ServerScope): Promise<Server | undefined> =>
    this.op<Server | undefined>("GET", SERVER, params);

  /** Creates a new server or updates an existing server. */
  serversCreate = (params: ServerScope & { body: ServerForCreate }): Promise<Server | undefined> =>
    this.op<Server | undefined>("PUT", SERVER, params);

  /** Updates an existing server. */
  serversUpdate = (params: ServerScope & { body: ServerUpdateParameters }): Promise<Server | undefined> =>
    this.op<Server | undefined>("PATCH", SERVER, params);

  /** Deletes a server. */
  serversDelete = (params: ServerScope): Promise<void> => this.op<void>("DELETE", SERVER, params);

  /** Restarts a server. */
  serversRestart = (params: ServerScope): Promise<void> =>
    this.op<void>("POST", `${SERVER}/restart`, params);

  /** Gets information about an AAD server administrator. */
  serverAdministratorsGet = (params: ServerScope): Promise<ServerAdministratorResource | undefined> =>
    this.op<ServerAdministratorResource | undefined>("GET", ADMIN, params);

  /** Creates or updates an AAD administrator on an existing server. */
  serverAdministratorsCreateOrUpdate = (
    params: ServerScope & { body: ServerAdministratorResource }
  ): Promise<ServerAdministratorResource | undefined> =>
    this.op<ServerAdministratorResource | undefined>("PUT", ADMIN, params);

  /** Deletes an AAD administrator. */
  serverAdministratorsDelete = (params: ServerScope): Promise<void> =>
    this.op<void>("DELETE", ADMIN, params);

  /** Returns a list of server administrators. */
  serverAdministratorsListByServer = (
    params: ServerScope
  ): Promise<ServerAdministratorResourceListResult | undefined> =>
    this.op<ServerAdministratorResourceListResult | undefined>("GET", `${SERVER}/administrators`, params);

  /** Lists all the configurations in a given server. */
  configurationsListByServer = (params: ServerScope): Promise<ConfigurationListResult | undefined> =>
    this.op<ConfigurationListResult | undefined>("GET", CONFIGS, params);

  /** Gets information about a configuration of a server. */
  configurationsGet = (params: ConfigurationScope): Promise<Configuration | undefined> =>
    this.op<Configuration | undefined>("GET", `${CONFIGS}/{configurationName}`, params);

  /** Updates a configuration of a server. */
  configurationsCreateOrUpdate = (
    params: ConfigurationScope & { body: Configuration }
  ): Promise<Configuration | undefined> =>
    this.op<Configuration | undefined>("PUT", `${CONFIGS}/{configurationName}`, params);

  /** Lists all the databases in a given server. */
  databasesListByServer = (params: ServerScope): Promise<DatabaseListResult | undefined> =>
    this.op<DatabaseListResult | undefined>("GET", DATABASES, params);

  /** Gets information about a database. */
  databasesGet = (params: DatabaseScope): Promise<Database | undefined> =>
    this.op<Database | undefined>("GET", `${DATABASES}/{databaseName}`, params);

  /** Creates a new database or updates an existing database. */
  databasesCreateOrUpdate = (params: DatabaseScope & { body: Database }): Promise<Database | undefined> =>
    this.op<Database | undefined>("PUT", `${DATABASES}/{databaseName}`, params);

  /** Deletes a database. */
  databasesDelete = (params: DatabaseScope): Promise<void> =>
    this.op<void>("DELETE", `${DATABASES}/{databaseName}`, params);

  /** Lists all the firewall rules in a given server. */
  firewallRulesListByServer = (params: ServerScope): Promise<FirewallRuleListResult | undefined> =>
    this.op<FirewallRuleListResult | undefined>("GET", FIREWALL, params);

  /** Gets information about a server firewall rule. */
  firewallRulesGet = (params: FirewallRuleScope): Promise<FirewallRule | undefined> =>
    this.op<FirewallRule | undefined>("GET", `${FIREWALL}/{firewallRuleName}`, params);

  /** Creates a new firewall rule or updates an existing firewall rule. */
  firewallRulesCreateOrUpdate = (
    params: FirewallRuleScope & { body: FirewallRule }
  ): Promise<FirewallRule | undefined> =>
    this.op<FirewallRule | undefined>("PUT", `${FIREWALL}/{firewallRuleName}`, params);

  /** Deletes a server firewall rule. */
  firewallRulesDelete = (params: FirewallRuleScope): Promise<void> =>
    this.op<void>("DELETE", `${FIREWALL}/{firewallRuleName}`, params);

  /** Lists all the log files in a given server. */
  logFilesListByServer = (params: ServerScope): Promise<LogFileListResult | undefined> =>
    this.op<LogFileListResult | undefined>("GET", `${SERVER}/logFiles`, params);

  /** Lists all the replicas for a given server. */
  replicasListByServer = (params: ServerScope): Promise<ServerListResult | undefined> =>
    this.op<ServerListResult | undefined>("GET", `${SERVER}/replicas`, params);

  /** Gets a server's security alert policy. */
  serverSecurityAlertPoliciesGet = (
    params: SecurityAlertPolicyScope
  ): Promise<ServerSecurityAlertPolicy | undefined> =>
    this.op<ServerSecurityAlertPolicy | undefined>("GET", `${POLICIES}/{securityAlertPolicyName}`, params);

  /** Creates or updates a threat detection policy. */
  serverSecurityAlertPoliciesCreateOrUpdate = (
    params: SecurityAlertPolicyScope & { body: ServerSecurityAlertPolicy }
  ): Promise<ServerSecurityAlertPolicy | undefined> =>
    this.op<ServerSecurityAlertPolicy | undefined>("PUT", `${POLICIES}/{securityAlertPolicyName}`, params);

  /** Gets a list of virtual network rules in a server. */
  virtualNetworkRulesListByServer = (params: ServerScope): Promise<VirtualNetworkRuleListResult | undefined> =>
    this.op<VirtualNetworkRuleListResult | undefined>("GET", VNET, params);

  /** Gets a virtual network rule. */
  virtualNetworkRulesGet = (params: VirtualNetworkRuleScope): Promise<VirtualNetworkRule | undefined> =>
    this.op<VirtualNetworkRule | undefined>("GET", `${VNET}/{virtualNetworkRuleName}`, params);

  /** Creates or updates an existing virtual network rule. */
  virtualNetworkRulesCreateOrUpdate = (
    params: VirtualNetworkRuleScope & { body: VirtualNetworkRule }
  ): Promise<VirtualNetworkRule | undefined> =>
    this.op<VirtualNetworkRule | undefined>("PUT", `${VNET}/{virtualNetworkRuleName}`, params);

  /** Deletes the virtual network rule with the given name. */
  virtualNetworkRulesDelete = (params: VirtualNetworkRuleScope): Promise<void> =>
    this.op<void>("DELETE", `${VNET}/{virtualNetworkRuleName}`, params);
}

export function createClient(options: ClientOptions = {}): MySqlManagementClient {
  return new MySqlManagementClient(options);
}
