/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache management API
 * (`apisguru-apis-azure.com-redis-2016-04-01-swagger`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/", operationId: "Redis_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/",
    operationId: "Redis_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules",
    operationId: "FirewallRules_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "RedisFirewallRule_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "RedisFirewallRule_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{cacheName}/firewallRules/{ruleName}",
    operationId: "RedisFirewallRule_CreateOrUpdate",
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/listKeys",
    operationId: "Redis_ListKeys",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
    operationId: "PatchSchedules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
    operationId: "PatchSchedules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/{name}/patchSchedules/default",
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

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object shape used for request and response payloads. */
export type JsonObject = Record<string, unknown>;

/** Display metadata of an operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of `Operations_List`. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Access keys of a Redis cache. */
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

/** Properties shared by create, update and resource payloads. */
export interface RedisProperties {
  readonly enableNonSslPort?: boolean;
  readonly redisConfiguration?: Record<string, string>;
  readonly shardCount?: number;
  readonly staticIP?: string;
  readonly subnetId?: string;
  readonly tenantSettings?: Record<string, string>;
  readonly sku?: Sku;
  readonly accessKeys?: RedisAccessKeys;
  readonly hostName?: string;
  readonly port?: number;
  readonly provisioningState?: string;
  readonly redisVersion?: string;
  readonly sslPort?: number;
}

/** The Resource definition. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A single Redis item in List or Get Operation. */
export interface RedisResource extends Resource {
  readonly properties?: RedisProperties;
}

/** The response of list Redis operation. */
export interface RedisListResult {
  readonly value?: readonly RedisResource[];
  readonly nextLink?: string;
}

/** Parameters supplied to the Create Redis operation. */
export interface RedisCreateParameters extends Resource {
  readonly properties: RedisProperties & { readonly sku: Sku };
}

/** Parameters supplied to the Update Redis operation. */
export interface RedisUpdateParameters {
  readonly properties?: RedisProperties;
  readonly tags?: Record<string, string>;
}

/** Properties of a firewall rule on a Redis cache. */
export interface RedisFirewallRuleProperties {
  readonly startIP: string;
  readonly endIP: string;
}

/** A firewall rule on a Redis cache. */
export interface RedisFirewallRule {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: RedisFirewallRuleProperties;
}

/** The response of list firewall rules Redis operation. */
export interface RedisFirewallRuleListResult {
  readonly value: readonly RedisFirewallRule[];
  readonly nextLink?: string;
}

/** Specifies which Redis node(s) to reboot. */
export interface RedisRebootParameters {
  readonly rebootType: "PrimaryNode" | "SecondaryNode" | "AllNodes";
  readonly shardId?: number;
}

/** Response to force reboot for Redis cache. */
export interface RedisForceRebootResponse {
  readonly Message?: string;
}

/** Specifies which Redis access key to reset. */
export interface RedisRegenerateKeyParameters {
  readonly keyType: "Primary" | "Secondary";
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

/** One entry of a Redis patch schedule. */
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
  readonly startHourUtc: number;
  readonly maintenanceWindow?: string;
}

/** List of patch schedules for a Redis cache. */
export interface ScheduleEntries {
  readonly scheduleEntries: readonly ScheduleEntry[];
}

/** Response to put/get patch schedules for Redis cache. */
export interface RedisPatchSchedule {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: ScheduleEntries;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `subscriptionId` used by every subscription-scoped call. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (default `2016-04-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
}

/** Common Azure parameters accepted by every operation. */
export interface AzureParams {
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
}

/** Parameters of the resource-group scoped operations. */
export interface ResourceGroupParams extends AzureParams {
  readonly resourceGroupName: string;
}

/** Parameters of the cache scoped operations. */
export interface CacheParams extends ResourceGroupParams {
  readonly name: string;
}

/** Parameters of the cache scoped operations keyed by `cacheName`. */
export interface CacheNameParams extends ResourceGroupParams {
  readonly cacheName: string;
}

/** Parameters of the firewall-rule scoped operations. */
export interface FirewallRuleParams extends ResourceGroupParams {
  readonly cacheName: string;
  readonly ruleName: string;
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
const DEFAULT_API_VERSION = "2016-04-01";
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

function requireString(value: string | undefined, field: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required parameter: ${field}`);
  }
  return value;
}

