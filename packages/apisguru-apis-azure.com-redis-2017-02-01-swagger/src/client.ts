/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache management API
 * (`apisguru-apis-azure.com-redis-2017-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPS_PATH = "/providers/Microsoft.Cache/operations";
const SUB_PATH = "/subscriptions/{subscriptionId}";
const CACHE_PATH = `${SUB_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis`;
const CACHE_ITEM = `${CACHE_PATH}/{name}`;
const FIREWALL_PATH = `${CACHE_PATH}/{cacheName}/firewallRules`;
const FIREWALL_ITEM = `${FIREWALL_PATH}/{ruleName}`;
const LINKED_PATH = `${CACHE_ITEM}/linkedServers`;
const LINKED_ITEM = `${LINKED_PATH}/{linkedServerName}`;
const PATCH_PATH = `${CACHE_ITEM}/patchSchedules/default`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPS_PATH, operationId: "Operations_List" },
  { method: "GET", path: `${SUB_PATH}/providers/Microsoft.Cache/Redis/`, operationId: "Redis_List" },
  { method: "GET", path: `${CACHE_PATH}/`, operationId: "Redis_ListByResourceGroup" },
  { method: "GET", path: FIREWALL_PATH, operationId: "FirewallRules_ListByRedisResource" },
  { method: "DELETE", path: FIREWALL_ITEM, operationId: "FirewallRules_Delete" },
  { method: "GET", path: FIREWALL_ITEM, operationId: "FirewallRules_Get" },
  { method: "PUT", path: FIREWALL_ITEM, operationId: "FirewallRules_CreateOrUpdate" },
  { method: "DELETE", path: CACHE_ITEM, operationId: "Redis_Delete" },
  { method: "GET", path: CACHE_ITEM, operationId: "Redis_Get" },
  { method: "PATCH", path: CACHE_ITEM, operationId: "Redis_Update" },
  { method: "PUT", path: CACHE_ITEM, operationId: "Redis_Create" },
  { method: "POST", path: `${CACHE_ITEM}/export`, operationId: "Redis_ExportData" },
  { method: "POST", path: `${CACHE_ITEM}/forceReboot`, operationId: "Redis_ForceReboot" },
  { method: "POST", path: `${CACHE_ITEM}/import`, operationId: "Redis_ImportData" },
  { method: "GET", path: LINKED_PATH, operationId: "RedisLinkedServer_List" },
  { method: "DELETE", path: LINKED_ITEM, operationId: "RedisLinkedServer_Delete" },
  { method: "GET", path: LINKED_ITEM, operationId: "RedisLinkedServer_Get" },
  { method: "PUT", path: LINKED_ITEM, operationId: "RedisLinkedServer_Create" },
  { method: "POST", path: `${CACHE_ITEM}/listKeys`, operationId: "Redis_ListKeys" },
  { method: "DELETE", path: PATCH_PATH, operationId: "PatchSchedules_Delete" },
  { method: "GET", path: PATCH_PATH, operationId: "PatchSchedules_Get" },
  { method: "PUT", path: PATCH_PATH, operationId: "PatchSchedules_CreateOrUpdate" },
  { method: "POST", path: `${CACHE_ITEM}/regenerateKey`, operationId: "Redis_RegenerateKey" },
];

/** SKU of a Redis cache. */
export interface Sku {
  name: string;
  family: string;
  capacity: number;
}

/** Access keys of a Redis cache. */
export interface RedisAccessKeys {
  primaryKey?: string;
  secondaryKey?: string;
}

/** Linked server id. */
export interface RedisLinkedServer {
  id?: string;
}

/** List of linked server ids. */
export interface RedisLinkedServerList {
  value: RedisLinkedServer[];
}

/** Properties shared by create/update operations. */
export interface RedisProperties {
  enableNonSslPort?: boolean;
  redisConfiguration?: Record<string, string>;
  shardCount?: number;
  staticIP?: string;
  subnetId?: string;
  tenantSettings?: Record<string, string>;
}

/** Read-only properties of a Redis cache. */
export interface RedisResourceProperties extends RedisProperties {
  accessKeys?: RedisAccessKeys;
  hostName?: string;
  linkedServers?: RedisLinkedServerList;
  port?: number;
  provisioningState?: string;
  redisVersion?: string;
  sku?: Sku;
  sslPort?: number;
}

/** A single Redis item in list or get operations. */
export interface RedisResource {
  id?: string;
  location: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  properties?: RedisResourceProperties;
}

/** Response of the list Redis operations. */
export interface RedisListResult {
  value?: RedisResource[];
  nextLink?: string;
}

/** Properties supplied to the create Redis operation. */
export interface RedisCreateProperties extends RedisProperties {
  sku: Sku;
}

/** Parameters supplied to the create Redis operation. */
export interface RedisCreateParameters {
  location: string;
  tags?: Record<string, string>;
  properties: RedisCreateProperties;
}

/** Properties supplied to the update Redis operation. */
export interface RedisUpdateProperties extends RedisProperties {
  sku?: Sku;
}

/** Parameters supplied to the update Redis operation. */
export interface RedisUpdateParameters {
  properties?: RedisUpdateProperties;
  tags?: Record<string, string>;
}

/** IP range permitted to reach a cache. */
export interface RedisFirewallRuleProperties {
  startIP: string;
  endIP: string;
}

/** A firewall rule on a Redis cache. */
export interface RedisFirewallRule {
  id?: string;
  name?: string;
  type?: string;
  properties: RedisFirewallRuleProperties;
}

/** Response of the list firewall rules operation. */
export interface RedisFirewallRuleListResult {
  value?: RedisFirewallRule[];
  nextLink?: string;
}

/** Response to force reboot for a Redis cache. */
export interface RedisForceRebootResponse {
  Message?: string;
}

/** Specifies which Redis node(s) to reboot. */
export interface RedisRebootParameters {
  rebootType: string;
  shardId?: number;
}

/** Specifies which Redis access key to regenerate. */
export interface RedisRegenerateKeyParameters {
  keyType: string;
}

/** Parameters for the Redis export operation. */
export interface ExportRDBParameters {
  container: string;
  prefix: string;
  format?: string;
}

/** Parameters for the Redis import operation. */
export interface ImportRDBParameters {
  files: string[];
  format?: string;
}

/** Create properties for a linked server. */
export interface RedisLinkedServerCreateProperties {
  linkedRedisCacheId: string;
  linkedRedisCacheLocation: string;
  serverRole: string;
}

/** Properties of a linked server returned in get/put responses. */
export interface RedisLinkedServerProperties extends RedisLinkedServerCreateProperties {
  provisioningState?: string;
}

/** Response to put/get linked server with properties. */
export interface RedisLinkedServerWithProperties {
  id?: string;
  name?: string;
  type?: string;
  properties?: RedisLinkedServerProperties;
}

/** List of linked servers with properties. */
export interface RedisLinkedServerWithPropertiesList {
  value: RedisLinkedServerWithProperties[];
}

/** Parameters required for creating a linked server. */
export interface RedisLinkedServerCreateParameters {
  properties: RedisLinkedServerCreateProperties;
}

/** Patch schedule entry for a Premium Redis cache. */
export interface ScheduleEntry {
  dayOfWeek: string;
  startHourUtc: number;
  maintenanceWindow?: string;
}

/** List of patch schedules for a Redis cache. */
export interface ScheduleEntries {
  scheduleEntries: ScheduleEntry[];
}

/** Response to put/get patch schedules for a Redis cache. */
export interface RedisPatchSchedule {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  properties: ScheduleEntries;
}

/** Human readable description of an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** REST API operation. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link RedisManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id substituted into every path. */
  subscriptionId?: string;
  /** `api-version` query value, defaults to `2017-02-01`. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2017-02-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const raw = params[key];
    if (raw === undefined || raw.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (raw === "." || raw === ".." || /[/\\]/.test(raw) || /[\u0000-\u001f\u007f]/.test(raw)) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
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
 * const client = new RedisManagementClient({ subscriptionId, token });
 * const caches = await client.redisList();
 */
export class RedisManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, params: Record<string, string> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const filled = fillPath(template, { ...params, subscriptionId: this.subscriptionId });
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url;
  }

  /** `GET /providers/Microsoft.Cache/operations` */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", OPS_PATH, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Cache/Redis/` */
  async redisList(options: RequestOptions = {}): Promise<RedisListResult> {
    return this.send<RedisListResult>("GET", `${SUB_PATH}/providers/Microsoft.Cache/Redis/`, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache/Redis/` */
  async redisListByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<RedisListResult> {
    return this.send<RedisListResult>("GET", `${CACHE_PATH}/`, { resourceGroupName }, undefined, options);
  }

  /** `GET .../Redis/{cacheName}/firewallRules` */
  async firewallRulesListByRedisResource(
    resourceGroupName: string,
    cacheName: string,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRuleListResult> {
    return this.send<RedisFirewallRuleListResult>(
      "GET",
      FIREWALL_PATH,
      { resourceGroupName, cacheName },
      undefined,
      options
    );
  }

  /** `DELETE .../Redis/{cacheName}/firewallRules/{ruleName}` */
  async firewallRulesDelete(
    resourceGroupName: string,
    cacheName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", FIREWALL_ITEM, { resourceGroupName, cacheName, ruleName }, undefined, options);
  }

  /** `GET .../Redis/{cacheName}/firewallRules/{ruleName}` */
  async firewallRulesGet(
    resourceGroupName: string,
    cacheName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.send<RedisFirewallRule>(
      "GET",
      FIREWALL_ITEM,
      { resourceGroupName, cacheName, ruleName },
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{cacheName}/firewallRules/{ruleName}` */
  async firewallRulesCreateOrUpdate(
    resourceGroupName: string,
    cacheName: string,
    ruleName: string,
    body: RedisFirewallRule,
    options: RequestOptions = {}
  ): Promise<RedisFirewallRule> {
    return this.send<RedisFirewallRule>(
      "PUT",
      FIREWALL_ITEM,
      { resourceGroupName, cacheName, ruleName },
      body,
      options
    );
  }

  /** `DELETE .../Redis/{name}` */
  async redisDelete(resourceGroupName: string, name: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", CACHE_ITEM, { resourceGroupName, name }, undefined, options);
  }

  /** `GET .../Redis/{name}` */
  async redisGet(resourceGroupName: string, name: string, options: RequestOptions = {}): Promise<RedisResource> {
    return this.send<RedisResource>("GET", CACHE_ITEM, { resourceGroupName, name }, undefined, options);
  }

  /** `PATCH .../Redis/{name}` */
  async redisUpdate(
    resourceGroupName: string,
    name: string,
    body: RedisUpdateParameters,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.send<RedisResource>("PATCH", CACHE_ITEM, { resourceGroupName, name }, body, options);
  }

  /** `PUT .../Redis/{name}` */
  async redisCreate(
    resourceGroupName: string,
    name: string,
    body: RedisCreateParameters,
    options: RequestOptions = {}
  ): Promise<RedisResource> {
    return this.send<RedisResource>("PUT", CACHE_ITEM, { resourceGroupName, name }, body, options);
  }

  /** `POST .../Redis/{name}/export` */
  async redisExportData(
    resourceGroupName: string,
    name: string,
    body: ExportRDBParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", `${CACHE_ITEM}/export`, { resourceGroupName, name }, body, options);
  }

  /** `POST .../Redis/{name}/forceReboot` */
  async redisForceReboot(
    resourceGroupName: string,
    name: string,
    body: RedisRebootParameters,
    options: RequestOptions = {}
  ): Promise<RedisForceRebootResponse> {
    return this.send<RedisForceRebootResponse>(
      "POST",
      `${CACHE_ITEM}/forceReboot`,
      { resourceGroupName, name },
      body,
      options
    );
  }

  /** `POST .../Redis/{name}/import` */
  async redisImportData(
    resourceGroupName: string,
    name: string,
    body: ImportRDBParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", `${CACHE_ITEM}/import`, { resourceGroupName, name }, body, options);
  }

  /** `GET .../Redis/{name}/linkedServers` */
  async redisLinkedServerList(
    resourceGroupName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithPropertiesList> {
    return this.send<RedisLinkedServerWithPropertiesList>(
      "GET",
      LINKED_PATH,
      { resourceGroupName, name },
      undefined,
      options
    );
  }

  /** `DELETE .../Redis/{name}/linkedServers/{linkedServerName}` */
  async redisLinkedServerDelete(
    resourceGroupName: string,
    name: string,
    linkedServerName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      LINKED_ITEM,
      { resourceGroupName, name, linkedServerName },
      undefined,
      options
    );
  }

  /** `GET .../Redis/{name}/linkedServers/{linkedServerName}` */
  async redisLinkedServerGet(
    resourceGroupName: string,
    name: string,
    linkedServerName: string,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithProperties> {
    return this.send<RedisLinkedServerWithProperties>(
      "GET",
      LINKED_ITEM,
      { resourceGroupName, name, linkedServerName },
      undefined,
      options
    );
  }

  /** `PUT .../Redis/{name}/linkedServers/{linkedServerName}` */
  async redisLinkedServerCreate(
    resourceGroupName: string,
    name: string,
    linkedServerName: string,
    body: RedisLinkedServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RedisLinkedServerWithProperties> {
    return this.send<RedisLinkedServerWithProperties>(
      "PUT",
      LINKED_ITEM,
      { resourceGroupName, name, linkedServerName },
      body,
      options
    );
  }

  /** `POST .../Redis/{name}/listKeys` */
  async redisListKeys(resourceGroupName: string, name: string, options: RequestOptions = {}): Promise<RedisAccessKeys> {
    return this.send<RedisAccessKeys>("POST", `${CACHE_ITEM}/listKeys`, { resourceGroupName, name }, undefined, options);
  }

  /** `DELETE .../Redis/{name}/patchSchedules/default` */
  async patchSchedulesDelete(resourceGroupName: string, name: string, options: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", PATCH_PATH, { resourceGroupName, name }, undefined, options);
  }

  /** `GET .../Redis/{name}/patchSchedules/default` */
  async patchSchedulesGet(
    resourceGroupName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<RedisPatchSchedule> {
    return this.send<RedisPatchSchedule>("GET", PATCH_PATH, { resourceGroupName, name }, undefined, options);
  }

  /** `PUT .../Redis/{name}/patchSchedules/default` */
  async patchSchedulesCreateOrUpdate(
    resourceGroupName: string,
    name: string,
    body: RedisPatchSchedule,
    options: RequestOptions = {}
  ): Promise<RedisPatchSchedule> {
    return this.send<RedisPatchSchedule>("PUT", PATCH_PATH, { resourceGroupName, name }, body, options);
  }

  /** `POST .../Redis/{name}/regenerateKey` */
  async redisRegenerateKey(
    resourceGroupName: string,
    name: string,
    body: RedisRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<RedisAccessKeys> {
    return this.send<RedisAccessKeys>(
      "POST",
      `${CACHE_ITEM}/regenerateKey`,
      { resourceGroupName, name },
      body,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams);
    let lastError: unknown = undefined;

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
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url.toString(), init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new RedisManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): RedisManagementClient {
  return new RedisManagementClient(options);
}
