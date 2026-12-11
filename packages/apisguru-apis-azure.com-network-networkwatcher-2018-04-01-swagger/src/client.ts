/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every operation is declared exactly once in {@link ROUTES}: the manifest
 * (`SDK_ENDPOINTS`), the typed method surface (merged interface) and the
 * runtime dispatch (prototype methods) are all derived from that table, so a
 * route can never drift between the three.
 */

import {
  createSingleFlight,
  redactTokens,
  safePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
} from "./guards";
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

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const WATCHER_ROOT = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`;
const MONITORS = `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}`;
const CAPTURES = `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}`;

/**
 * Single source of truth for the 30 OpenAPI operations:
 * `[operationId, method, path, sdk method name, has body?]`.
 */
const ROUTES = [
  ["NetworkWatchers_ListAll", "GET", `${SUBSCRIPTIONS}/providers/Microsoft.Network/networkWatchers`, "networkWatchersListAll"],
  ["NetworkWatchers_List", "GET", `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`, "networkWatchersList"],
  ["NetworkWatchers_Delete", "DELETE", WATCHER_ROOT, "networkWatchersDelete"],
  ["NetworkWatchers_Get", "GET", WATCHER_ROOT, "networkWatchersGet"],
  ["NetworkWatchers_UpdateTags", "PATCH", WATCHER_ROOT, "networkWatchersUpdateTags", 1],
  ["NetworkWatchers_CreateOrUpdate", "PUT", WATCHER_ROOT, "networkWatchersCreateOrUpdate", 1],
  ["NetworkWatchers_ListAvailableProviders", "POST", `${WATCHER_ROOT}/availableProvidersList`, "networkWatchersListAvailableProviders", 1],
  ["NetworkWatchers_GetAzureReachabilityReport", "POST", `${WATCHER_ROOT}/azureReachabilityReport`, "networkWatchersGetAzureReachabilityReport", 1],
  ["NetworkWatchers_SetFlowLogConfiguration", "POST", `${WATCHER_ROOT}/configureFlowLog`, "networkWatchersSetFlowLogConfiguration", 1],
  ["ConnectionMonitors_List", "GET", `${WATCHER_ROOT}/connectionMonitors`, "connectionMonitorsList"],
  ["ConnectionMonitors_Delete", "DELETE", MONITORS, "connectionMonitorsDelete"],
  ["ConnectionMonitors_Get", "GET", MONITORS, "connectionMonitorsGet"],
  ["ConnectionMonitors_CreateOrUpdate", "PUT", MONITORS, "connectionMonitorsCreateOrUpdate", 1],
  ["ConnectionMonitors_Query", "POST", `${MONITORS}/query`, "connectionMonitorsQuery"],
  ["ConnectionMonitors_Start", "POST", `${MONITORS}/start`, "connectionMonitorsStart"],
  ["ConnectionMonitors_Stop", "POST", `${MONITORS}/stop`, "connectionMonitorsStop"],
  ["NetworkWatchers_CheckConnectivity", "POST", `${WATCHER_ROOT}/connectivityCheck`, "networkWatchersCheckConnectivity", 1],
  ["NetworkWatchers_VerifyIPFlow", "POST", `${WATCHER_ROOT}/ipFlowVerify`, "networkWatchersVerifyIPFlow", 1],
  ["NetworkWatchers_GetNextHop", "POST", `${WATCHER_ROOT}/nextHop`, "networkWatchersGetNextHop", 1],
  ["PacketCaptures_List", "GET", `${WATCHER_ROOT}/packetCaptures`, "packetCapturesList"],
  ["PacketCaptures_Delete", "DELETE", CAPTURES, "packetCapturesDelete"],
  ["PacketCaptures_Get", "GET", CAPTURES, "packetCapturesGet"],
  ["PacketCaptures_Create", "PUT", CAPTURES, "packetCapturesCreate", 1],
  ["PacketCaptures_GetStatus", "POST", `${CAPTURES}/queryStatus`, "packetCapturesGetStatus"],
  ["PacketCaptures_Stop", "POST", `${CAPTURES}/stop`, "packetCapturesStop"],
  ["NetworkWatchers_GetFlowLogStatus", "POST", `${WATCHER_ROOT}/queryFlowLogStatus`, "networkWatchersGetFlowLogStatus", 1],
  ["NetworkWatchers_GetTroubleshootingResult", "POST", `${WATCHER_ROOT}/queryTroubleshootResult`, "networkWatchersGetTroubleshootingResult", 1],
  ["NetworkWatchers_GetVMSecurityRules", "POST", `${WATCHER_ROOT}/securityGroupView`, "networkWatchersGetVMSecurityRules", 1],
  ["NetworkWatchers_GetTopology", "POST", `${WATCHER_ROOT}/topology`, "networkWatchersGetTopology", 1],
  ["NetworkWatchers_GetTroubleshooting", "POST", `${WATCHER_ROOT}/troubleshoot`, "networkWatchersGetTroubleshooting", 1],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactTokens(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-04-01";
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;
const TRAVERSAL = /(?:^|\/)\.{1,2}(?:\/|$)|%2e|%2f|%5c/i;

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
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new NetworkWatcherClient({ accessToken: process.env.AZURE_TOKEN });
 * const watchers = await client.networkWatchersListAll("1e3ff1c0-771a-4119-a03b-be82a51e232d");
 */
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    if (ABSOLUTE_URL.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new Error("Absolute URL not allowed in path (SSRF blocked)");
    }
    if (TRAVERSAL.test(path)) {
      throw new Error("Path traversal sequence not allowed in path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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
    const [operationId, method, template, , hasBody] = route;
    let position = 0;
    const path = template.replace(/\{[^}]+\}/g, () => {
      const value = args[position++];
      if (typeof value !== "string") {
        throw new Error(`Missing path parameter for ${operationId}`);
      }
      return safePathSegment(value);
    });
    const rest = args.slice(position);
    const body = hasBody === 1 ? rest[0] : undefined;
    const options = ((hasBody === 1 ? rest[1] : rest[0]) ?? {}) as RequestOptions;
    return this.request<T>(method, path, body, options);
  }

  private async request<T>(method: string, path: string, body: unknown, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    const init: RequestInit = { method };
    if (payload !== undefined) {
      init.body = payload;
    }
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
      }
      headers.set("Accept", "application/json");
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const token = this.accessToken;
      if (token !== undefined && token.length > 0) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      }
      init.headers = headers;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      init.signal = options.signal === undefined ? controller.signal : AbortSignal.any([controller.signal, options.signal]);
      try {
        const response = await this.fetchFn(url, init);
        if (response.status === 401 && this.refresh !== null && !refreshed) {
          refreshed = true;
          await this.refresh();
          attempt -= 1;
          continue;
        }
        const parsed = parseBody(await response.text(), response.ok);
        const status = response.status;
        if (response.ok) {
          return parsed as T;
        }
        if (attempt < this.maxRetries && (status === 429 || (status > 501 && status < 505))) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${path}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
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
  methods[route[3]] = function (this: NetworkWatcherClient, ...args: unknown[]): Promise<unknown> {
    return this.call(index, args);
  };
}

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
