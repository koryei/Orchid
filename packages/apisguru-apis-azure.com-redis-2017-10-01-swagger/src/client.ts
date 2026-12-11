/**
 * Zero-dependency TypeScript SDK for the Azure Redis Cache management API
 * (`apisguru-apis-azure.com-redis-2017-10-01-swagger`).
 *
 * Every route is declared once in a compact table; the `SDK_ENDPOINTS`
 * manifest, the client operations and their request functions are all
 * derived from it. Uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

import {
  assertSafePayload,
  encodePathSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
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

/** String map used by tags and Redis configuration dictionaries. */
export type StringMap = Record<string, string>;

/** Loosely typed JSON payload returned by the service. */
export type Json = Record<string, unknown>;

export type OperationDisplay = Json;
export type Operation = Json;
export type OperationListResult = Json;
export type Sku = Json;
export type RedisAccessKeys = Json;
export type RedisCommonProperties = Json;
export type RedisCreateProperties = Json;
export type RedisProperties = Json;
export type RedisUpdateProperties = Json;
export type Resource = Json;
export type TrackedResource = Json;
export type RedisLinkedServer = Json;
export type RedisResource = Json;
export type RedisListResult = Json;
export type RedisForceRebootResponse = Json;
export type RedisFirewallRuleProperties = Json;
export type RedisFirewallRule = Json;
export type RedisFirewallRuleListResult = Json;
export type ScheduleEntry = Json;
export type ScheduleEntries = Json;
export type RedisPatchSchedule = Json;
export type RedisPatchScheduleListResult = Json;
export type UpgradeNotification = Json;
export type NotificationListResponse = Json;
export type RedisLinkedServerProperties = Json;
export type RedisLinkedServerWithProperties = Json;
export type RedisLinkedServerWithPropertiesList = Json;

export type RedisCreateParameters = unknown;
export type RedisUpdateParameters = unknown;
export type CheckNameAvailabilityParameters = unknown;
export type ExportRDBParameters = unknown;
export type ImportRDBParameters = unknown;
export type RedisRebootParameters = unknown;
export type RedisRegenerateKeyParameters = unknown;
export type RedisFirewallRuleCreateParameters = unknown;
export type RedisLinkedServerCreateProperties = unknown;
export type RedisLinkedServerCreateParameters = unknown;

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
const HTTP_PROTOCOLS = new Set<string>(["https:", "http:"]);

/**
 * Refuse URLs that could redirect a request off-origin.
 *
 * `new URL("https://base/https://evil.test/")` stays same-origin, but
 * userinfo (`https://base@evil.test`), protocol changes and origin drift
 * would all let a hostile base URL or path escape the API host.
 */
