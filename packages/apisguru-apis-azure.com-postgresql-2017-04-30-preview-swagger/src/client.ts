/**
 * Zero-dependency TypeScript SDK for the Azure Database for PostgreSQL
 * management API (`apisguru-apis-azure.com-postgresql-2017-04-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DBforPostgreSQL/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability",
    operationId: "CheckNameAvailability_Execute",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/locations/{locationName}/performanceTiers",
    operationId: "LocationBasedPerformanceTier_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/performanceTiers",
    operationId: "PerformanceTiers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/servers",
    operationId: "Servers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers",
    operationId: "Servers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}",
    operationId: "Servers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}",
    operationId: "Servers_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}",
    operationId: "Servers_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}",
    operationId: "Servers_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations",
    operationId: "Configurations_ListByServer",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations/{configurationName}",
    operationId: "Configurations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/configurations/{configurationName}",
    operationId: "Configurations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases",
    operationId: "Databases_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}",
    operationId: "Databases_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules",
    operationId: "FirewallRules_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}",
    operationId: "FirewallRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/logFiles",
    operationId: "LogFiles_ListByServer",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Enable ssl enforcement or not when connect to server. */
export type SslEnforcement = "Enabled" | "Disabled";

/** The version of a server. */
export type ServerVersion = "9.5" | "9.6";

/** The tier of the particular SKU. */
export type SkuTier = "Basic" | "Standard";

/** A state of a server that is visible to user. */
export type ServerState = "Ready" | "Dropping" | "Disabled";

/** The mode to create a new server. */
export type CreateMode = "Default" | "PointInTimeRestore";

/** Resource properties shared by all ARM proxy resources. */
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

/** Billing information related properties of a server. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: SkuTier;
}

/** The properties of a server. */
export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageMB?: number;
  readonly userVisibleState?: ServerState;
  readonly version?: ServerVersion;
}

/** Represents a server. */
export interface Server extends TrackedResource {
  readonly properties?: ServerProperties;
  readonly sku?: Sku;
}

/**
 * The properties used to create a new server.
 *
 * `createMode: "Default"` requires `administratorLogin` and
 * `administratorLoginPassword`; `createMode: "PointInTimeRestore"` requires
 * `sourceServerId` and `restorePointInTime`.
 */
export interface ServerPropertiesForCreate {
  readonly createMode: CreateMode;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageMB?: number;
  readonly version?: ServerVersion;
  readonly administratorLogin?: string;
  readonly administratorLoginPassword?: string;
  readonly sourceServerId?: string;
  readonly restorePointInTime?: string;
}

/** The properties used to create a new server with the default mode. */
export interface ServerPropertiesForDefaultCreate extends ServerPropertiesForCreate {
  readonly createMode: "Default";
  readonly administratorLogin: string;
  readonly administratorLoginPassword: string;
}

/** The properties to create a new server by restoring from a backup. */
export interface ServerPropertiesForRestore extends ServerPropertiesForCreate {
  readonly createMode: "PointInTimeRestore";
  readonly restorePointInTime: string;
  readonly sourceServerId: string;
}

