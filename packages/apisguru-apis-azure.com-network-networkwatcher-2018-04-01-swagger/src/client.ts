/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API.
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 *
 * Every operation is declared exactly once in {@link ROUTES}; the manifest
 * (`SDK_ENDPOINTS`), the typed method surface and the runtime dispatch are all
 * derived from that table, so they can never drift apart.
 */

import { createSingleFlight, hasTraversal, safePathSegment } from "./guards";
import type {
  AvailableProvidersList,
  AvailableProvidersListParameters,
  AzureReachabilityReport,
  AzureReachabilityReportParameters,
  ClientOptions,
  ConnectionMonitor,
  ConnectionMonitorListResult,
  ConnectionMonitorQueryResult,
  ConnectionMonitorResult,
  ConnectivityInformation,
  ConnectivityParameters,
  EndpointSpec,
  FetchLike,
  FlowLogInformation,
  FlowLogStatusParameters,
  NetworkWatcher,
  NetworkWatcherListResult,
  NextHopParameters,
  NextHopResult,
  PacketCapture,
  PacketCaptureListResult,
  PacketCaptureQueryStatusResult,
  PacketCaptureResult,
  QueryTroubleshootingParameters,
  QueryValue,
  RequestOptions,
  SecurityGroupViewParameters,
  SecurityGroupViewResult,
  TagsObject,
  Topology,
  TopologyParameters,
  TroubleshootingParameters,
  TroubleshootingResult,
  VerificationIPFlowParameters,
  VerificationIPFlowResult,
} from "./types";

export type * from "./types";

const S = "/subscriptions/{subscriptionId}";
const G = `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`;
const M = `${G}/connectionMonitors/{connectionMonitorName}`;
const P = `${G}/packetCaptures/{packetCaptureName}`;

/** Single source of truth: `[operationId, method, path]` for the 30 operations. */
const ROUTES = [
  ["NetworkWatchers_ListAll", "GET", `${S}/providers/Microsoft.Network/networkWatchers`],
  ["NetworkWatchers_List", "GET", `${S}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`],
  ["NetworkWatchers_Delete", "DELETE", G],
  ["NetworkWatchers_Get", "GET", G],
  ["NetworkWatchers_UpdateTags", "PATCH", G],
  ["NetworkWatchers_CreateOrUpdate", "PUT", G],
  ["NetworkWatchers_ListAvailableProviders", "POST", `${G}/availableProvidersList`],
  ["NetworkWatchers_GetAzureReachabilityReport", "POST", `${G}/azureReachabilityReport`],
  ["NetworkWatchers_SetFlowLogConfiguration", "POST", `${G}/configureFlowLog`],
  ["ConnectionMonitors_List", "GET", `${G}/connectionMonitors`],
  ["ConnectionMonitors_Delete", "DELETE", M],
  ["ConnectionMonitors_Get", "GET", M],
  ["ConnectionMonitors_CreateOrUpdate", "PUT", M],
  ["ConnectionMonitors_Query", "POST", `${M}/query`],
  ["ConnectionMonitors_Start", "POST", `${M}/start`],
  ["ConnectionMonitors_Stop", "POST", `${M}/stop`],
  ["NetworkWatchers_CheckConnectivity", "POST", `${G}/connectivityCheck`],
  ["NetworkWatchers_VerifyIPFlow", "POST", `${G}/ipFlowVerify`],
  ["NetworkWatchers_GetNextHop", "POST", `${G}/nextHop`],
  ["PacketCaptures_List", "GET", `${G}/packetCaptures`],
  ["PacketCaptures_Delete", "DELETE", P],
  ["PacketCaptures_Get", "GET", P],
  ["PacketCaptures_Create", "PUT", P],
  ["PacketCaptures_GetStatus", "POST", `${P}/queryStatus`],
  ["PacketCaptures_Stop", "POST", `${P}/stop`],
  ["NetworkWatchers_GetFlowLogStatus", "POST", `${G}/queryFlowLogStatus`],
  ["NetworkWatchers_GetTroubleshootingResult", "POST", `${G}/queryTroubleshootResult`],
  ["NetworkWatchers_GetVMSecurityRules", "POST", `${G}/securityGroupView`],
  ["NetworkWatchers_GetTopology", "POST", `${G}/topology`],
  ["NetworkWatchers_GetTroubleshooting", "POST", `${G}/troubleshoot`],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

const BEARER = /(Bearer\s+)\S+/gi;
const SECRET = /\b[\w-]{32,}\b/g;
const CRLF = /[\r\n]/;
const POLLUTING = /^(?:__proto__|constructor|prototype)$/;

/** Error thrown for non-2xx responses, malformed payloads or exhausted transport retries. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message.replace(BEARER, "$1[REDACTED]").replace(SECRET, "[REDACTED]"));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-04-01";
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
/** POST routes without a request body (action endpoints). */
const ACTION = /\/(?:query|queryStatus|start|stop)$/;
/** Longest single retry wait, in milliseconds. */
const MAX_RETRY_DELAY_MS = 2_000;

/** `NetworkWatchers_ListAll` -> `networkWatchersListAll`. */
function methodName(operationId: string): string {
  const [resource = "", operation = ""] = operationId.split("_");
  return resource.charAt(0).toLowerCase() + resource.slice(1) + operation;
}

/** True when the operation accepts a JSON request body. */
function withBody(method: string, path: string): boolean {
  return method === "PUT" || method === "PATCH" || (method === "POST" && !ACTION.test(path));
}

/** Reject CR/LF sequences that would split a header into an injected one. */
function headerValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Drop prototype-polluting keys while serializing a request body. */
function bodyJson(body: unknown): string {
  return JSON.stringify(body, (key, value: unknown) => (POLLUTING.test(key) ? undefined : value));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** True for the status codes Azure asks clients to retry. */
function retryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

/** Parse a Retry-After header (delta-seconds or HTTP-date) into milliseconds. */
function retryAfterMs(header: string | null): number | null {
  if (header === null || header.trim().length === 0) {
    return null;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds)) {
    return Math.min(Math.max(seconds, 0) * 1_000, MAX_RETRY_DELAY_MS);
  }
  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_DELAY_MS);
}

