/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API.
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every operation is one row of the {@link ROUTES} table; the request core is
 * a single generic function so the minified bundle stays tiny.
 */
import {
  assertSafePath,
  headerName,
  headerValue,
  pathSegment,
  queryName,
  queryValue,
  redactSecrets,
  sanitizeJson,
} from "./sanitize";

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

/** JSON object with free-form keys, used for OpenAPI request/response bodies. */
export type JsonObject = Record<string, unknown>;

/** Path/query parameters keyed by their OpenAPI name. */
export type PathParams = Record<string, string>;

/** Parameters shared by every operation of this API. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for operations scoped to a network watcher. */
export interface NetworkWatcherParams extends ResourceGroupParams {
  networkWatcherName: string;
}

/** Parameters for operations scoped to a connection monitor. */
export interface ConnectionMonitorParams extends NetworkWatcherParams {
  connectionMonitorName: string;
}

/** Parameters for operations scoped to a packet capture session. */
export interface PacketCaptureParams extends NetworkWatcherParams {
  packetCaptureName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
  /** Async credential provider (for example an OAuth token source). */
  auth?: () => string | Promise<string>;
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2019-04-01";
const RETRYABLE = new Set([429, 502, 503, 504]);

// Path templates, shared by the route table and the MCP tool descriptions.
const W = "/providers/Microsoft.Network/networkWatchers";
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const NW = `${RG}${W}/{networkWatcherName}`;
const CM = `${NW}/connectionMonitors/{connectionMonitorName}`;
const PC = `${NW}/packetCaptures/{packetCaptureName}`;

/** Route table: `[path template, method, operationId]` for 100% of operations. */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  [`${SUB}${W}`, "GET", "NetworkWatchers_ListAll"],
  [`${RG}${W}`, "GET", "NetworkWatchers_List"],
  [NW, "DELETE", "NetworkWatchers_Delete"],
  [NW, "GET", "NetworkWatchers_Get"],
  [NW, "PATCH", "NetworkWatchers_UpdateTags"],
  [NW, "PUT", "NetworkWatchers_CreateOrUpdate"],
  [`${NW}/availableProvidersList`, "POST", "NetworkWatchers_ListAvailableProviders"],
  [`${NW}/azureReachabilityReport`, "POST", "NetworkWatchers_GetAzureReachabilityReport"],
  [`${NW}/configureFlowLog`, "POST", "NetworkWatchers_SetFlowLogConfiguration"],
  [`${NW}/connectionMonitors`, "GET", "ConnectionMonitors_List"],
  [CM, "DELETE", "ConnectionMonitors_Delete"],
  [CM, "GET", "ConnectionMonitors_Get"],
  [CM, "PUT", "ConnectionMonitors_CreateOrUpdate"],
  [`${CM}/query`, "POST", "ConnectionMonitors_Query"],
  [`${CM}/start`, "POST", "ConnectionMonitors_Start"],
  [`${CM}/stop`, "POST", "ConnectionMonitors_Stop"],
  [`${NW}/connectivityCheck`, "POST", "NetworkWatchers_CheckConnectivity"],
  [`${NW}/ipFlowVerify`, "POST", "NetworkWatchers_VerifyIPFlow"],
  [`${NW}/networkConfigurationDiagnostic`, "POST", "NetworkWatchers_GetNetworkConfigurationDiagnostic"],
  [`${NW}/nextHop`, "POST", "NetworkWatchers_GetNextHop"],
  [`${NW}/packetCaptures`, "GET", "PacketCaptures_List"],
  [PC, "DELETE", "PacketCaptures_Delete"],
  [PC, "GET", "PacketCaptures_Get"],
  [PC, "PUT", "PacketCaptures_Create"],
  [`${PC}/queryStatus`, "POST", "PacketCaptures_GetStatus"],
  [`${PC}/stop`, "POST", "PacketCaptures_Stop"],
  [`${NW}/queryFlowLogStatus`, "POST", "NetworkWatchers_GetFlowLogStatus"],
  [`${NW}/queryTroubleshootResult`, "POST", "NetworkWatchers_GetTroubleshootingResult"],
  [`${NW}/securityGroupView`, "POST", "NetworkWatchers_GetVMSecurityRules"],
  [`${NW}/topology`, "POST", "NetworkWatchers_GetTopology"],
  [`${NW}/troubleshoot`, "POST", "NetworkWatchers_GetTroubleshooting"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, method, operationId]) => ({
  method,
  path,
  operationId,
}));

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode(text: string, ok: boolean): unknown {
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

function retryDelay(response: Response, attempt: number, baseDelay: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  return Number.isFinite(retryAfter) && retryAfter > 0
    ? Math.min(retryAfter * 1000, 2_000)
    : baseDelay * (attempt + 1);
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid" });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly opts: ClientOptions;
  private readonly fetchImpl: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.opts = options;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path, expanding `{param}`
   * segments. Path parameters are percent-encoded into a single segment and
   * rejected when they are dot segments or contain control characters, so a
   * hostile value can neither traverse the path nor change the origin.
   */
  buildUrl(path: string, pathParams: PathParams, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Path must be relative to the API base URL");
    }
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return pathSegment(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${expanded}`);
    if (url.username || url.password || baseUrl.username || baseUrl.password) {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.host !== baseUrl.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assertSafePath(url.pathname);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(queryName(key), queryValue(String(value)));
      }
    }
    return url;
  }

  /** Execute one route of {@link ROUTES} by index, with retries, timeout and abort. */
  async call(
    index: number,
    params: PathParams,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const route = ROUTES[index];
    if (!route) {
      throw new Error(`Unknown route: ${index}`);
    }
    const [path, method] = route;
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    const url = this.buildUrl(path, params, { "api-version": params.apiVersion ?? API_VERSION });
    const extra = Object.entries(this.opts.headers ?? {}).map(
      ([key, value]) => [headerName(key), headerValue(value)] as const
    );
    const credential = this.opts.auth === undefined ? undefined : await this.opts.auth();
    const authorization = credential === undefined ? undefined : `Bearer ${headerValue(credential)}`;
    const maxRetries = this.opts.maxRetries ?? 2;
    const baseDelay = this.opts.baseDelayMs ?? 50;
    const outer = options.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs ?? 15_000);
      const forward = (): void => controller.abort();
      outer?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of extra) {
          headers.set(key, value);
        }
        if (authorization !== undefined) {
          headers.set("Authorization", authorization);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = decode(await response.text(), response.ok);
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          await sleep(retryDelay(response, attempt, baseDelay));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Request failed";
        const failure =
          error instanceof ApiError ? error : new ApiError(redactSecrets(message), 0, undefined);
        if (error instanceof ApiError || attempt >= maxRetries) {
          throw failure;
        }
        await sleep(baseDelay * (attempt + 1));
      } finally {
        clearTimeout(timer);
        outer?.removeEventListener("abort", forward);
      }
    }
  }

  networkWatchersListAll(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(0, p, undefined, o);
  }

  networkWatchersList(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(1, p, undefined, o);
  }

  networkWatchersDelete(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(2, p, undefined, o);
  }

  networkWatchersGet(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(3, p, undefined, o);
  }

  networkWatchersUpdateTags(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(4, p, b, o);
  }

  networkWatchersCreateOrUpdate(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(5, p, b, o);
  }

  networkWatchersListAvailableProviders(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(6, p, b, o);
  }

  networkWatchersGetAzureReachabilityReport(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(7, p, b, o);
  }

  networkWatchersSetFlowLogConfiguration(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(8, p, b, o);
  }

  connectionMonitorsList(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(9, p, undefined, o);
  }

  connectionMonitorsDelete(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(10, p, undefined, o);
  }

  connectionMonitorsGet(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(11, p, undefined, o);
  }

  connectionMonitorsCreateOrUpdate(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(12, p, b, o);
  }

  connectionMonitorsQuery(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(13, p, undefined, o);
  }

  connectionMonitorsStart(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(14, p, undefined, o);
  }

  connectionMonitorsStop(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(15, p, undefined, o);
  }

  networkWatchersCheckConnectivity(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(16, p, b, o);
  }

  networkWatchersVerifyIPFlow(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(17, p, b, o);
  }

  networkWatchersGetNetworkConfigurationDiagnostic(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(18, p, b, o);
  }

  networkWatchersGetNextHop(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(19, p, b, o);
  }

  packetCapturesList(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(20, p, undefined, o);
  }

  packetCapturesDelete(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(21, p, undefined, o);
  }

  packetCapturesGet(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(22, p, undefined, o);
  }

  packetCapturesCreate(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(23, p, b, o);
  }

  packetCapturesGetStatus(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(24, p, undefined, o);
  }

  packetCapturesStop(p: PathParams, o?: RequestOptions): Promise<JsonObject> {
    return this.call(25, p, undefined, o);
  }

  networkWatchersGetFlowLogStatus(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(26, p, b, o);
  }

  networkWatchersGetTroubleshootingResult(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(27, p, b, o);
  }

  networkWatchersGetVMSecurityRules(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(28, p, b, o);
  }

  networkWatchersGetTopology(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(29, p, b, o);
  }

  networkWatchersGetTroubleshooting(p: PathParams, b: JsonObject, o?: RequestOptions): Promise<JsonObject> {
    return this.call(30, p, b, o);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