/** Represents a server to be created. */
export interface ServerForCreate {
  readonly location: string;
  readonly properties: ServerPropertiesForCreate;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The properties that can be updated for a server. */
export interface ServerUpdateProperties {
  readonly administratorLoginPassword?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageMB?: number;
  readonly version?: ServerVersion;
}

/** Parameters allowed to update for a server. */
export interface ServerUpdateParameters {
  readonly properties?: ServerUpdateProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** A list of servers. */
export interface ServerListResult {
  readonly value?: readonly Server[];
}

/** The properties of a configuration. */
export interface ConfigurationProperties {
  readonly allowedValues?: string;
  readonly dataType?: string;
  readonly defaultValue?: string;
  readonly description?: string;
  readonly source?: string;
  readonly value?: string;
}

/** Represents a Configuration. */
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

/** Represents a Database. */
export interface Database extends ProxyResource {
  readonly properties?: DatabaseProperties;
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** The properties of a server firewall rule. */
export interface FirewallRuleProperties {
  readonly endIpAddress: string;
  readonly startIpAddress: string;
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
  readonly createdTime?: string;
  readonly lastModifiedTime?: string;
  readonly name?: string;
  readonly sizeInKB?: number;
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

/** Represents a resource name availability. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Request from client to check resource name availability. */
export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation definition. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: "NotSpecified" | "user" | "system";
  readonly properties?: Record<string, unknown>;
}

/** A list of resource provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Service level objectives for a performance tier. */
export interface PerformanceTierServiceLevelObjectives {
  readonly dtu?: number;
  readonly edition?: string;
  readonly id?: string;
  readonly storageMB?: number;
}

/** Performance tier properties. */
export interface PerformanceTierProperties {
  readonly backupRetentionDays?: number;
  readonly id?: string;
  readonly serviceLevelObjectives?: readonly PerformanceTierServiceLevelObjectives[];
}

/** A list of performance tiers. */
export interface PerformanceTierListResult {
  readonly value?: readonly PerformanceTierProperties[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id for convenience calls. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by operations without path parameters. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by location-scoped operations. */
export interface LocationParams extends SubscriptionParams {
  locationName: string;
}

/** Options accepted by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by server-scoped operations. */
export interface ServerParams extends ResourceGroupParams {
  serverName: string;
}

/** Options accepted by configuration-scoped operations. */
export interface ConfigurationParams extends ServerParams {
  configurationName: string;
}

/** Options accepted by database-scoped operations. */
export interface DatabaseParams extends ServerParams {
  databaseName: string;
}

/** Options accepted by firewall-rule-scoped operations. */
export interface FirewallRuleParams extends ServerParams {
  firewallRuleName: string;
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
const DEFAULT_API_VERSION = "2017-04-30-preview";
const PROVIDER = "Microsoft.DBforPostgreSQL";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * const client = new OrchidClient({ accessToken: token });
 * const servers = await client.serversList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** Default subscription used when a call does not supply one. */
  readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  private sub(params: SubscriptionParams): string {
    return encodeSegment(params.subscriptionId, "subscriptionId");
  }

  private group(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${this.sub(params)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/${PROVIDER}`
    );
  }

  private serverPath(params: ServerParams): string {
    return `${this.group(params)}/servers/${encodeSegment(params.serverName, "serverName")}`;
  }

  /** `GET /providers/Microsoft.DBforPostgreSQL/operations` — list available REST API operations. */
  async operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      `/providers/${PROVIDER}/operations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability`. */
  async checkNameAvailabilityExecute(
    params: SubscriptionParams,
    body: NameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<NameAvailability> {
    return this.request<NameAvailability>(
      "POST",
      `/subscriptions/${this.sub(params)}/providers/${PROVIDER}/checkNameAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../locations/{locationName}/performanceTiers` — list performance tiers at a location. */
  async locationBasedPerformanceTierList(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<PerformanceTierListResult> {
    return this.request<PerformanceTierListResult>(
      "GET",
      `/subscriptions/${this.sub(params)}/providers/${PROVIDER}/locations/${encodeSegment(params.locationName, "locationName")}/performanceTiers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/performanceTiers`. */
  async performanceTiersList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PerformanceTierListResult> {
    return this.request<PerformanceTierListResult>(
      "GET",
      `/subscriptions/${this.sub(params)}/providers/${PROVIDER}/performanceTiers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/servers`. */
  async serversList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ServerListResult> {
    return this.request<ServerListResult>(
      "GET",
      `/subscriptions/${this.sub(params)}/providers/${PROVIDER}/servers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers`. */
  async serversListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ServerListResult> {
    return this.request<ServerListResult>(
      "GET",
      `${this.group(params)}/servers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}` — get information about a server. */
  async serversGet(params: ServerParams, options: RequestOptions = {}): Promise<Server> {
    return this.request<Server>(
      "GET",
      this.serverPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../servers/{serverName}` — create a new server or overwrite an existing one. */
  async serversCreate(
    params: ServerParams,
    body: ServerForCreate,
    options: RequestOptions = {}
  ): Promise<Server> {
    return this.request<Server>(
      "PUT",
      this.serverPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../servers/{serverName}` — update an existing server. */
  async serversUpdate(
    params: ServerParams,
    body: ServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Server> {
    return this.request<Server>(
      "PATCH",
      this.serverPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../servers/{serverName}` — delete a server. */
  async serversDelete(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.serverPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}/configurations`. */
  async configurationsListByServer(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<ConfigurationListResult> {
    return this.request<ConfigurationListResult>(
      "GET",
      `${this.serverPath(params)}/configurations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../configurations/{configurationName}`. */
  async configurationsGet(params: ConfigurationParams, options: RequestOptions = {}): Promise<Configuration> {
    return this.request<Configuration>(
      "GET",
      `${this.serverPath(params)}/configurations/${encodeSegment(params.configurationName, "configurationName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../configurations/{configurationName}`. */
  async configurationsCreateOrUpdate(
    params: ConfigurationParams,
    body: Configuration,
    options: RequestOptions = {}
  ): Promise<Configuration> {
    return this.request<Configuration>(
      "PUT",
      `${this.serverPath(params)}/configurations/${encodeSegment(params.configurationName, "configurationName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../servers/{serverName}/databases`. */
  async databasesListByServer(params: ServerParams, options: RequestOptions = {}): Promise<DatabaseListResult> {
    return this.request<DatabaseListResult>(
      "GET",
      `${this.serverPath(params)}/databases`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../databases/{databaseName}`. */
  async databasesGet(params: DatabaseParams, options: RequestOptions = {}): Promise<Database> {
    return this.request<Database>(
      "GET",
      `${this.serverPath(params)}/databases/${encodeSegment(params.databaseName, "databaseName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../databases/{databaseName}`. */
  async databasesCreateOrUpdate(
    params: DatabaseParams,
    body: Database,
    options: RequestOptions = {}
  ): Promise<Database> {
    return this.request<Database>(
      "PUT",
      `${this.serverPath(params)}/databases/${encodeSegment(params.databaseName, "databaseName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../databases/{databaseName}`. */
  async databasesDelete(params: DatabaseParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.serverPath(params)}/databases/${encodeSegment(params.databaseName, "databaseName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}/firewallRules`. */
  async firewallRulesListByServer(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<FirewallRuleListResult> {
    return this.request<FirewallRuleListResult>(
      "GET",
      `${this.serverPath(params)}/firewallRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../firewallRules/{firewallRuleName}`. */
  async firewallRulesGet(params: FirewallRuleParams, options: RequestOptions = {}): Promise<FirewallRule> {
    return this.request<FirewallRule>(
      "GET",
      `${this.serverPath(params)}/firewallRules/${encodeSegment(params.firewallRuleName, "firewallRuleName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../firewallRules/{firewallRuleName}`. */
  async firewallRulesCreateOrUpdate(
    params: FirewallRuleParams,
    body: FirewallRule,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.request<FirewallRule>(
      "PUT",
      `${this.serverPath(params)}/firewallRules/${encodeSegment(params.firewallRuleName, "firewallRuleName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../firewallRules/{firewallRuleName}`. */
  async firewallRulesDelete(params: FirewallRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.serverPath(params)}/firewallRules/${encodeSegment(params.firewallRuleName, "firewallRuleName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../servers/{serverName}/logFiles`. */
  async logFilesListByServer(params: ServerParams, options: RequestOptions = {}): Promise<LogFileListResult> {
    return this.request<LogFileListResult>(
      "GET",
      `${this.serverPath(params)}/logFiles`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
