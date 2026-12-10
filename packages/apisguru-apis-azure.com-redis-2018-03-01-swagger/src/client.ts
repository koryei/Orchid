/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache management API
 * (`apisguru-apis-azure.com-redis-2018-03-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Cache/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/CheckNameAvailability",
    operationId: "Redis_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis",
    operationId: "Redis_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis",
    operationId: "Redis_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules",
    operationId: "FirewallRules_ListByRedisResource",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "FirewallRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "FirewallRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "FirewallRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/patchSchedules",
    operationId: "PatchSchedules_ListByRedisResource",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}",
    operationId: "Redis_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/export",
    operationId: "Redis_ExportData",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/forceReboot",
    operationId: "Redis_ForceReboot",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/import",
    operationId: "Redis_ImportData",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers",
    operationId: "LinkedServer_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
    operationId: "LinkedServer_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
    operationId: "LinkedServer_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/linkedServers/{linkedServerName}",
    operationId: "LinkedServer_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
    operationId: "Redis_ListKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listUpgradeNotifications",
    operationId: "Redis_ListUpgradeNotifications",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/{default}",
    operationId: "PatchSchedules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/{default}",
    operationId: "PatchSchedules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/{default}",
    operationId: "PatchSchedules_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/regenerateKey",
    operationId: "Redis_RegenerateKey",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** ARM resource identity fields shared by every Redis resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Redis cache access keys. */
export interface RedisAccessKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** SKU parameters supplied to the create Redis operation. */
export interface Sku {
  readonly name: "Basic" | "Standard" | "Premium";
  readonly family: "C" | "P";
  readonly capacity: number;
}

/** Common create/update/get properties of a Redis cache. */
export interface RedisCommonProperties {
  readonly enableNonSslPort?: boolean;
  readonly minimumTlsVersion?: "1.0" | "1.1" | "1.2";
  readonly redisConfiguration?: Record<string, string>;
  readonly shardCount?: number;
  readonly tenantSettings?: Record<string, string>;
}

/** Properties supplied to the create Redis operation. */
export interface RedisCreateProperties extends RedisCommonProperties {
  readonly sku: Sku;
  readonly staticIP?: string;
  readonly subnetId?: string;
}

/** Properties of a Redis cache as returned by the service. */
export interface RedisProperties extends RedisCreateProperties {
  readonly accessKeys?: RedisAccessKeys;
  readonly hostName?: string;
  readonly linkedServers?: readonly RedisLinkedServer[];
  readonly port?: number;
  readonly provisioningState?: string;
  readonly redisVersion?: string;
  readonly sslPort?: number;
}

/** A single Redis item in a list or get operation. */
export interface RedisResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties: RedisProperties;
  readonly zones?: readonly string[];
}

/** Patchable properties of a Redis cache. */
export interface RedisUpdateProperties extends RedisCommonProperties {
  readonly sku?: Sku;
}

/** Parameters supplied to the update Redis operation. */
export interface RedisUpdateParameters {
  readonly properties?: RedisUpdateProperties;
  readonly tags?: Record<string, string>;
}

/** Parameters supplied to the create Redis operation. */
export interface RedisCreateParameters {
  readonly location: string;
  readonly properties: RedisCreateProperties;
  readonly tags?: Record<string, string>;
  readonly zones?: readonly string[];
}

/** The response of the list Redis operation. */
export interface RedisListResult {
  readonly nextLink?: string;
  readonly value?: readonly RedisResource[];
}

/** Parameters body to pass for resource name availability check. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** A firewall rule on a Redis cache. */
export interface RedisFirewallRule extends Resource {
  readonly properties: RedisFirewallRuleProperties;
}

/** Specifies a range of IP addresses permitted to connect to the cache. */
export interface RedisFirewallRuleProperties {
  readonly startIP: string;
  readonly endIP: string;
}

/** Parameters required for creating a firewall rule on a Redis cache. */
export interface RedisFirewallRuleCreateParameters {
  readonly properties: RedisFirewallRuleProperties;
}

/** The response of the list firewall rules Redis operation. */
export interface RedisFirewallRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RedisFirewallRule[];
}

/** Patch schedule entry for a Premium Redis cache. */
export interface ScheduleEntry {
  readonly dayOfWeek:
    | "Monday"
    | "Tuesday"
    | "Wednesday"
    | "Thursday"
    | "Friday"
    | "Saturday"
    | "Sunday"
    | "Everyday"
    | "Weekend";
  readonly maintenanceWindow?: string;
  readonly startHourUtc: number;
}

/** List of patch schedules for a Redis cache. */
export interface ScheduleEntries {
  readonly scheduleEntries: readonly ScheduleEntry[];
}

/** Response to put/get patch schedules for a Redis cache. */
export interface RedisPatchSchedule extends Resource {
  readonly properties: ScheduleEntries;
}

/** The response of the list patch schedules Redis operation. */
export interface RedisPatchScheduleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RedisPatchSchedule[];
}

/** Parameters for Redis export operation. */
export interface ExportRDBParameters {
  readonly container: string;
  readonly prefix: string;
  readonly format?: string;
}

/** Parameters for Redis import operation. */
export interface ImportRDBParameters {
  readonly files: readonly string[];
  readonly format?: string;
}

/** Specifies which Redis node(s) to reboot. */
export interface RedisRebootParameters {
  readonly rebootType: "PrimaryNode" | "SecondaryNode" | "AllNodes";
  readonly shardId?: number;
}

/** Response to force reboot for a Redis cache. */
export interface RedisForceRebootResponse {
  readonly message?: string;
}

/** Specifies which Redis access keys to reset. */
export interface RedisRegenerateKeyParameters {
  readonly keyType: "Primary" | "Secondary";
}

/** Linked server id. */
export interface RedisLinkedServer {
  readonly id?: string;
}

/** Create properties for a linked server. */
export interface RedisLinkedServerCreateProperties {
  readonly linkedRedisCacheId: string;
  readonly linkedRedisCacheLocation: string;
  readonly serverRole: "Primary" | "Secondary";
}

/** Properties of a linked server returned in get/put responses. */
export interface RedisLinkedServerProperties extends RedisLinkedServerCreateProperties {
  readonly provisioningState?: string;
}

/** Parameter required for creating a linked server to a Redis cache. */
export interface RedisLinkedServerCreateParameters {
  readonly properties: RedisLinkedServerCreateProperties;
}

/** Response to put/get linked server (with properties) for a Redis cache. */
export interface RedisLinkedServerWithProperties extends Resource {
  readonly properties?: RedisLinkedServerProperties;
}

/** List of linked servers (with properties) of a Redis cache. */
export interface RedisLinkedServerWithPropertiesList {
  readonly nextLink?: string;
  readonly value?: readonly RedisLinkedServerWithProperties[];
}

/** REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Properties of an upgrade notification. */
export interface UpgradeNotification {
  readonly name?: string;
  readonly timestamp?: string;
  readonly upsellNotification?: Record<string, string>;
}

/** The response of listUpgradeNotifications. */
export interface NotificationListResponse {
  readonly nextLink?: string;
  readonly value?: readonly UpgradeNotification[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one Redis cache. */
export interface CacheParams {
  readonly resourceGroupName: string;
  readonly name: string;
}

/** Parameters identifying one firewall rule of a Redis cache. */
export interface FirewallRuleParams {
  readonly resourceGroupName: string;
  readonly cacheName: string;
  readonly ruleName: string;
}

/** Parameters identifying one linked server of a Redis cache. */
export interface LinkedServerParams extends CacheParams {
  readonly linkedServerName: string;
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
const DEFAULT_API_VERSION = "2018-03-01";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache";
const RESOURCE_GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache";
const CACHE_PATH = `${RESOURCE_GROUP_PATH}/Redis/{name}`;
const DEFAULT_SCHEDULE_NAME = "default";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Redis Cache management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const caches = await client.listRedis();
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
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Cache/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Cache/operations", {}, undefined, options);
  }

  /** `POST .../CheckNameAvailability` — check Redis cache name availability. */
  async checkNameAvailability(
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>("POST", `${SUBSCRIPTION_PATH}/CheckNameAvailability`, {}, body, options);
  }

  /** `GET .../Microsoft.Cache/Redis` — list every cache in the subscription. */
  async listRedis(options: RequestOptions = {}): Promise<RedisListResult> {
    return this.request<RedisListResult>("GET", `${SUBSCRIPTION_PATH}/Redis`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../Redis` — list caches in a group. */
  async listRedisByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<RedisListResult> {
    return this.request<RedisListResult>("GET", `${RESOURCE_GROUP_PATH}/Redis`, { resourceGroupName }, undefined, options);
  }

  /** `GET .../Redis/{cacheName}/firewallRules` — list firewall rules of a cache. */
  async listFirewallRules(
    cacheName: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRuleListResult> {
    return this.request<RedisFirewallRuleListResult>(
      "GET",
      `${RESOURCE_GROUP_PATH}/Redis/{cacheName}/firewallRules`,
      { resourceGroupName, cacheName },
      undefined,
      options
    );
  }

  /** `GET .../firewallRules/{ruleName}` — get a single firewall rule. */
  async getFirewallRule(params: FirewallRuleParams, options: RequestOptions = {}): Promise<RedisFirewallRule> {
    return this.request<RedisFirewallRule>(
      "GET",
      `${RESOURCE_GROUP_PATH}/Redis/{cacheName}/firewallRules/{ruleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../firewallRules/{ruleName}` — create or update a firewall rule. */
  async createOrUpdateFirewallRule(
    params: FirewallRuleParams,
    body: RedisFirewallRuleCreateParameters,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.request<RedisFirewallRule>(
      "PUT",
      `${RESOURCE_GROUP_PATH}/Redis/{cacheName}/firewallRules/{ruleName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../firewallRules/{ruleName}` — delete a firewall rule. */
  async deleteFirewallRule(params: FirewallRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${RESOURCE_GROUP_PATH}/Redis/{cacheName}/firewallRules/{ruleName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../Redis/{cacheName}/patchSchedules` — list patch schedules of a cache. */
  async listPatchSchedulesByRedisResource(
    cacheName: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RedisPatchScheduleListResult> {
    return this.request<RedisPatchScheduleListResult>(
      "GET",
      `${RESOURCE_GROUP_PATH}/Redis/{cacheName}/patchSchedules`,
      { resourceGroupName, cacheName },
      undefined,
      options
    );
  }

  /** `GET .../Redis/{name}` — get one Redis cache. */
  async getRedis(params: CacheParams, options: RequestOptions = {}): Promise<RedisResource> {
    return this.request<RedisResource>("GET", CACHE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../Redis/{name}` — create or replace a Redis cache (long running). */
  async createRedis(
    params: CacheParams,
    body: RedisCreateParameters,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.request<RedisResource>("PUT", CACHE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../Redis/{name}` — update an existing Redis cache. */
  async updateRedis(
    params: CacheParams,
    body: RedisUpdateParameters,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.request<RedisResource>("PATCH", CACHE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../Redis/{name}` — delete a Redis cache (long running). */
  async deleteRedis(params: CacheParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", CACHE_PATH, { ...params }, undefined, options);
  }

  /** `POST .../Redis/{name}/export` — export cache data to blobs (long running). */
  async exportData(params: CacheParams, body: ExportRDBParameters, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${CACHE_PATH}/export`, { ...params }, body, options);
  }

  /** `POST .../Redis/{name}/import` — import data into a cache (long running). */
  async importData(params: CacheParams, body: ImportRDBParameters, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${CACHE_PATH}/import`, { ...params }, body, options);
  }

  /** `POST .../Redis/{name}/forceReboot` — reboot Redis node(s). */
  async forceReboot(
    params: CacheParams,
    body: RedisRebootParameters,
    options: RequestOptions = {}
  ): Promise<RedisForceRebootResponse> {
    return this.request<RedisForceRebootResponse>("POST", `${CACHE_PATH}/forceReboot`, { ...params }, body, options);
  }

  /** `GET .../Redis/{name}/linkedServers` — list linked servers of a cache. */
  async listLinkedServers(
    params: CacheParams,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithPropertiesList> {
    return this.request<RedisLinkedServerWithPropertiesList>(
      "GET",
      `${CACHE_PATH}/linkedServers`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../linkedServers/{linkedServerName}` — get one linked server. */
  async getLinkedServer(
    params: LinkedServerParams,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithProperties> {
    return this.request<RedisLinkedServerWithProperties>(
      "GET",
      `${CACHE_PATH}/linkedServers/{linkedServerName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PUT .../linkedServers/{linkedServerName}` — add a linked server (long running). */
  async createLinkedServer(
    params: LinkedServerParams,
    body: RedisLinkedServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithProperties> {
    return this.request<RedisLinkedServerWithProperties>(
      "PUT",
      `${CACHE_PATH}/linkedServers/{linkedServerName}`,
      { ...params },
      body,
      options
    );
  }

  /** `DELETE .../linkedServers/{linkedServerName}` — delete a linked server. */
  async deleteLinkedServer(params: LinkedServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${CACHE_PATH}/linkedServers/{linkedServerName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `POST .../Redis/{name}/listKeys` — retrieve the cache access keys. */
  async listKeys(params: CacheParams, options: RequestOptions = {}): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>("POST", `${CACHE_PATH}/listKeys`, { ...params }, undefined, options);
  }

  /** `GET .../Redis/{name}/listUpgradeNotifications` — upgrade notifications. */
  async listUpgradeNotifications(
    params: CacheParams,
    history: number,
    options: RequestOptions = {}
  ): Promise<NotificationListResponse> {
    const template = `${CACHE_PATH}/listUpgradeNotifications`;
    const url = this.buildUrl(template, { ...params }, {
      history,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    return this.send<NotificationListResponse>("GET", url, undefined, options, template);
  }

  /** `GET .../Redis/{name}/patchSchedules/{default}` — get the patch schedule. */
  async getPatchSchedule(params: CacheParams, options: RequestOptions = {}): Promise<RedisPatchSchedule> {
    return this.request<RedisPatchSchedule>(
      "GET",
      `${CACHE_PATH}/patchSchedules/{default}`,
      { ...params, default: DEFAULT_SCHEDULE_NAME },
      undefined,
      options
    );
  }

  /** `PUT .../patchSchedules/{default}` — create or replace the patch schedule. */
  async createOrUpdatePatchSchedule(
    params: CacheParams,
    body: RedisPatchSchedule,
    options: RequestOptions = {}
  ): Promise<RedisPatchSchedule> {
    return this.request<RedisPatchSchedule>(
      "PUT",
      `${CACHE_PATH}/patchSchedules/{default}`,
      { ...params, default: DEFAULT_SCHEDULE_NAME },
      body,
      options
    );
  }

  /** `DELETE .../patchSchedules/{default}` — delete the patch schedule. */
  async deletePatchSchedule(params: CacheParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${CACHE_PATH}/patchSchedules/{default}`,
      { ...params, default: DEFAULT_SCHEDULE_NAME },
      undefined,
      options
    );
  }

  /** `POST .../Redis/{name}/regenerateKey` — regenerate a cache access key. */
  async regenerateKey(
    params: CacheParams,
    body: RedisRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>("POST", `${CACHE_PATH}/regenerateKey`, { ...params }, body, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    return this.send<T>(method, url, body, options, pathTemplate);
  }

  private async send<T>(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions,
    label: string
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${label}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
