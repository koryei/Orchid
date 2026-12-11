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

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const AZURE = "/providers/Microsoft.DBforMariaDB";
const OPS = `${AZURE}/operations`;
const CHECK = `${SUB}${AZURE}/checkNameAvailability`;
const TIERS = `${SUB}${AZURE}/locations/{locationName}/performanceTiers`;
const SERVERS = `${SUB}${AZURE}/servers`;
const RG_SERVERS = `${RG}${AZURE}/servers`;
const SERVER = `${RG_SERVERS}/{serverName}`;
const CONFIG = `${SERVER}/configurations`;
const CONFIG_NAME = `${CONFIG}/{configurationName}`;
const DATABASES = `${SERVER}/databases`;
const DATABASE = `${DATABASES}/{databaseName}`;
const FIREWALL = `${SERVER}/firewallRules`;
const FIREWALL_RULE = `${FIREWALL}/{firewallRuleName}`;
const LOG_FILES = `${SERVER}/logFiles`;
const REPLICAS = `${SERVER}/replicas`;
const RESTART = `${SERVER}/restart`;
const ALERT = `${SERVER}/securityAlertPolicies/{securityAlertPolicyName}`;
const VNET = `${SERVER}/virtualNetworkRules`;
const VNET_RULE = `${VNET}/{virtualNetworkRuleName}`;

type Route = readonly [method: string, path: string, operationId: string];

const ROUTES: readonly Route[] = [
  ["GET", OPS, "Operations_List"],
  ["POST", CHECK, "CheckNameAvailability_Execute"],
  ["GET", TIERS, "LocationBasedPerformanceTier_List"],
  ["GET", SERVERS, "Servers_List"],
  ["GET", RG_SERVERS, "Servers_ListByResourceGroup"],
  ["DELETE", SERVER, "Servers_Delete"],
  ["GET", SERVER, "Servers_Get"],
  ["PATCH", SERVER, "Servers_Update"],
  ["PUT", SERVER, "Servers_Create"],
  ["GET", CONFIG, "Configurations_ListByServer"],
  ["GET", CONFIG_NAME, "Configurations_Get"],
  ["PUT", CONFIG_NAME, "Configurations_CreateOrUpdate"],
  ["GET", DATABASES, "Databases_ListByServer"],
  ["DELETE", DATABASE, "Databases_Delete"],
  ["GET", DATABASE, "Databases_Get"],
  ["PUT", DATABASE, "Databases_CreateOrUpdate"],
  ["GET", FIREWALL, "FirewallRules_ListByServer"],
  ["DELETE", FIREWALL_RULE, "FirewallRules_Delete"],
  ["GET", FIREWALL_RULE, "FirewallRules_Get"],
  ["PUT", FIREWALL_RULE, "FirewallRules_CreateOrUpdate"],
  ["GET", LOG_FILES, "LogFiles_ListByServer"],
  ["GET", REPLICAS, "Replicas_ListByServer"],
  ["POST", RESTART, "Servers_Restart"],
  ["GET", ALERT, "ServerSecurityAlertPolicies_Get"],
  ["PUT", ALERT, "ServerSecurityAlertPolicies_CreateOrUpdate"],
  ["GET", VNET, "VirtualNetworkRules_ListByServer"],
  ["DELETE", VNET_RULE, "VirtualNetworkRules_Delete"],
  ["GET", VNET_RULE, "VirtualNetworkRules_Get"],
  ["PUT", VNET_RULE, "VirtualNetworkRules_CreateOrUpdate"],
];

/** 100% of the operations defined in the MariaDB OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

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
  /** Async OAuth token source; concurrent callers share one in-flight refresh. */
  tokenProvider?: () => Promise<string>;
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
const RETRYABLE: readonly number[] = [429, 502, 503, 504];
const CRLF = /[\r\n\u0000]/;
const SEGMENT_BREAK = /[/\\\r\n\u0000]/;
const UNSAFE_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const MAX_DEPTH = 64;
const MAX_NODES = 20_000;
const MAX_CHARS = 8 * 1024 * 1024;
const MAX_DECODE_ROUNDS = 4;
const REDACTED = "[redacted]";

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