function describe(error: unknown): string {
  if (error instanceof Error) {
    return error.message.length > 0 ? error.message : error.name;
  }
  return String(error);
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

/** Typed client for the Azure Network Watcher API. */
export class NetworkWatcherClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refresh: (() => Promise<string>) | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const refreshToken = options.refreshToken;
    if (refreshToken === undefined) {
      this.refresh = null;
    } else {
      const singleFlight = createSingleFlight(refreshToken);
      this.refresh = async (): Promise<string> => {
        const token = await singleFlight();
        this.accessToken = token;
        return token;
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.startsWith("//") || path.includes("\\") || SCHEME.test(path)) {
      throw new Error("Absolute URL not allowed in path (SSRF blocked)");
    }
    if (hasTraversal(path)) {
      throw new Error("Path traversal sequence not allowed in path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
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

  /**
   * Dispatch one operation by route index. `args` holds the path parameters in
   * template order, then the optional request body, then the per-call options.
   */
  async call<T>(index: number, args: readonly unknown[]): Promise<T> {
    const route = ROUTES[index];
    if (route === undefined) {
      throw new Error(`Unknown operation: ${index}`);
    }
    const [operationId, method, template] = route;
    let position = 0;
    const path = template.replace(/\{[^}]+\}/g, () => {
      const value = args[position++];
      if (typeof value !== "string") {
        throw new Error(`Missing path parameter for ${operationId}`);
      }
      return safePathSegment(value);
    });
    const rest = args.slice(position);
    const sendsBody = withBody(method, template);
    const body = sendsBody ? rest[0] : undefined;
    const options = ((sendsBody ? rest[1] : rest[0]) ?? {}) as RequestOptions;
    return this.request<T>(method, path, body, options);
  }

  private async request<T>(method: string, path: string, body: unknown, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : bodyJson(body);
    const init: RequestInit = payload === undefined ? { method } : { method, body: payload };
    const caller = options.signal;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, headerValue(value));
      }
      headers.set("Accept", "application/json");
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const token = this.accessToken;
      if (token !== undefined && token.length > 0) {
        headers.set("Authorization", `Bearer ${headerValue(token)}`);
      }
      init.headers = headers;

      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      init.signal = caller === undefined ? controller.signal : AbortSignal.any([controller.signal, caller]);
      try {
        const response = await this.fetchFn(url, init);
        const status = response.status;
        if (status === 401 && this.refresh !== null && !refreshed) {
          refreshed = true;
          await this.refresh();
          attempt -= 1;
          continue;
        }
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (attempt < this.maxRetries && retryable(status)) {
          const after = retryAfterMs(response.headers.get("Retry-After"));
          await sleep(after ?? this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (caller?.aborted === true) {
          throw error;
        }
        if (timedOut) {
          if (attempt < this.maxRetries) {
            await sleep(this.baseDelayMs * (attempt + 1));
            continue;
          }
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms for ${method} ${path}`, 0, undefined);
        }
        if (attempt >= this.maxRetries) {
          throw new ApiError(`Network request failed: ${describe(error)}`, 0, undefined);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw new ApiError(`Request failed: ${method} ${path}`, 0, undefined);
  }
}

/** Typed method surface, one method per OpenAPI operation (erased at runtime). */
export interface NetworkWatcherClient {
  networkWatchersListAll(subscriptionId: string, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersList(subscriptionId: string, resourceGroupName: string, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersDelete(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options?: RequestOptions): Promise<void>;
  networkWatchersGet(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options?: RequestOptions): Promise<NetworkWatcher>;
  networkWatchersUpdateTags(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: TagsObject, options?: RequestOptions): Promise<NetworkWatcher>;
  networkWatchersCreateOrUpdate(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: NetworkWatcher, options?: RequestOptions): Promise<NetworkWatcher>;
  networkWatchersListAvailableProviders(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: AvailableProvidersListParameters, options?: RequestOptions): Promise<AvailableProvidersList>;
  networkWatchersGetAzureReachabilityReport(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: AzureReachabilityReportParameters, options?: RequestOptions): Promise<AzureReachabilityReport>;
  networkWatchersSetFlowLogConfiguration(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: FlowLogInformation, options?: RequestOptions): Promise<FlowLogInformation>;
  connectionMonitorsList(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options?: RequestOptions): Promise<ConnectionMonitorListResult>;
  connectionMonitorsDelete(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options?: RequestOptions): Promise<void>;
  connectionMonitorsGet(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options?: RequestOptions): Promise<ConnectionMonitorResult>;
  connectionMonitorsCreateOrUpdate(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, body: ConnectionMonitor, options?: RequestOptions): Promise<ConnectionMonitorResult>;
  connectionMonitorsQuery(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options?: RequestOptions): Promise<ConnectionMonitorQueryResult>;
  connectionMonitorsStart(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options?: RequestOptions): Promise<void>;
  connectionMonitorsStop(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, connectionMonitorName: string, options?: RequestOptions): Promise<void>;
  networkWatchersCheckConnectivity(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: ConnectivityParameters, options?: RequestOptions): Promise<ConnectivityInformation>;
  networkWatchersVerifyIPFlow(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: VerificationIPFlowParameters, options?: RequestOptions): Promise<VerificationIPFlowResult>;
  networkWatchersGetNextHop(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: NextHopParameters, options?: RequestOptions): Promise<NextHopResult>;
  packetCapturesList(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, options?: RequestOptions): Promise<PacketCaptureListResult>;
  packetCapturesDelete(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options?: RequestOptions): Promise<void>;
  packetCapturesGet(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options?: RequestOptions): Promise<PacketCaptureResult>;
  packetCapturesCreate(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, body: PacketCapture, options?: RequestOptions): Promise<PacketCaptureResult>;
  packetCapturesGetStatus(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options?: RequestOptions): Promise<PacketCaptureQueryStatusResult>;
  packetCapturesStop(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, packetCaptureName: string, options?: RequestOptions): Promise<void>;
  networkWatchersGetFlowLogStatus(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: FlowLogStatusParameters, options?: RequestOptions): Promise<FlowLogInformation>;
  networkWatchersGetTroubleshootingResult(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: QueryTroubleshootingParameters, options?: RequestOptions): Promise<TroubleshootingResult>;
  networkWatchersGetVMSecurityRules(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: SecurityGroupViewParameters, options?: RequestOptions): Promise<SecurityGroupViewResult>;
  networkWatchersGetTopology(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: TopologyParameters, options?: RequestOptions): Promise<Topology>;
  networkWatchersGetTroubleshooting(subscriptionId: string, resourceGroupName: string, networkWatcherName: string, body: TroubleshootingParameters, options?: RequestOptions): Promise<TroubleshootingResult>;
}

const methods = NetworkWatcherClient.prototype as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
for (const [index, route] of ROUTES.entries()) {
  methods[methodName(route[0])] = function (this: NetworkWatcherClient, ...args: unknown[]): Promise<unknown> {
    return this.call(index, args);
  };
}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
