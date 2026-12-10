/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache Service
 * (`apisguru-apis-azure.com-redis-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis";
const CACHE = `${RG}/{name}`;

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
  { method: "GET", path: RG, operationId: "Redis_ListByResourceGroup" },
  { method: "GET", path: `${RG}/{cacheName}/firewallRules`, operationId: "FirewallRules_ListByRedisResource" },
  { method: "DELETE", path: `${RG}/{cacheName}/firewallRules/{ruleName}`, operationId: "FirewallRules_Delete" },
  { method: "GET", path: `${RG}/{cacheName}/firewallRules/{ruleName}`, operationId: "FirewallRules_Get" },
  {
    method: "PUT",
    path: `${RG}/{cacheName}/firewallRules/{ruleName}`,
    operationId: "FirewallRules_CreateOrUpdate",
  },
  { method: "GET", path: `${RG}/{cacheName}/patchSchedules`, operationId: "PatchSchedules_ListByRedisResource" },
  { method: "DELETE", path: CACHE, operationId: "Redis_Delete" },
  { method: "GET", path: CACHE, operationId: "Redis_Get" },
  { method: "PATCH", path: CACHE, operationId: "Redis_Update" },
  { method: "PUT", path: CACHE, operationId: "Redis_Create" },
  { method: "POST", path: `${CACHE}/export`, operationId: "Redis_ExportData" },
  { method: "POST", path: `${CACHE}/forceReboot`, operationId: "Redis_ForceReboot" },
  { method: "POST", path: `${CACHE}/import`, operationId: "Redis_ImportData" },
  { method: "GET", path: `${CACHE}/linkedServers`, operationId: "LinkedServer_List" },
  { method: "DELETE", path: `${CACHE}/linkedServers/{linkedServerName}`, operationId: "LinkedServer_Delete" },
  { method: "GET", path: `${CACHE}/linkedServers/{linkedServerName}`, operationId: "LinkedServer_Get" },
  { method: "PUT", path: `${CACHE}/linkedServers/{linkedServerName}`, operationId: "LinkedServer_Create" },
  { method: "POST", path: `${CACHE}/listKeys`, operationId: "Redis_ListKeys" },
  { method: "GET", path: `${CACHE}/listUpgradeNotifications`, operationId: "Redis_ListUpgradeNotifications" },
  { method: "DELETE", path: `${CACHE}/patchSchedules/{default}`, operationId: "PatchSchedules_Delete" },
  { method: "GET", path: `${CACHE}/patchSchedules/{default}`, operationId: "PatchSchedules_Get" },
  { method: "PUT", path: `${CACHE}/patchSchedules/{default}`, operationId: "PatchSchedules_CreateOrUpdate" },
  { method: "POST", path: `${CACHE}/regenerateKey`, operationId: "Redis_RegenerateKey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload sent as a request body. */
export type JsonObject = Record<string, unknown>;

/** Access keys of a Redis cache. */
export interface RedisAccessKeys {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** One firewall rule of a Redis cache. */
export interface RedisFirewallRule {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly startIP?: string; readonly endIP?: string };
}

/** One patch schedule entry. */
export interface ScheduleEntry {
  readonly dayOfWeek?: string;
  readonly maintenanceWindow?: string;
  readonly startHourUtc?: number;
}

/** Patch schedule of a Redis cache. */
export interface RedisPatchSchedule {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly scheduleEntries?: readonly ScheduleEntry[] };
}

/** A single Redis cache resource. */
export interface RedisResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly zones?: readonly string[];
  readonly properties?: JsonObject;
}

/** Paged list of Redis cache resources. */
export interface RedisListResult {
  readonly nextLink?: string;
  readonly value?: readonly RedisResource[];
}

/** Paged list of firewall rules. */
export interface RedisFirewallRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RedisFirewallRule[];
}

/** Paged list of patch schedules. */
export interface RedisPatchScheduleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RedisPatchSchedule[];
}

/** A linked server attached to a Redis cache. */
export interface RedisLinkedServerWithProperties {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: JsonObject;
}

/** Paged list of linked servers. */
export interface RedisLinkedServerWithPropertiesList {
  readonly nextLink?: string;
  readonly value?: readonly RedisLinkedServerWithProperties[];
}

/** Response of the force reboot operation. */
export interface RedisForceRebootResponse {
  readonly message?: string;
}

/** Response of the listUpgradeNotifications operation. */
export interface NotificationListResponse {
  readonly nextLink?: string;
  readonly value?: readonly JsonObject[];
}

/** Paged list of Microsoft.Cache operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly JsonObject[];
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by cache-scoped operations. */
export interface CacheParams extends ResourceGroupParams {
  name: string;
}

/** Options accepted by firewall-rule operations. */
export interface FirewallRuleParams extends ResourceGroupParams {
  cacheName: string;
  ruleName: string;
}

/** Options accepted by firewall-rule list operations. */
export interface FirewallRuleListParams extends ResourceGroupParams {
  cacheName: string;
}

/** Options accepted by patch-schedule operations. */
export interface PatchScheduleParams extends CacheParams {
  defaultName?: string;
}

/** Options accepted by linked-server operations. */
export interface LinkedServerParams extends CacheParams {
  linkedServerName: string;
}

/** Options accepted by `Redis_ListUpgradeNotifications`. */
export interface UpgradeNotificationsParams extends CacheParams {
  history: number;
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
const DEFAULT_API_VERSION = "2019-07-01";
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
 * Typed client for the Azure Redis Cache Service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const caches = await client.redisList({ subscriptionId });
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

  /** `GET /providers/Microsoft.Cache/operations` — list Microsoft.Cache operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Cache/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Cache/CheckNameAvailability`. */
  async redisCheckNameAvailability(
    params: SubscriptionParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Cache/CheckNameAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis`. */
  async redisList(params: SubscriptionParams, options: RequestOptions = {}): Promise<RedisListResult> {
    return this.request<RedisListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Cache/Redis`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis`. */
  async redisListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RedisListResult> {
    return this.request<RedisListResult>(
      "GET",
      this.rgPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../Redis/{cacheName}/firewallRules`. */
  async firewallRulesListByRedisResource(
    params: FirewallRuleListParams,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRuleListResult> {
    return this.request<RedisFirewallRuleListResult>(
      "GET",
      `${this.rgPath(params)}/${encodeSegment(params.cacheName, "cacheName")}/firewallRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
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
      this.firewallPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{cacheName}/firewallRules/{ruleName}`. */
  async firewallRulesCreateOrUpdate(
    params: FirewallRuleParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.request<RedisFirewallRule>(
      "PUT",
      this.firewallPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../Redis/{cacheName}/firewallRules/{ruleName}`. */
  async firewallRulesDelete(params: FirewallRuleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.firewallPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../Redis/{cacheName}/patchSchedules`. */
  async patchSchedulesListByRedisResource(
    params: FirewallRuleListParams,
    options: RequestOptions = {}
  ): Promise<RedisPatchScheduleListResult> {
    return this.request<RedisPatchScheduleListResult>(
      "GET",
      `${this.rgPath(params)}/${encodeSegment(params.cacheName, "cacheName")}/patchSchedules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../Redis/{name}`. */
  async redisGet(params: CacheParams, options: RequestOptions = {}): Promise<RedisResource> {
    return this.request<RedisResource>(
      "GET",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{name}`. */
  async redisCreate(params: CacheParams & { body: JsonObject }, options: RequestOptions = {}): Promise<RedisResource> {
    return this.request<RedisResource>(
      "PUT",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../Redis/{name}`. */
  async redisUpdate(params: CacheParams & { body: JsonObject }, options: RequestOptions = {}): Promise<RedisResource> {
    return this.request<RedisResource>(
      "PATCH",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../Redis/{name}`. */
  async redisDelete(params: CacheParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../Redis/{name}/export`. */
  async redisExportData(params: CacheParams & { body: JsonObject }, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.cachePath(params)}/export`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/import`. */
  async redisImportData(params: CacheParams & { body: JsonObject }, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.cachePath(params)}/import`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/forceReboot`. */
  async redisForceReboot(
    params: CacheParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<RedisForceRebootResponse> {
    return this.request<RedisForceRebootResponse>(
      "POST",
      `${this.cachePath(params)}/forceReboot`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../Redis/{name}/listKeys`. */
  async redisListKeys(params: CacheParams, options: RequestOptions = {}): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>(
      "POST",
      `${this.cachePath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../Redis/{name}/regenerateKey`. */
  async redisRegenerateKey(
    params: CacheParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>(
      "POST",
      `${this.cachePath(params)}/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../Redis/{name}/listUpgradeNotifications`. */
  async redisListUpgradeNotifications(
    params: UpgradeNotificationsParams,
    options: RequestOptions = {}
  ): Promise<NotificationListResponse> {
    return this.request<NotificationListResponse>(
      "GET",
      `${this.cachePath(params)}/listUpgradeNotifications`,
      { "api-version": params.apiVersion ?? this.apiVersion, history: params.history },
      undefined,
      options
    );
  }

  /** `GET .../Redis/{name}/linkedServers`. */
  async linkedServerList(
    params: CacheParams,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithPropertiesList> {
    return this.request<RedisLinkedServerWithPropertiesList>(
      "GET",
      `${this.cachePath(params)}/linkedServers`,
      { "api-version": params.apiVersion ?? this.apiVersion },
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
      this.linkedPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{name}/linkedServers/{linkedServerName}`. */
  async linkedServerCreate(
    params: LinkedServerParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithProperties> {
    return this.request<RedisLinkedServerWithProperties>(
      "PUT",
      this.linkedPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../Redis/{name}/linkedServers/{linkedServerName}`. */
  async linkedServerDelete(params: LinkedServerParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.linkedPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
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
      this.patchPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{name}/patchSchedules/{default}`. */
  async patchSchedulesCreateOrUpdate(
    params: PatchScheduleParams & { body: JsonObject },
    options: RequestOptions = {}
  ): Promise<RedisPatchSchedule> {
    return this.request<RedisPatchSchedule>(
      "PUT",
      this.patchPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../Redis/{name}/patchSchedules/{default}`. */
  async patchSchedulesDelete(params: PatchScheduleParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.patchPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private rgPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Cache/Redis"
    );
  }

  private cachePath(params: CacheParams): string {
    return `${this.rgPath(params)}/${encodeSegment(params.name, "name")}`;
  }

  private firewallPath(params: FirewallRuleParams): string {
    return (
      `${this.rgPath(params)}/${encodeSegment(params.cacheName, "cacheName")}` +
      `/firewallRules/${encodeSegment(params.ruleName, "ruleName")}`
    );
  }

  private linkedPath(params: LinkedServerParams): string {
    return `${this.cachePath(params)}/linkedServers/${encodeSegment(params.linkedServerName, "linkedServerName")}`;
  }

  private patchPath(params: PatchScheduleParams): string {
    return `${this.cachePath(params)}/patchSchedules/${encodeSegment(params.defaultName ?? "default", "default")}`;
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