/** True for keys that would pollute object prototypes when merged. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.includes(key);
}

/** Reject header values containing CRLF or NUL bytes (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Recursively copy plain data, dropping `__proto__`/`constructor`/`prototype`
 * keys and bounding depth, node count and payload size (denial-of-service guard).
 */
export function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting depth exceeded");
  }
  if (typeof value === "string") {
    if (value.length > MAX_CHARS) {
      throw new Error("Payload too large");
    }
    return value;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_NODES) {
      throw new Error("Payload too large");
    }
    return value.map((entry) => sanitizeValue(entry, depth + 1));
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_NODES) {
    throw new Error("Payload too large");
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, entry] of entries) {
    if (isUnsafeKey(key)) {
      continue;
    }
    out[key] = sanitizeValue(entry, depth + 1);
  }
  return out;
}

/** Remove every occurrence of the bearer token from a diagnostic string. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join(REDACTED);
}

/** Build a single-flight token refresher: concurrent callers share one promise. */
export function createTokenRefresher(provider: () => Promise<string>): () => Promise<string> {
  let inFlight: Promise<string> | null = null;
  return (): Promise<string> => {
    if (inFlight === null) {
      inFlight = provider().finally(() => {
        inFlight = null;
      });
    }
    return inFlight;
  };
}

/**
 * True for path parameter values that could escape their segment: dot
 * segments, literal or percent-encoded separators (`/`, `\`) and CRLF/NUL
 * control bytes, including multiply-encoded payloads such as `%252e%252e%252f`.
 * Values without a separator, like `%2e%2e`, are safe because `fillPath`
 * percent-encodes them again (`%252e%252e`) and they cannot traverse.
 */
export function isUnsafePathSegment(value: string): boolean {
  if (value === "." || value === ".." || SEGMENT_BREAK.test(value)) {
    return true;
  }
  let decoded = value;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return true;
    }
    if (next === decoded) {
      return false;
    }
    decoded = next;
    if (SEGMENT_BREAK.test(decoded)) {
      return true;
    }
  }
  return false;
}

