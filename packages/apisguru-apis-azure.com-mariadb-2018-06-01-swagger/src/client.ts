/**
 * Zero-dependency TypeScript SDK for the Azure Database for MariaDB management
 * API (`apisguru-apis-azure.com-mariadb-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact table, so the request pipeline is
 * shared and the bundle stays tiny.
 */
import { OPS } from "./endpoints";
import { UNSAFE_KEYS, headerPair, own, pathSegment, redactSecrets, sanitizeBody } from "./guard";
import type {
  Advisor,
  AdvisorsResultList,
  Configuration,
  ConfigurationListResult,
  Database,
  DatabaseListResult,
  FirewallRule,
  FirewallRuleListResult,
  LogFileListResult,
  NameAvailability,
  OperationListResult,
  PerformanceTierListResult,
  QueryStatistic,
  QueryText,
  QueryTextsResultList,
  RecommendationAction,
  RecommendationActionsResultList,
  RecommendedActionSessionsOperationStatus,
  Server,
  ServerListResult,
  ServerSecurityAlertPolicy,
  TopQueryStatisticsResultList,
  VirtualNetworkRule,
  VirtualNetworkRuleListResult,
  WaitStatistic,
  WaitStatisticsResultList,
} from "./types";

export * from "./types";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryDelayMs?: number;
  fetch?: FetchLike;
}

/** Path parameters identifying a subscription-scoped collection. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Path parameters identifying a server-scoped collection. */
export interface ServerParams extends SubscriptionParams {
  resourceGroupName: string;
  serverName: string;
}

/** Path parameters identifying a single named child resource of a server. */
export interface ServerChildParams extends ServerParams {
  resourceName: string;
}