function assertSameOrigin(url: URL, base: URL): void {
  if (!HTTP_PROTOCOLS.has(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Credentials in URL are not allowed (SSRF blocked)");
  }
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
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

const SUB = "/subscriptions/{subscriptionId}";
const MC = "/providers/Microsoft.Cache";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const CACHE = `${RG}${MC}/Redis`;
const NAMED = `${CACHE}/{name}`;
const BY_CACHE = `${CACHE}/{cacheName}`;

type Row = readonly [name: string, method: string, path: string, query?: string];

/** Single source of truth: operation name, HTTP method, path template, extra query parameter. */
const ROWS: readonly Row[] = [
  ["operationsList", "GET", `${MC}/operations`],
  ["redisCheckNameAvailability", "POST", `${SUB}${MC}/CheckNameAvailability`],
  ["redisList", "GET", `${SUB}${MC}/Redis`],
  ["redisListByResourceGroup", "GET", CACHE],
  ["firewallRulesListByRedisResource", "GET", `${BY_CACHE}/firewallRules`],
  ["firewallRulesDelete", "DELETE", `${BY_CACHE}/firewallRules/{ruleName}`],
  ["firewallRulesGet", "GET", `${BY_CACHE}/firewallRules/{ruleName}`],
  ["firewallRulesCreateOrUpdate", "PUT", `${BY_CACHE}/firewallRules/{ruleName}`],
  ["patchSchedulesListByRedisResource", "GET", `${BY_CACHE}/patchSchedules`],
  ["redisDelete", "DELETE", NAMED],
  ["redisGet", "GET", NAMED],
  ["redisUpdate", "PATCH", NAMED],
  ["redisCreate", "PUT", NAMED],
  ["redisExportData", "POST", `${NAMED}/export`],
  ["redisForceReboot", "POST", `${NAMED}/forceReboot`],
  ["redisImportData", "POST", `${NAMED}/import`],
  ["linkedServerList", "GET", `${NAMED}/linkedServers`],
  ["linkedServerDelete", "DELETE", `${NAMED}/linkedServers/{linkedServerName}`],
  ["linkedServerGet", "GET", `${NAMED}/linkedServers/{linkedServerName}`],
  ["linkedServerCreate", "PUT", `${NAMED}/linkedServers/{linkedServerName}`],
  ["redisListKeys", "POST", `${NAMED}/listKeys`],
  ["redisListUpgradeNotifications", "GET", `${NAMED}/listUpgradeNotifications`, "history"],
  ["patchSchedulesDelete", "DELETE", `${NAMED}/patchSchedules/{default}`],
  ["patchSchedulesGet", "GET", `${NAMED}/patchSchedules/{default}`],
  ["patchSchedulesCreateOrUpdate", "PUT", `${NAMED}/patchSchedules/{default}`],
  ["redisRegenerateKey", "POST", `${NAMED}/regenerateKey`],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([name, method, path]) => ({
  method,
  path,
  operationId: name,
}));

type Params = Record<string, unknown>;
type Op = (params: Params, options?: RequestOptions) => Promise<Json>;
const METHOD = /^[A-Z]+$/;

/**
 * Typed client for the Azure Redis Cache management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const caches = await client.redisList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  declare operationsList: (
    params?: ApiVersionParams,
    options?: RequestOptions
  ) => Promise<OperationListResult>;
  declare redisCheckNameAvailability: (
    params: SubscriptionParams & WithBody<CheckNameAvailabilityParameters>,
    options?: RequestOptions
  ) => Promise<void>;
  declare redisList: (params: SubscriptionParams, options?: RequestOptions) => Promise<RedisListResult>;
  declare redisListByResourceGroup: (
    params: ResourceGroupParams,
    options?: RequestOptions
  ) => Promise<RedisListResult>;
  declare firewallRulesListByRedisResource: (
    params: CacheNameParams,
    options?: RequestOptions
  ) => Promise<RedisFirewallRuleListResult>;
  declare firewallRulesDelete: (params: FirewallRuleParams, options?: RequestOptions) => Promise<void>;
  declare firewallRulesGet: (
    params: FirewallRuleParams,
    options?: RequestOptions
  ) => Promise<RedisFirewallRule>;
  declare firewallRulesCreateOrUpdate: (
    params: FirewallRuleParams & WithBody<RedisFirewallRuleCreateParameters>,
    options?: RequestOptions
  ) => Promise<RedisFirewallRule>;
  declare patchSchedulesListByRedisResource: (
    params: CacheNameParams,
    options?: RequestOptions
  ) => Promise<RedisPatchScheduleListResult>;
  declare redisDelete: (params: RedisParams, options?: RequestOptions) => Promise<void>;
  declare redisGet: (params: RedisParams, options?: RequestOptions) => Promise<RedisResource>;
  declare redisUpdate: (
    params: RedisParams & WithBody<RedisUpdateParameters>,
    options?: RequestOptions
  ) => Promise<RedisResource>;
  declare redisCreate: (
    params: RedisParams & WithBody<RedisCreateParameters>,
    options?: RequestOptions
  ) => Promise<RedisResource>;
  declare redisExportData: (
    params: RedisParams & WithBody<ExportRDBParameters>,
    options?: RequestOptions
  ) => Promise<void>;
  declare redisForceReboot: (
    params: RedisParams & WithBody<RedisRebootParameters>,
    options?: RequestOptions
  ) => Promise<RedisForceRebootResponse>;
  declare redisImportData: (
    params: RedisParams & WithBody<ImportRDBParameters>,
    options?: RequestOptions
  ) => Promise<void>;
  declare linkedServerList: (
    params: RedisParams,
    options?: RequestOptions
  ) => Promise<RedisLinkedServerWithPropertiesList>;
  declare linkedServerDelete: (params: LinkedServerParams, options?: RequestOptions) => Promise<void>;
  declare linkedServerGet: (
    params: LinkedServerParams,
    options?: RequestOptions
  ) => Promise<RedisLinkedServerWithProperties>;
  declare linkedServerCreate: (
    params: LinkedServerParams & WithBody<RedisLinkedServerCreateParameters>,
    options?: RequestOptions
  ) => Promise<RedisLinkedServerWithProperties>;
  declare redisListKeys: (params: RedisParams, options?: RequestOptions) => Promise<RedisAccessKeys>;
  declare redisListUpgradeNotifications: (
    params: RedisParams & { readonly history: number },
    options?: RequestOptions
  ) => Promise<NotificationListResponse>;
  declare patchSchedulesDelete: (params: PatchScheduleParams, options?: RequestOptions) => Promise<void>;
  declare patchSchedulesGet: (
    params: PatchScheduleParams,
    options?: RequestOptions
  ) => Promise<RedisPatchSchedule>;
  declare patchSchedulesCreateOrUpdate: (
    params: PatchScheduleParams & WithBody<RedisPatchSchedule>,
    options?: RequestOptions
  ) => Promise<RedisPatchSchedule>;
  declare redisRegenerateKey: (
    params: RedisParams & WithBody<RedisRegenerateKeyParameters>,
    options?: RequestOptions
  ) => Promise<RedisAccessKeys>;

  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshMutex: Map<string, Promise<boolean>> = new Map();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const api = this as unknown as Record<string, Op>;
    for (const [name, method, template, extra] of ROWS) {
      api[name] = (params: Params = {}, options: RequestOptions = {}) =>
        this.call(method, template, extra, params, options);
    }
  }

  /** Remove every known secret from an outbound message. */
  redact(text: string): string {
    return redactSecrets(text, [this.accessToken, ...Object.values(this.headers)]);
  }

  /**
   * Collapse concurrent refreshes for the same token key.
   *
   * A mutex race would otherwise let N parallel 401s each mint a new token and
   * invalidate one another; callers share a single in-flight refresh instead.
   */
  async refreshOnce(key: string, refresh: () => Promise<boolean>): Promise<boolean> {
    const inFlight = this.refreshMutex.get(key);
    if (inFlight !== undefined) {
      return inFlight;
    }
    const pending = refresh().finally(() => {
      this.refreshMutex.delete(key);
    });
    this.refreshMutex.set(key, pending);
    return pending;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    assertSameOrigin(baseUrl, baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${baseUrl.origin}${relative}`);
    assertSameOrigin(url, baseUrl);
    if (!url.pathname.startsWith(baseUrl.pathname)) {
      throw new Error("URL path escaped the API root (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = sanitizeHeaderValue(String(value));
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Dispatch one table-driven operation. */
  async call(
    method: string,
    template: string,
    extra: string | undefined,
    params: Params,
    options: RequestOptions
  ): Promise<Json> {
    const path = template.replace(/\{(\w+)\}/g, (_match: string, key: string) =>
      encodePathSegment(String(params[key] ?? params[`${key}Name`] ?? ""), key)
    );
    const query: Record<string, QueryValue> = {
      "api-version": (params.apiVersion as string | undefined) ?? this.apiVersion,
    };
    if (extra !== undefined && params[extra] !== undefined) {
      query[extra] = params[extra] as QueryValue;
    }
    return this.request(method, path, query, params.body, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Json> {
    if (!METHOD.test(method)) {
      throw new Error(`Invalid HTTP method: ${method}`);
    }
    if (body !== undefined) {
      assertSafePayload(body);
    }
    const url = this.buildUrl(path, query);
    const serialized = body === undefined ? undefined : JSON.stringify(body);
    const host = url.host;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serialized !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serialized;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        const retryAfter = response.headers.get("Retry-After");

        if (response.ok) {
          return parsed as Json;
        }
        const message = this.redact(`HTTP ${response.status} for ${method} ${path}`);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(retryAfter, attempt));
          continue;
        }
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const detail = error instanceof Error ? this.redact(error.message) : "request failed";
        throw new Error(this.redact(`Request failed for ${method} ${host}: ${detail}`));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(retryAfterHeader: string | null, attempt: number): number {
    const retryAfter = Number(retryAfterHeader ?? "0");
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