/** Fill a path template, rejecting traversal segments, encoded slashes and CRLF. */
export function fillPath(template: string, values: readonly (string | undefined)[]): string {
  let index = 0;
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[index++];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (isUnsafePathSegment(value)) {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
  if (text.length > MAX_CHARS) {
    throw new ApiError("Response body too large", ok ? 200 : 0, undefined);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, undefined);
    }
    return undefined;
  }
  return ok ? sanitizeValue(parsed) : parsed;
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
  private tokenValue: string | undefined;
  private readonly refresh: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenValue = options.token;
    this.refresh = options.tokenProvider ? createTokenRefresher(options.tokenProvider) : undefined;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const baseUrl = new URL(base);
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isUnsafeKey(key)) {
        throw new Error("Unsafe query parameter name rejected");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.DBforMariaDB/operations` - list available REST operations. */
  listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.req<OperationListResult>("GET", OPS, [], o);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/checkNameAvailability`. */
  checkNameAvailability(
    s: string,
    body: NameAvailabilityRequest,
    o: RequestOptions = {}
  ): Promise<NameAvailability> {
    return this.req<NameAvailability>("POST", CHECK, [s], o, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/locations/{locationName}/performanceTiers`. */
  listPerformanceTiers(
    s: string,
    locationName: string,
    o: RequestOptions = {}
  ): Promise<PerformanceTierListResult> {
    return this.req<PerformanceTierListResult>("GET", TIERS, [s, locationName], o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMariaDB/servers`. */
  listServers(s: string, o: RequestOptions = {}): Promise<ServerListResult> {
    return this.req<ServerListResult>("GET", SERVERS, [s], o);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers`. */
  listServersByResourceGroup(
    s: string,
    g: string,
    o: RequestOptions = {}
  ): Promise<ServerListResult> {
    return this.req<ServerListResult>("GET", RG_SERVERS, [s, g], o);
  }

  /** `GET .../servers/{serverName}` - gets information about a server. */
  getServer(s: string, g: string, n: string, o: RequestOptions = {}): Promise<Server> {
    return this.req<Server>("GET", SERVER, [s, g, n], o);
  }

  /** `PUT .../servers/{serverName}` - creates or updates a server. */
  createServer(
    s: string,
    g: string,
    n: string,
    body: ServerForCreate,
    o: RequestOptions = {}
  ): Promise<Server> {
    return this.req<Server>("PUT", SERVER, [s, g, n], o, body);
  }

  /** `PATCH .../servers/{serverName}` - updates an existing server. */
  updateServer(
    s: string,
    g: string,
    n: string,
    body: ServerUpdateParameters,
    o: RequestOptions = {}
  ): Promise<Server> {
    return this.req<Server>("PATCH", SERVER, [s, g, n], o, body);
  }

  /** `DELETE .../servers/{serverName}` - deletes a server. */
  deleteServer(s: string, g: string, n: string, o: RequestOptions = {}): Promise<void> {
    return this.req<void>("DELETE", SERVER, [s, g, n], o);
  }

  /** `POST .../servers/{serverName}/restart` - restarts a server. */
  restartServer(s: string, g: string, n: string, o: RequestOptions = {}): Promise<void> {
    return this.req<void>("POST", RESTART, [s, g, n], o);
  }

  /** `GET .../servers/{serverName}/configurations`. */
  listConfigurations(
    s: string,
    g: string,
    n: string,
    o: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    return this.req<ConfigurationListResult>("GET", CONFIG, [s, g, n], o);
  }

  /** `GET .../servers/{serverName}/configurations/{configurationName}`. */
  getConfiguration(
    s: string,
    g: string,
    n: string,
    c: string,
    o: RequestOptions = {}
  ): Promise<Configuration> {
    return this.req<Configuration>("GET", CONFIG_NAME, [s, g, n, c], o);
  }

  /** `PUT .../servers/{serverName}/configurations/{configurationName}`. */
  createOrUpdateConfiguration(
    s: string,
    g: string,
    n: string,
    c: string,
    body: Configuration,
    o: RequestOptions = {}
  ): Promise<Configuration> {
    return this.req<Configuration>("PUT", CONFIG_NAME, [s, g, n, c], o, body);
  }

  /** `GET .../servers/{serverName}/databases`. */
  listDatabases(
    s: string,
    g: string,
    n: string,
    o: RequestOptions = {}
  ): Promise<DatabaseListResult> {
    return this.req<DatabaseListResult>("GET", DATABASES, [s, g, n], o);
  }

  /** `GET .../servers/{serverName}/databases/{databaseName}`. */
  getDatabase(
    s: string,
    g: string,
    n: string,
    d: string,
    o: RequestOptions = {}
  ): Promise<Database> {
    return this.req<Database>("GET", DATABASE, [s, g, n, d], o);
  }

  /** `PUT .../servers/{serverName}/databases/{databaseName}`. */
  createOrUpdateDatabase(
    s: string,
    g: string,
    n: string,
    d: string,
    body: Database,
    o: RequestOptions = {}
  ): Promise<Database> {
    return this.req<Database>("PUT", DATABASE, [s, g, n, d], o, body);
  }

  /** `DELETE .../servers/{serverName}/databases/{databaseName}`. */
  deleteDatabase(
    s: string,
    g: string,
    n: string,
    d: string,
    o: RequestOptions = {}
  ): Promise<void> {
    return this.req<void>("DELETE", DATABASE, [s, g, n, d], o);
  }

  /** `GET .../servers/{serverName}/firewallRules`. */
  listFirewallRules(
    s: string,
    g: string,
    n: string,
    o: RequestOptions = {}
  ): Promise<FirewallRuleListResult> {
    return this.req<FirewallRuleListResult>("GET", FIREWALL, [s, g, n], o);
  }

  /** `GET .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  getFirewallRule(
    s: string,
    g: string,
    n: string,
    f: string,
    o: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.req<FirewallRule>("GET", FIREWALL_RULE, [s, g, n, f], o);
  }

  /** `PUT .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  createOrUpdateFirewallRule(
    s: string,
    g: string,
    n: string,
    f: string,
    body: FirewallRule,
    o: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.req<FirewallRule>("PUT", FIREWALL_RULE, [s, g, n, f], o, body);
  }

  /** `DELETE .../servers/{serverName}/firewallRules/{firewallRuleName}`. */
  deleteFirewallRule(
    s: string,
    g: string,
    n: string,
    f: string,
    o: RequestOptions = {}
  ): Promise<void> {
    return this.req<void>("DELETE", FIREWALL_RULE, [s, g, n, f], o);
  }

  /** `GET .../servers/{serverName}/logFiles`. */
  listLogFiles(
    s: string,
    g: string,
    n: string,
    o: RequestOptions = {}
  ): Promise<LogFileListResult> {
    return this.req<LogFileListResult>("GET", LOG_FILES, [s, g, n], o);
  }

  /** `GET .../servers/{serverName}/replicas`. */
  listReplicas(s: string, g: string, n: string, o: RequestOptions = {}): Promise<ServerListResult> {
    return this.req<ServerListResult>("GET", REPLICAS, [s, g, n], o);
  }

  /** `GET .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`. */
  getSecurityAlertPolicy(
    s: string,
    g: string,
    n: string,
    p: string,
    o: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    return this.req<ServerSecurityAlertPolicy>("GET", ALERT, [s, g, n, p], o);
  }

  /** `PUT .../servers/{serverName}/securityAlertPolicies/{securityAlertPolicyName}`. */
  createOrUpdateSecurityAlertPolicy(
    s: string,
    g: string,
    n: string,
    p: string,
    body: ServerSecurityAlertPolicy,
    o: RequestOptions = {}
  ): Promise<ServerSecurityAlertPolicy> {
    return this.req<ServerSecurityAlertPolicy>("PUT", ALERT, [s, g, n, p], o, body);
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules`. */
  listVirtualNetworkRules(
    s: string,
    g: string,
    n: string,
    o: RequestOptions = {}
  ): Promise<VirtualNetworkRuleListResult> {
    return this.req<VirtualNetworkRuleListResult>("GET", VNET, [s, g, n], o);
  }

  /** `GET .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  getVirtualNetworkRule(
    s: string,
    g: string,
    n: string,
    v: string,
    o: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.req<VirtualNetworkRule>("GET", VNET_RULE, [s, g, n, v], o);
  }

  /** `PUT .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  createOrUpdateVirtualNetworkRule(
    s: string,
    g: string,
    n: string,
    v: string,
    body: VirtualNetworkRule,
    o: RequestOptions = {}
  ): Promise<VirtualNetworkRule> {
    return this.req<VirtualNetworkRule>("PUT", VNET_RULE, [s, g, n, v], o, body);
  }

  /** `DELETE .../servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}`. */
  deleteVirtualNetworkRule(
    s: string,
    g: string,
    n: string,
    v: string,
    o: RequestOptions = {}
  ): Promise<void> {
    return this.req<void>("DELETE", VNET_RULE, [s, g, n, v], o);
  }

  private async req<T>(
    method: string,
    template: string,
    values: readonly (string | undefined)[],
    o: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const result = await this.sendRaw(method, fillPath(template, values), { body, signal: o.signal });
    return result.data as T;
  }

  private async currentToken(): Promise<string | undefined> {
    if (this.refresh === undefined) {
      return this.tokenValue;
    }
    try {
      this.tokenValue = await this.refresh();
    } catch {
      throw new Error("OAuth token refresh failed");
    }
    return this.tokenValue;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText =
      options.body === undefined ? undefined : JSON.stringify(sanitizeValue(options.body));
    const token = await this.currentToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(name), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecret(`HTTP ${response.status} for ${method} ${path}`, token),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(redactSecret(`${message} (${method} ${path})`, token));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactSecret(lastError.message, token));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    return Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 2_000)
      : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new MariaDBClient(options)`. */
export function createClient(options: ClientOptions = {}): MariaDBClient {
  return new MariaDBClient(options);
}
