/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache management API
 * (`apisguru-apis-azure.com-redis-2017-10-01-swagger`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis", operationId: "Redis_List" },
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

/** String map used by tags and Redis configuration dictionaries. */
export type StringMap = Record<string, string>;

/** Display metadata of one REST operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** SKU parameters supplied to the create Redis operation. */
export interface Sku {
  readonly name?: string;
  readonly family?: string;
  readonly capacity?: number;
}

/** Redis cache access keys. */
export interface RedisAccessKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Create/Update/Get common properties of the redis cache. */
export interface RedisCommonProperties {
  readonly enableNonSslPort?: boolean;
  readonly redisConfiguration?: Readonly<StringMap>;
  readonly shardCount?: number;
  readonly tenantSettings?: Readonly<StringMap>;
}

/** Properties supplied to the Create Redis operation. */
export interface RedisCreateProperties extends RedisCommonProperties {
  readonly sku?: Sku;
  readonly staticIP?: string;
  readonly subnetId?: string;
}

/** Properties of the redis cache as returned by the service. */
export interface RedisProperties extends RedisCreateProperties {
  readonly accessKeys?: RedisAccessKeys;
  readonly hostName?: string;
  readonly linkedServers?: readonly RedisLinkedServer[];
  readonly port?: number;
  readonly provisioningState?: string;
  readonly redisVersion?: string;
  readonly sslPort?: number;
}

/** Patchable properties of the redis cache. */
export interface RedisUpdateProperties extends RedisCommonProperties {
  readonly sku?: Sku;
}

/** The Resource definition shared by ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked top level resource. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<StringMap>;
}

/** Linked server Id. */
export interface RedisLinkedServer {
  readonly id?: string;
}

/** A single Redis item in List or Get operations. */
export interface RedisResource extends TrackedResource {
  readonly properties?: RedisProperties;
  readonly zones?: readonly string[];
}

/** The response of the list Redis operation. */
export interface RedisListResult {
  readonly value?: readonly RedisResource[];
  readonly nextLink?: string;
}

/** Parameters supplied to the Create Redis operation. */
export interface RedisCreateParameters {
  readonly location: string;
  readonly properties: RedisCreateProperties;
  readonly tags?: Readonly<StringMap>;
  readonly zones?: readonly string[];
}

/** Parameters supplied to the Update Redis operation. */
export interface RedisUpdateParameters {
  readonly properties?: RedisUpdateProperties;
  readonly tags?: Readonly<StringMap>;
}

/** Parameters body to pass for name availability check. */
export interface CheckNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Parameters for Redis export operation. */
export interface ExportRDBParameters {
  readonly container?: string;
  readonly format?: string;
  readonly prefix?: string;
}

/** Parameters for Redis import operation. */
export interface ImportRDBParameters {
  readonly files?: readonly string[];
  readonly format?: string;
}

/** Specifies which Redis node(s) to reboot. */
export interface RedisRebootParameters {
  readonly rebootType?: string;
  readonly shardId?: number;
}

/** Response to force reboot for Redis cache. */
export interface RedisForceRebootResponse {
  readonly message?: string;
}

/** Specifies which Redis access keys to reset. */
export interface RedisRegenerateKeyParameters {
  readonly keyType?: string;
}

/** Properties of a firewall rule on a redis cache. */
export interface RedisFirewallRuleProperties {
  readonly startIP?: string;
  readonly endIP?: string;
}

/** A firewall rule on a redis cache. */
export interface RedisFirewallRule extends Resource {
  readonly properties?: RedisFirewallRuleProperties;
}

/** Parameters required for creating a firewall rule on redis cache. */
export interface RedisFirewallRuleCreateParameters {
  readonly properties?: RedisFirewallRuleProperties;
}

/** The response of list firewall rules Redis operation. */
export interface RedisFirewallRuleListResult {
  readonly value?: readonly RedisFirewallRule[];
  readonly nextLink?: string;
}

/** One patch schedule entry for a Premium Redis Cache. */
export interface ScheduleEntry {
  readonly dayOfWeek?: string;
  readonly maintenanceWindow?: string;
  readonly startHourUtc?: number;
}

/** List of patch schedules for a Redis cache. */
export interface ScheduleEntries {
  readonly scheduleEntries?: readonly ScheduleEntry[];
}

/** Response to put/get patch schedules for Redis cache. */
export interface RedisPatchSchedule extends Resource {
  readonly properties?: ScheduleEntries;
}

/** The response of list patch schedules Redis operation. */
export interface RedisPatchScheduleListResult {
  readonly value?: readonly RedisPatchSchedule[];
  readonly nextLink?: string;
}

/** Properties of upgrade notification. */
export interface UpgradeNotification {
  readonly name?: string;
  readonly timestamp?: string;
  readonly upsellNotification?: Readonly<StringMap>;
}

/** The response of listUpgradeNotifications. */
export interface NotificationListResponse {
  readonly value?: readonly UpgradeNotification[];
  readonly nextLink?: string;
}

/** Create properties for a linked server. */
export interface RedisLinkedServerCreateProperties {
  readonly linkedRedisCacheId?: string;
  readonly linkedRedisCacheLocation?: string;
  readonly serverRole?: string;
}

/** Properties of a linked server returned in get/put responses. */
export interface RedisLinkedServerProperties extends RedisLinkedServerCreateProperties {
  readonly provisioningState?: string;
}

/** Parameter required for creating a linked server to redis cache. */
export interface RedisLinkedServerCreateParameters {
  readonly properties?: RedisLinkedServerCreateProperties;
}

/** Response to put/get linked server (with properties) for Redis cache. */
export interface RedisLinkedServerWithProperties extends Resource {
  readonly properties?: RedisLinkedServerProperties;
}

/** List of linked servers (with properties) of a Redis cache. */
export interface RedisLinkedServerWithPropertiesList {
  readonly value?: readonly RedisLinkedServerWithProperties[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Common `api-version` query parameter. */
export interface ApiVersionParams {
  readonly apiVersion?: string;
}

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams extends ApiVersionParams {
  readonly subscriptionId: string;
}

/** Path parameters of resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters addressing a Redis cache as `{name}`. */
export interface RedisParams extends ResourceGroupParams {
  readonly name: string;
}

/** Path parameters addressing a Redis cache as `{cacheName}`. */
export interface CacheNameParams extends ResourceGroupParams {
  readonly cacheName: string;
}

/** Path parameters of firewall rule operations. */
export interface FirewallRuleParams extends CacheNameParams {
  readonly ruleName: string;
}

/** Path parameters of linked server operations. */
export interface LinkedServerParams extends RedisParams {
  readonly linkedServerName: string;
}

/** Path parameters of patch schedule operations. */
export interface PatchScheduleParams extends RedisParams {
  readonly defaultName: "default";
}

/** Adds a JSON request body to a parameter object. */
export type WithBody<T> = { readonly body: T };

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
const DEFAULT_API_VERSION = "2017-10-01";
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
 * Typed client for the Azure Redis Cache management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const caches = await client.redisList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /providers/Microsoft.Cache/operations` — list available Microsoft.Cache operations. */
  async operationsList(
    params: ApiVersionParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Cache/operations",
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cache/CheckNameAvailability`. */
  async redisCheckNameAvailability(
    params: SubscriptionParams & WithBody<CheckNameAvailabilityParameters>,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.sub(params.subscriptionId)}/providers/Microsoft.Cache/CheckNameAvailability`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis` — all caches in a subscription. */
  async redisList(params: SubscriptionParams, options: RequestOptions = {}): Promise<RedisListResult> {
    return this.request<RedisListResult>(
      "GET",
      `${this.sub(params.subscriptionId)}/providers/Microsoft.Cache/Redis`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis` — caches in a resource group. */
  async redisListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RedisListResult> {
    return this.request<RedisListResult>(
      "GET",
      this.rgPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../Redis/{cacheName}/firewallRules` — all firewall rules of a cache. */
  async firewallRulesListByRedisResource(
    params: CacheNameParams,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRuleListResult> {
    return this.request<RedisFirewallRuleListResult>(
      "GET",
      `${this.rgPath(params)}/${encodeSegment(params.cacheName, "cacheName")}/firewallRules`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../Redis/{cacheName}/firewallRules/{ruleName}`. */
  async firewallRulesDelete(params: FirewallRuleParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.firewallRulePath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../Redis/{cacheName}/firewallRules/{ruleName}`. */
  async firewallRulesGet(
    params: FirewallRuleParams,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.request<RedisFirewallRule>(
      "GET",
      this.firewallRulePath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{cacheName}/firewallRules/{ruleName}`. */
  async firewallRulesCreateOrUpdate(
    params: FirewallRuleParams & WithBody<RedisFirewallRuleCreateParameters>,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.request<RedisFirewallRule>(
      "PUT",
      this.firewallRulePath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../Redis/{cacheName}/patchSchedules` — patch schedules of a cache. */
  async patchSchedulesListByRedisResource(
    params: CacheNameParams,
    options: RequestOptions = {}
  ): Promise<RedisPatchScheduleListResult> {
    return this.request<RedisPatchScheduleListResult>(
      "GET",
      `${this.rgPath(params)}/${encodeSegment(params.cacheName, "cacheName")}/patchSchedules`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../Redis/{name}`. */
  async redisDelete(params: RedisParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", this.cachePath(params), this.versionQuery(params), undefined, options);
  }

  /** `GET .../Redis/{name}`. */
  async redisGet(params: RedisParams, options: RequestOptions = {}): Promise<RedisResource> {
    return this.request<RedisResource>(
      "GET",
      this.cachePath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH .../Redis/{name}`. */
  async redisUpdate(
    params: RedisParams & WithBody<RedisUpdateParameters>,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.request<RedisResource>(
      "PATCH",
      this.cachePath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `PUT .../Redis/{name}`. */
  async redisCreate(
    params: RedisParams & WithBody<RedisCreateParameters>,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.request<RedisResource>(
      "PUT",
      this.cachePath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/export`. */
  async redisExportData(
    params: RedisParams & WithBody<ExportRDBParameters>,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.cachePath(params)}/export`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/forceReboot`. */
  async redisForceReboot(
    params: RedisParams & WithBody<RedisRebootParameters>,
    options: RequestOptions = {}
  ): Promise<RedisForceRebootResponse> {
    return this.request<RedisForceRebootResponse>(
      "POST",
      `${this.cachePath(params)}/forceReboot`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/import`. */
  async redisImportData(
    params: RedisParams & WithBody<ImportRDBParameters>,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.cachePath(params)}/import`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../Redis/{name}/linkedServers`. */
  async linkedServerList(
    params: RedisParams,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithPropertiesList> {
    return this.request<RedisLinkedServerWithPropertiesList>(
      "GET",
      `${this.cachePath(params)}/linkedServers`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../Redis/{name}/linkedServers/{linkedServerName}`. */
  async linkedServerDelete(params: LinkedServerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.linkedServerPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../Redis/{name}/linkedServers/{linkedServerName}`. */
  async linkedServerGet(
    params: LinkedServerParams,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithProperties> {
    return this.request<RedisLinkedServerWithProperties>(
      "GET",
      this.linkedServerPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{name}/linkedServers/{linkedServerName}`. */
  async linkedServerCreate(
    params: LinkedServerParams & WithBody<RedisLinkedServerCreateParameters>,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithProperties> {
    return this.request<RedisLinkedServerWithProperties>(
      "PUT",
      this.linkedServerPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/listKeys`. */
  async redisListKeys(params: RedisParams, options: RequestOptions = {}): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>(
      "POST",
      `${this.cachePath(params)}/listKeys`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../Redis/{name}/listUpgradeNotifications?history=`. */
  async redisListUpgradeNotifications(
    params: RedisParams & { readonly history: number },
    options: RequestOptions = {}
  ): Promise<NotificationListResponse> {
    return this.request<NotificationListResponse>("GET", `${this.cachePath(params)}/listUpgradeNotifications`, {
      ...this.versionQuery(params),
      history: params.history,
    }, undefined, options);
  }

  /** `DELETE .../Redis/{name}/patchSchedules/{default}`. */
  async patchSchedulesDelete(params: PatchScheduleParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.patchSchedulePath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../Redis/{name}/patchSchedules/{default}`. */
  async patchSchedulesGet(
    params: PatchScheduleParams,
    options: RequestOptions = {}
  ): Promise<RedisPatchSchedule> {
    return this.request<RedisPatchSchedule>(
      "GET",
      this.patchSchedulePath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{name}/patchSchedules/{default}`. */
  async patchSchedulesCreateOrUpdate(
    params: PatchScheduleParams & WithBody<RedisPatchSchedule>,
    options: RequestOptions = {}
  ): Promise<RedisPatchSchedule> {
    return this.request<RedisPatchSchedule>(
      "PUT",
      this.patchSchedulePath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/regenerateKey`. */
  async redisRegenerateKey(
    params: RedisParams & WithBody<RedisRegenerateKeyParameters>,
    options: RequestOptions = {}
  ): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>(
      "POST",
      `${this.cachePath(params)}/regenerateKey`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  private versionQuery(params: ApiVersionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private sub(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private rgPath(params: ResourceGroupParams): string {
    return (
      `${this.sub(params.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Cache/Redis"
    );
  }

  private cachePath(params: RedisParams): string {
    return `${this.rgPath(params)}/${encodeSegment(params.name, "name")}`;
  }

  private firewallRulePath(params: FirewallRuleParams): string {
    return (
      `${this.rgPath(params)}/${encodeSegment(params.cacheName, "cacheName")}` +
      `/firewallRules/${encodeSegment(params.ruleName, "ruleName")}`
    );
  }

  private linkedServerPath(params: LinkedServerParams): string {
    return `${this.cachePath(params)}/linkedServers/${encodeSegment(params.linkedServerName, "linkedServerName")}`;
  }

  private patchSchedulePath(params: PatchScheduleParams): string {
    return `${this.cachePath(params)}/patchSchedules/${encodeSegment(params.defaultName, "default")}`;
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