/**
 * Typed client for the Azure Redis Cache management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const caches = await client.redisList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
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

  /** `GET /providers/Microsoft.Cache/operations` */
  async operationsList(params: AzureParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Cache/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/` */
  async redisList(params: AzureParams = {}, options: RequestOptions = {}): Promise<RedisListResult> {
    const subscriptionId = requireString(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    return this.request<RedisListResult>(
      "GET",
      `/subscriptions/${encodeURIComponent(subscriptionId)}/providers/Microsoft.Cache/Redis/`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/` */
  async redisListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RedisListResult> {
    const subscriptionId = requireString(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const group = requireString(params.resourceGroupName, "resourceGroupName");
    return this.request<RedisListResult>(
      "GET",
      `/subscriptions/${encodeURIComponent(subscriptionId)}/resourceGroups/${encodeURIComponent(group)}/providers/Microsoft.Cache/Redis/`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../Redis/{cacheName}/firewallRules` */
  async firewallRulesList(
    params: CacheNameParams,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRuleListResult> {
    return this.request<RedisFirewallRuleListResult>(
      "GET",
      `${this.cachePath(params, "cacheName")}/firewallRules`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `DELETE .../Redis/{cacheName}/firewallRules/{ruleName}` */
  async redisFirewallRuleDelete(
    params: FirewallRuleParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.firewallRulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../Redis/{cacheName}/firewallRules/{ruleName}` */
  async redisFirewallRuleGet(
    params: FirewallRuleParams,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.request<RedisFirewallRule>(
      "GET",
      this.firewallRulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `PUT .../Redis/{cacheName}/firewallRules/{ruleName}` */
  async redisFirewallRuleCreateOrUpdate(
    params: FirewallRuleParams,
    body: RedisFirewallRule,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.request<RedisFirewallRule>(
      "PUT",
      this.firewallRulePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `DELETE .../Redis/{name}` */
  async redisDelete(params: CacheParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.cachePath(params, "name"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../Redis/{name}` */
  async redisGet(params: CacheParams, options: RequestOptions = {}): Promise<RedisResource> {
    return this.request<RedisResource>(
      "GET",
      this.cachePath(params, "name"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `PATCH .../Redis/{name}` */
  async redisUpdate(
    params: CacheParams,
    body: RedisUpdateParameters,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.request<RedisResource>(
      "PATCH",
      this.cachePath(params, "name"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `PUT .../Redis/{name}` */
  async redisCreate(
    params: CacheParams,
    body: RedisCreateParameters,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.request<RedisResource>(
      "PUT",
      this.cachePath(params, "name"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `POST .../Redis/{name}/export` */
  async redisExportData(
    params: CacheParams,
    body: ExportRDBParameters,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.cachePath(params, "name")}/export`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `POST .../Redis/{name}/forceReboot` */
  async redisForceReboot(
    params: CacheParams,
    body: RedisRebootParameters,
    options: RequestOptions = {}
  ): Promise<RedisForceRebootResponse> {
    return this.request<RedisForceRebootResponse>(
      "POST",
      `${this.cachePath(params, "name")}/forceReboot`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `POST .../Redis/{name}/import` */
  async redisImportData(
    params: CacheParams,
    body: ImportRDBParameters,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.cachePath(params, "name")}/import`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `POST .../Redis/{name}/listKeys` */
  async redisListKeys(params: CacheParams, options: RequestOptions = {}): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>(
      "POST",
      `${this.cachePath(params, "name")}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `DELETE .../Redis/{name}/patchSchedules/default` */
  async patchSchedulesDelete(params: CacheParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      `${this.cachePath(params, "name")}/patchSchedules/default`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../Redis/{name}/patchSchedules/default` */
  async patchSchedulesGet(params: CacheParams, options: RequestOptions = {}): Promise<RedisPatchSchedule> {
    return this.request<RedisPatchSchedule>(
      "GET",
      `${this.cachePath(params, "name")}/patchSchedules/default`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `PUT .../Redis/{name}/patchSchedules/default` */
  async patchSchedulesCreateOrUpdate(
    params: CacheParams,
    body: RedisPatchSchedule,
    options: RequestOptions = {}
  ): Promise<RedisPatchSchedule> {
    return this.request<RedisPatchSchedule>(
      "PUT",
      `${this.cachePath(params, "name")}/patchSchedules/default`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  /** `POST .../Redis/{name}/regenerateKey` */
  async redisRegenerateKey(
    params: CacheParams,
    body: RedisRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<RedisAccessKeys> {
    return this.request<RedisAccessKeys>(
      "POST",
      `${this.cachePath(params, "name")}/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      body
    );
  }

  private cachePath(
    params: ResourceGroupParams & { readonly name?: string; readonly cacheName?: string },
    key: "name" | "cacheName"
  ): string {
    const subscriptionId = requireString(params.subscriptionId ?? this.subscriptionId, "subscriptionId");
    const group = requireString(params.resourceGroupName, "resourceGroupName");
    const cacheName = requireString(params[key], key);
    return `/subscriptions/${encodeURIComponent(subscriptionId)}/resourceGroups/${encodeURIComponent(group)}/providers/Microsoft.Cache/Redis/${encodeURIComponent(cacheName)}`;
  }

  private firewallRulePath(params: FirewallRuleParams): string {
    const ruleName = requireString(params.ruleName, "ruleName");
    return `${this.cachePath(params, "cacheName")}/firewallRules/${encodeURIComponent(ruleName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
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
