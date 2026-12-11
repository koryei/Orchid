/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache management API.
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every operation is described exactly once, in the compact
 * `ROUTES` table below, from which both the public endpoint manifest and the
 * typed client methods are derived.
 *
 * All untrusted input (base URL, path parameters, headers, request bodies and
 * server responses) is validated by the helpers in `./security`.
 */
import {
  assertBaseUrl,
  assertPathValue,
  cleanPayload,
  headerName,
  headerValue,
  sanitizeError,
  unsafeKey,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

const BU = "https://management.azure.com";
const AV = "2018-03-01";
const S = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache";
const G = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cache";
const R = `${G}/Redis`;
const C = `${R}/{name}`;
const OPS = "/providers/Microsoft.Cache/operations";
const FW = `${R}/{cacheName}/firewallRules`;
const FWR = `${FW}/{ruleName}`;
const PS = `${C}/patchSchedules/{default}`;
const LS = `${C}/linkedServers/{linkedServerName}`;
const UN = `${C}/listUpgradeNotifications`;
const DEF = "default";

/** Compact route table: `"METHOD path operationId"` per OpenAPI operation. */
const ROUTES: readonly string[] = [
  `GET ${OPS} Operations_List`,
  `POST ${S}/CheckNameAvailability Redis_CheckNameAvailability`,
  `GET ${S}/Redis Redis_List`,
  `GET ${G}/Redis Redis_ListByResourceGroup`,
  `GET ${FW} FirewallRules_ListByRedisResource`,
  `DELETE ${FWR} FirewallRules_Delete`,
  `GET ${FWR} FirewallRules_Get`,
  `PUT ${FWR} FirewallRules_CreateOrUpdate`,
  `GET ${R}/{cacheName}/patchSchedules PatchSchedules_ListByRedisResource`,
  `DELETE ${C} Redis_Delete`,
  `GET ${C} Redis_Get`,
  `PATCH ${C} Redis_Update`,
  `PUT ${C} Redis_Create`,
  `POST ${C}/export Redis_ExportData`,
  `POST ${C}/forceReboot Redis_ForceReboot`,
  `POST ${C}/import Redis_ImportData`,
  `GET ${C}/linkedServers LinkedServer_List`,
  `DELETE ${LS} LinkedServer_Delete`,
  `GET ${LS} LinkedServer_Get`,
  `PUT ${LS} LinkedServer_Create`,
  `POST ${C}/listKeys Redis_ListKeys`,
  `GET ${UN} Redis_ListUpgradeNotifications`,
  `DELETE ${PS} PatchSchedules_Delete`,
  `GET ${PS} PatchSchedules_Get`,
  `PUT ${PS} PatchSchedules_CreateOrUpdate`,
  `POST ${C}/regenerateKey Redis_RegenerateKey`,
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => {
  const [method, path, operationId] = route.split(" ") as [string, string, string];
  return { method, path, operationId };
});

const RETRYABLE = [429, 502, 503, 504];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode(text: string, ok: boolean, status: number): unknown {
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
 * All request material is validated before it reaches the network: the base
 * URL must be http(s) without embedded credentials, path parameters may not
 * escape their segment, header names/values are grammar-checked (no CRLF), and
 * request bodies are scrubbed of prototype-poisoning keys. Secrets are stripped
 * from every error message and error body.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const caches = await client.listRedis();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly v: string;
  private readonly t: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly to: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? BU;
    this.subscriptionId = options.subscriptionId ?? "";
    this.v = options.apiVersion ?? AV;
    this.t = options.accessToken;
    this.h = options.headers ?? {};
    this.to = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, pathParams: object = {}, query: Record<string, QueryValue> = {}): URL {
    const params = pathParams as Record<string, PathValue>;
    const base = new URL(this.baseUrl);
    assertBaseUrl(base);
    const path = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && params[key] === undefined ? this.subscriptionId : params[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const raw = String(value);
      assertPathValue(key, raw);
      return encodeURIComponent(raw);
    });
    const root = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    const url = new URL(`${root}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (unsafeKey(key)) {
        throw new Error("Unsafe query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Cache/operations` — list provider operations. */
  listOperations(o?: RequestOptions): Promise<OperationListResult> {
    return this.req("GET", OPS, {}, o);
  }

  /** `POST .../CheckNameAvailability` — check Redis cache name availability. */
  checkNameAvailability(body: CheckNameAvailabilityParameters, o?: RequestOptions): Promise<undefined> {
    return this.req("POST", `${S}/CheckNameAvailability`, {}, o, body);
  }

  /** `GET .../Microsoft.Cache/Redis` — list every cache in the subscription. */
  listRedis(o?: RequestOptions): Promise<RedisListResult> {
    return this.req("GET", `${S}/Redis`, {}, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../Redis` — list caches in a group. */
  listRedisByResourceGroup(resourceGroupName: string, o?: RequestOptions): Promise<RedisListResult> {
    return this.req("GET", `${G}/Redis`, { resourceGroupName }, o);
  }

  /** `GET .../Redis/{cacheName}/firewallRules` — list firewall rules of a cache. */
  listFirewallRules(
    cacheName: string,
    resourceGroupName: string,
    o?: RequestOptions
  ): Promise<RedisFirewallRuleListResult> {
    return this.req("GET", FW, { resourceGroupName, cacheName }, o);
  }

  /** `GET .../firewallRules/{ruleName}` — get a single firewall rule. */
  getFirewallRule(p: FirewallRuleParams, o?: RequestOptions): Promise<RedisFirewallRule> {
    return this.req("GET", FWR, p, o);
  }

  /** `PUT .../firewallRules/{ruleName}` — create or update a firewall rule. */
  createOrUpdateFirewallRule(
    p: FirewallRuleParams,
    body: RedisFirewallRuleCreateParameters,
    o?: RequestOptions
  ): Promise<RedisFirewallRule> {
    return this.req("PUT", FWR, p, o, body);
  }

  /** `DELETE .../firewallRules/{ruleName}` — delete a firewall rule. */
  async deleteFirewallRule(p: FirewallRuleParams, o?: RequestOptions): Promise<void> {
    await this.req("DELETE", FWR, p, o);
  }

  /** `GET .../Redis/{cacheName}/patchSchedules` — list patch schedules of a cache. */
  listPatchSchedulesByRedisResource(
    cacheName: string,
    resourceGroupName: string,
    o?: RequestOptions
  ): Promise<RedisPatchScheduleListResult> {
    return this.req("GET", `${R}/{cacheName}/patchSchedules`, { resourceGroupName, cacheName }, o);
  }

  /** `GET .../Redis/{name}` — get one Redis cache. */
  getRedis(p: CacheParams, o?: RequestOptions): Promise<RedisResource> {
    return this.req("GET", C, p, o);
  }

  /** `PUT .../Redis/{name}` — create or replace a Redis cache (long running). */
  createRedis(p: CacheParams, body: RedisCreateParameters, o?: RequestOptions): Promise<RedisResource> {
    return this.req("PUT", C, p, o, body);
  }

  /** `PATCH .../Redis/{name}` — update an existing Redis cache. */
  updateRedis(p: CacheParams, body: RedisUpdateParameters, o?: RequestOptions): Promise<RedisResource> {
    return this.req("PATCH", C, p, o, body);
  }

  /** `DELETE .../Redis/{name}` — delete a Redis cache (long running). */
  async deleteRedis(p: CacheParams, o?: RequestOptions): Promise<void> {
    await this.req("DELETE", C, p, o);
  }

  /** `POST .../Redis/{name}/export` — export cache data to blobs (long running). */
  async exportData(p: CacheParams, body: ExportRDBParameters, o?: RequestOptions): Promise<void> {
    await this.req("POST", `${C}/export`, p, o, body);
  }

  /** `POST .../Redis/{name}/import` — import data into a cache (long running). */
  async importData(p: CacheParams, body: ImportRDBParameters, o?: RequestOptions): Promise<void> {
    await this.req("POST", `${C}/import`, p, o, body);
  }

  /** `POST .../Redis/{name}/forceReboot` — reboot Redis node(s). */
  forceReboot(p: CacheParams, body: RedisRebootParameters, o?: RequestOptions): Promise<RedisForceRebootResponse> {
    return this.req("POST", `${C}/forceReboot`, p, o, body);
  }

  /** `GET .../Redis/{name}/linkedServers` — list linked servers of a cache. */
  listLinkedServers(p: CacheParams, o?: RequestOptions): Promise<RedisLinkedServerWithPropertiesList> {
    return this.req("GET", `${C}/linkedServers`, p, o);
  }

  /** `GET .../linkedServers/{linkedServerName}` — get one linked server. */
  getLinkedServer(p: LinkedServerParams, o?: RequestOptions): Promise<RedisLinkedServerWithProperties> {
    return this.req("GET", LS, p, o);
  }

  /** `PUT .../linkedServers/{linkedServerName}` — add a linked server (long running). */
  createLinkedServer(
    p: LinkedServerParams,
    body: RedisLinkedServerCreateParameters,
    o?: RequestOptions
  ): Promise<RedisLinkedServerWithProperties> {
    return this.req("PUT", LS, p, o, body);
  }

  /** `DELETE .../linkedServers/{linkedServerName}` — delete a linked server. */
  async deleteLinkedServer(p: LinkedServerParams, o?: RequestOptions): Promise<void> {
    await this.req("DELETE", LS, p, o);
  }

  /** `POST .../Redis/{name}/listKeys` — retrieve the cache access keys. */
  listKeys(p: CacheParams, o?: RequestOptions): Promise<RedisAccessKeys> {
    return this.req("POST", `${C}/listKeys`, p, o);
  }

  /** `GET .../Redis/{name}/listUpgradeNotifications` — upgrade notifications. */
  listUpgradeNotifications(p: CacheParams, history: number, o?: RequestOptions): Promise<NotificationListResponse> {
    const url = this.buildUrl(UN, p, { history, "api-version": o?.apiVersion ?? this.v });
    return this.send("GET", url, undefined, o, UN);
  }

  /** `GET .../Redis/{name}/patchSchedules/{default}` — get the patch schedule. */
  getPatchSchedule(p: CacheParams, o?: RequestOptions): Promise<RedisPatchSchedule> {
    return this.req("GET", PS, { ...p, [DEF]: DEF }, o);
  }

  /** `PUT .../patchSchedules/{default}` — create or replace the patch schedule. */
  createOrUpdatePatchSchedule(
    p: CacheParams,
    body: RedisPatchSchedule,
    o?: RequestOptions
  ): Promise<RedisPatchSchedule> {
    return this.req("PUT", PS, { ...p, [DEF]: DEF }, o, body);
  }

  /** `DELETE .../patchSchedules/{default}` — delete the patch schedule. */
  async deletePatchSchedule(p: CacheParams, o?: RequestOptions): Promise<void> {
    await this.req("DELETE", PS, { ...p, [DEF]: DEF }, o);
  }

  /** `POST .../Redis/{name}/regenerateKey` — regenerate a cache access key. */
  regenerateKey(p: CacheParams, body: RedisRegenerateKeyParameters, o?: RequestOptions): Promise<RedisAccessKeys> {
    return this.req("POST", `${C}/regenerateKey`, p, o, body);
  }

  private req<T>(method: string, template: string, params: object, o: RequestOptions = {}, body?: unknown): Promise<T> {
    const url = this.buildUrl(template, params, { "api-version": o.apiVersion ?? this.v });
    return this.send<T>(method, url, body, o, template);
  }

  private async send<T>(method: string, url: URL, body: unknown, o: RequestOptions = {}, label: string): Promise<T> {
    const payload = body === undefined ? undefined : JSON.stringify(cleanPayload(body));
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.to);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          headers.set(headerName(key), headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const resolved = typeof this.t === "function" ? await this.t() : this.t;
        token = resolved;
        if (resolved) {
          headers.set("Authorization", headerValue(`Bearer ${resolved}`));
        }
        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const data = decode(await response.text(), response.ok, response.status);
        if (response.ok) {
          return data as T;
        }
        const after = Number(response.headers.get("Retry-After") ?? "0");
        if (RETRYABLE.includes(response.status) && attempt < this.r) {
          await wait(after > 0 ? Math.min(after * 1000, 2_000) : this.d * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, data);
      } catch (error) {
        const safe = sanitizeError(error, token);
        if (safe instanceof ApiError || attempt >= this.r) {
          throw safe;
        }
        await wait(this.d * (attempt + 1));
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