/** Union of every parameter accepted by any operation of this SDK. */
export interface Params extends Partial<ServerChildParams> {
  locationName?: string;
  operationId?: string;
  queryIds?: readonly string[];
  sessionId?: string;
  databaseName?: string;
  body?: unknown;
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

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-06-01";
const MAX_RETRY_DELAY_MS = 2_000;
const MAX_DEPTH = 256;
const RETRYABLE = new Set([429, 502, 503, 504]);
const FIXED = "subscriptionId,resourceGroupName,serverName,locationName,operationId";

type Dict = Record<string, unknown>;

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  return reason instanceof Error && reason.name !== "AbortError" ? reason : new Error("The operation was aborted");
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(abortError(signal));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal as AbortSignal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Depth-limited, prototype-pollution-safe rebuild of a parsed JSON document. */
function sanitize(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new ApiError("Response JSON nested too deeply", 200, undefined);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitize(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Dict = {};
    for (const [key, entry] of Object.entries(value as Dict)) {
      if (!UNSAFE_KEYS.has(key)) {
        out[key] = sanitize(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Parse a `Retry-After` header expressed as delta-seconds or an HTTP date. */
function retryAfter(value: string | null): number | null {
  const trimmed = value?.trim() ?? "";
  const seconds = Number(trimmed);
  if (trimmed.length > 0 && !Number.isNaN(seconds)) {
    return seconds * 1000;
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** Every interpolated path parameter must be an own, non-empty string. */
function pathValue(values: Params, key: string): unknown {
  const direct = own(values, key);
  if (direct !== undefined) {
    return direct;
  }
  return FIXED.includes(key) ? undefined : own(values, "resourceName");
}

/** Interpolate every templated segment of a path template. */
function fillPath(template: string, values: Params): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const raw = pathValue(values, key);
    if (typeof raw !== "string" || raw.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return pathSegment(raw, key);
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Defaults merged over the caller's options. */
type Settings = Required<Omit<ClientOptions, "accessToken" | "headers" | "fetch">> &
  Pick<ClientOptions, "accessToken" | "headers" | "fetch">;

/** Reject CRLF header injection before a value reaches `Headers`. */
function headerValue(name: string, value: string): string {
  headerPair(name, value);
  return value;
}

/**
 * Typed client for the Azure Database for MariaDB management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const servers = await client.serversList({ subscriptionId: "sub" });
 */
export interface OrchidClient {
  operationsList(params?: Params, options?: RequestOptions): Promise<OperationListResult>;
  checkNameAvailabilityExecute(params?: Params, options?: RequestOptions): Promise<NameAvailability>;
  locationBasedPerformanceTierList(params?: Params, options?: RequestOptions): Promise<PerformanceTierListResult>;
  locationBasedRecommendedActionSessionsOperationStatusGet(
    params?: Params,
    options?: RequestOptions
  ): Promise<RecommendedActionSessionsOperationStatus>;
  locationBasedRecommendedActionSessionsResultList(
    params?: Params,
    options?: RequestOptions
  ): Promise<RecommendationActionsResultList>;
  serversList(params?: Params, options?: RequestOptions): Promise<ServerListResult>;
  serversListByResourceGroup(params?: Params, options?: RequestOptions): Promise<ServerListResult>;
  serversDelete(params?: Params, options?: RequestOptions): Promise<void>;
  serversGet(params?: Params, options?: RequestOptions): Promise<Server>;
  serversUpdate(params?: Params, options?: RequestOptions): Promise<Server>;
  serversCreate(params?: Params, options?: RequestOptions): Promise<Server>;
  advisorsListByServer(params?: Params, options?: RequestOptions): Promise<AdvisorsResultList>;
  advisorsGet(params?: Params, options?: RequestOptions): Promise<Advisor>;
  createRecommendedActionSession(params?: Params, options?: RequestOptions): Promise<void>;
  recommendedActionsListByServer(params?: Params, options?: RequestOptions): Promise<RecommendationActionsResultList>;
  recommendedActionsGet(params?: Params, options?: RequestOptions): Promise<RecommendationAction>;
  configurationsListByServer(params?: Params, options?: RequestOptions): Promise<ConfigurationListResult>;
  configurationsGet(params?: Params, options?: RequestOptions): Promise<Configuration>;
  configurationsCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<Configuration>;
  databasesListByServer(params?: Params, options?: RequestOptions): Promise<DatabaseListResult>;
  databasesDelete(params?: Params, options?: RequestOptions): Promise<void>;
  databasesGet(params?: Params, options?: RequestOptions): Promise<Database>;
  databasesCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<Database>;
  firewallRulesListByServer(params?: Params, options?: RequestOptions): Promise<FirewallRuleListResult>;
  firewallRulesDelete(params?: Params, options?: RequestOptions): Promise<void>;
  firewallRulesGet(params?: Params, options?: RequestOptions): Promise<FirewallRule>;
  firewallRulesCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<FirewallRule>;
  logFilesListByServer(params?: Params, options?: RequestOptions): Promise<LogFileListResult>;
  queryTextsListByServer(params?: Params, options?: RequestOptions): Promise<QueryTextsResultList>;
  queryTextsGet(params?: Params, options?: RequestOptions): Promise<QueryText>;
  replicasListByServer(params?: Params, options?: RequestOptions): Promise<ServerListResult>;
  serversRestart(params?: Params, options?: RequestOptions): Promise<void>;
  serverSecurityAlertPoliciesGet(params?: Params, options?: RequestOptions): Promise<ServerSecurityAlertPolicy>;
  serverSecurityAlertPoliciesCreateOrUpdate(
    params?: Params,
    options?: RequestOptions
  ): Promise<ServerSecurityAlertPolicy>;
  topQueryStatisticsListByServer(params?: Params, options?: RequestOptions): Promise<TopQueryStatisticsResultList>;
  topQueryStatisticsGet(params?: Params, options?: RequestOptions): Promise<QueryStatistic>;
  virtualNetworkRulesListByServer(params?: Params, options?: RequestOptions): Promise<VirtualNetworkRuleListResult>;
  virtualNetworkRulesDelete(params?: Params, options?: RequestOptions): Promise<void>;
  virtualNetworkRulesGet(params?: Params, options?: RequestOptions): Promise<VirtualNetworkRule>;
  virtualNetworkRulesCreateOrUpdate(params?: Params, options?: RequestOptions): Promise<VirtualNetworkRule>;
  waitStatisticsListByServer(params?: Params, options?: RequestOptions): Promise<WaitStatisticsResultList>;
  waitStatisticsGet(params?: Params, options?: RequestOptions): Promise<WaitStatistic>;
}

/** Table-driven client: one shared request pipeline for every operation. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly config: Settings;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.config = {
      ...options,
      baseUrl: options.baseUrl ?? BASE_URL,
      apiVersion: options.apiVersion ?? API_VERSION,
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      maxRetryDelayMs: options.maxRetryDelayMs ?? MAX_RETRY_DELAY_MS,
    };
    this.baseUrl = this.config.baseUrl;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("Origin override rejected: URL escaped the configured base origin");
    }
    if (query !== undefined) {
      for (const key of Object.keys(query)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Prototype-polluting query key rejected: ${key}`);
        }
        const value = own(query, key) as QueryValue;
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url;
  }

  /** Execute one table row: interpolate, add query parameters, dispatch. */
  send<T>(method: string, path: string, params: Params = {}, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(fillPath(path, params), {
      "api-version": params.apiVersion ?? this.config.apiVersion,
      sessionId: own(params, "sessionId") as QueryValue,
      databaseName: own(params, "databaseName") as QueryValue,
    });
    for (const queryId of params.queryIds ?? []) {
      url.searchParams.append("queryIds", queryId);
    }
    return this.dispatch<T>(method, url, params.body, options);
  }

  private async dispatch<T>(method: string, url: URL, body: unknown, options: RequestOptions): Promise<T> {
    const { maxRetries, baseDelayMs, maxRetryDelayMs, timeoutMs, accessToken, headers: extra } = this.config;
    for (let attempt = 0; ; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortError(options.signal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      let delay = baseDelayMs * 2 ** attempt;
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(extra ?? {})) {
          headers.set(headerValue(name, value), value);
        }
        headers.set("Accept", "application/json");
        if (accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue("Authorization", accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(sanitizeBody(body));
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = sanitize(JSON.parse(text));
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
            parsed = text;
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        const failure = new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${url.pathname}`, accessToken),
          response.status,
          parsed
        );
        if (!RETRYABLE.has(response.status) || attempt === maxRetries) {
          throw failure;
        }
        delay = Math.min(retryAfter(response.headers.get("Retry-After")) ?? delay, maxRetryDelayMs);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted) {
          throw error instanceof ApiError ? error : abortError(options.signal as AbortSignal);
        }
        if (attempt === maxRetries) {
          const message = error instanceof Error ? error.message : "Request failed";
          throw new Error(redactSecrets(message, accessToken));
        }
        delay = baseDelayMs * (attempt + 1);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
      await sleep(delay, options.signal);
    }
  }
}

/** Signature of one generated operation method. */
type Operation = (params?: Params, options?: RequestOptions) => Promise<unknown>;

const prototype = OrchidClient.prototype as unknown as Record<string, Operation>;
for (const [method, path, operationId] of OPS) {
  prototype[operationId] = function (
    this: OrchidClient,
    params: Params = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send(method, path, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
