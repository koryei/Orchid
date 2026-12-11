/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one compact route row, so the endpoint manifest, the
 * client methods and the MCP tool catalogue share a single source of truth.
 */

import { callWithPathParams, type RequestFn } from "./request";
import { safeBaseUrl, safeHeaderValue, safeJsonBody, safeQueryValue } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const MONITOR = `${WATCHER}/connectionMonitors/{connectionMonitorName}`;
const CAPTURE = `${WATCHER}/packetCaptures/{packetCaptureName}`;

/** One row per OpenAPI operation, shaped as `METHOD path operationId`. */
const ROUTES = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers NetworkWatchers_ListAll",
  `GET ${WATCHERS} NetworkWatchers_List`,
  `DELETE ${WATCHER} NetworkWatchers_Delete`,
  `GET ${WATCHER} NetworkWatchers_Get`,
  `PATCH ${WATCHER} NetworkWatchers_UpdateTags`,
  `PUT ${WATCHER} NetworkWatchers_CreateOrUpdate`,
  `POST ${WATCHER}/availableProvidersList NetworkWatchers_ListAvailableProviders`,
  `POST ${WATCHER}/azureReachabilityReport NetworkWatchers_GetAzureReachabilityReport`,
  `POST ${WATCHER}/configureFlowLog NetworkWatchers_SetFlowLogConfiguration`,
  `GET ${WATCHER}/connectionMonitors ConnectionMonitors_List`,
  `DELETE ${MONITOR} ConnectionMonitors_Delete`,
  `GET ${MONITOR} ConnectionMonitors_Get`,
  `PUT ${MONITOR} ConnectionMonitors_CreateOrUpdate`,
  `POST ${MONITOR}/query ConnectionMonitors_Query`,
  `POST ${MONITOR}/start ConnectionMonitors_Start`,
  `POST ${MONITOR}/stop ConnectionMonitors_Stop`,
  `POST ${WATCHER}/connectivityCheck NetworkWatchers_CheckConnectivity`,
  `POST ${WATCHER}/ipFlowVerify NetworkWatchers_VerifyIPFlow`,
  `POST ${WATCHER}/networkConfigurationDiagnostic NetworkWatchers_GetNetworkConfigurationDiagnostic`,
  `POST ${WATCHER}/nextHop NetworkWatchers_GetNextHop`,
  `GET ${WATCHER}/packetCaptures PacketCaptures_List`,
  `DELETE ${CAPTURE} PacketCaptures_Delete`,
  `GET ${CAPTURE} PacketCaptures_Get`,
  `PUT ${CAPTURE} PacketCaptures_Create`,
  `POST ${CAPTURE}/queryStatus PacketCaptures_GetStatus`,
  `POST ${CAPTURE}/stop PacketCaptures_Stop`,
  `POST ${WATCHER}/queryFlowLogStatus NetworkWatchers_GetFlowLogStatus`,
  `POST ${WATCHER}/queryTroubleshootResult NetworkWatchers_GetTroubleshootingResult`,
  `POST ${WATCHER}/securityGroupView NetworkWatchers_GetVMSecurityRules`,
  `POST ${WATCHER}/topology NetworkWatchers_GetTopology`,
  `POST ${WATCHER}/troubleshoot NetworkWatchers_GetTroubleshooting`,
] as const;

/** One literal route row. */
type Route = (typeof ROUTES)[number];

function parseRow(row: string): EndpointSpec {
  const [method, path, operationId] = row.split(" ") as [string, string, string];
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(parseRow);

/** `NetworkWatchers_GetNextHop` becomes `networkWatchersGetNextHop`. */
export function methodName(operationId: string): string {
  return operationId
    .split("_")
    .map((part, index) =>
      index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part.charAt(0).toUpperCase() + part.slice(1)
    )
    .join("");
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON payload returned by the Azure resource manager. */
export type JsonObject = Record<string, unknown>;

/** Tags applied to a network watcher resource. */
export type ResourceTags = Record<string, string>;

/** Common Azure resource envelope fields. */
export interface AzureResource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Properties reported for a network watcher. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** A network watcher in a resource group. */
export interface NetworkWatcher extends AzureResource {
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Parameters supplied to update network watcher tags. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Information about the connection monitor. */
export interface ConnectionMonitorResult extends AzureResource {
  readonly properties?: JsonObject;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitor {
  readonly location?: string;
  readonly properties: JsonObject;
  readonly tags?: ResourceTags;
}

/** List of connection states snapshots. */
export interface ConnectionMonitorQueryResult {
  readonly sourceStatus?: "Unknown" | "Active" | "Inactive";
  readonly states?: readonly JsonObject[];
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JsonObject;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Parameters that define the create packet capture operation. */
export interface PacketCapture {
  readonly properties: JsonObject;
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly string[];
  readonly packetCaptureStatus?: "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";
  readonly stopReason?: string;
}

/** Information on the configuration of flow log and traffic analytics. */
export interface FlowLogInformation {
  readonly flowAnalyticsConfiguration?: JsonObject;
  readonly properties: JsonObject;
  readonly targetResourceId: string;
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly results?: readonly JsonObject[];
  readonly startTime?: string;
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly JsonObject[];
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly createdDateTime?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly resources?: readonly JsonObject[];
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** The information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: string;
  readonly routeTableId?: string;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded";
  readonly hops?: readonly JsonObject[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Results of network configuration diagnostic on the target resource. */
export interface NetworkConfigurationDiagnosticResponse {
  readonly results?: readonly JsonObject[];
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries: readonly JsonObject[];
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel: string;
  readonly providerLocation: JsonObject;
  readonly reachabilityReport: readonly JsonObject[];
}

/** The error object. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

/** Constructor options for {@link NetworkWatcherClient}. */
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

/** Options accepted by subscription-wide operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-wide watcher listing. */
export interface WatcherGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by network-watcher scoped operations. */
export interface WatcherParams extends WatcherGroupParams {
  networkWatcherName: string;
}

/** Options accepted by connection monitor scoped operations. */
export interface ConnectionMonitorParams extends WatcherParams {
  connectionMonitorName: string;
}

/** Options accepted by packet capture scoped operations. */
export interface PacketCaptureParams extends WatcherParams {
  packetCaptureName: string;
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

/** Result type of every operation, keyed by generated method name. */
interface OperationResults {
  networkWatchersListAll: NetworkWatcherListResult;
  networkWatchersList: NetworkWatcherListResult;
  networkWatchersGet: NetworkWatcher;
  networkWatchersCreateOrUpdate: NetworkWatcher;
  networkWatchersUpdateTags: NetworkWatcher;
  networkWatchersDelete: void;
  networkWatchersListAvailableProviders: AvailableProvidersList;
  networkWatchersGetAzureReachabilityReport: AzureReachabilityReport;
  networkWatchersSetFlowLogConfiguration: FlowLogInformation;
  connectionMonitorsList: ConnectionMonitorListResult;
  connectionMonitorsGet: ConnectionMonitorResult;
  connectionMonitorsCreateOrUpdate: ConnectionMonitorResult;
  connectionMonitorsDelete: void;
  connectionMonitorsQuery: ConnectionMonitorQueryResult;
  connectionMonitorsStart: void;
  connectionMonitorsStop: void;
  networkWatchersCheckConnectivity: ConnectivityInformation;
  networkWatchersVerifyIPFlow: VerificationIPFlowResult;
  networkWatchersGetNetworkConfigurationDiagnostic: NetworkConfigurationDiagnosticResponse;
  networkWatchersGetNextHop: NextHopResult;
  packetCapturesList: PacketCaptureListResult;
  packetCapturesGet: PacketCaptureResult;
  packetCapturesCreate: PacketCaptureResult;
  packetCapturesDelete: void;
  packetCapturesGetStatus: PacketCaptureQueryStatusResult;
  packetCapturesStop: void;
  networkWatchersGetFlowLogStatus: FlowLogInformation;
  networkWatchersGetTroubleshootingResult: TroubleshootingResult;
  networkWatchersGetVMSecurityRules: SecurityGroupViewResult;
  networkWatchersGetTopology: Topology;
  networkWatchersGetTroubleshooting: TroubleshootingResult;
}

/** Result of one generated method, falling back to `unknown` for new routes. */
export type ResultOf<K extends string> = K extends keyof OperationResults ? OperationResults[K] : unknown;

/** The parameter object required by one route, derived from its path template. */
type ParamsFor<P extends string> = P extends `${string}{packetCaptureName}${string}`
  ? PacketCaptureParams
  : P extends `${string}{connectionMonitorName}${string}`
    ? ConnectionMonitorParams
    : P extends `${string}{networkWatcherName}${string}`
      ? WatcherParams
      : P extends `${string}{resourceGroupName}${string}`
        ? WatcherGroupParams
        : SubscriptionParams;

/** Lower-case only the first character of a type-level string. */
type LowerFirst<S extends string> = S extends `${infer Head}${infer Tail}` ? `${Lowercase<Head>}${Tail}` : S;

/** `NetworkWatchers_GetNextHop` becomes `networkWatchersGetNextHop` at the type level. */
type OperationName<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${LowerFirst<Head>}${Capitalize<OperationName<Tail>>}`
  : S;

/** One route row as a single-key record of method name to parameter type. */
type RowMethods<R extends string> =
  R extends `${string} ${infer P} ${infer O}` ? { [K in OperationName<O>]: ParamsFor<P> } : never;

type UnionToIntersection<U> = (U extends unknown ? (key: U) => void : never) extends (key: infer I) => void ? I : never;

/** Every generated method of the client, keyed by method name. */
type RouteMethods = UnionToIntersection<RowMethods<Route>>;

/** Generated operation methods mixed into {@link NetworkWatcherClient}. */
export type GeneratedMethods = {
  [K in keyof RouteMethods]: (
    params: RouteMethods[K] & { body?: unknown },
    options?: RequestOptions
  ) => Promise<ResultOf<K & string>>;
};

/** Typed client for the Azure Network Watcher API: routes plus URL construction. */
export interface NetworkWatcherClient extends GeneratedMethods {
  readonly baseUrl: string;
  readonly apiVersion: string;
  buildUrl(path: string, query?: Record<string, QueryValue>): URL;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

class NetworkWatcherClientImpl {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly origin: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = safeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.origin + base.pathname.replace(/\/$/, "");
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const request = this.request.bind(this) as RequestFn;
    const table = this as unknown as Record<string, unknown>;
    for (const row of ROUTES) {
      const [method, path, operationId] = row.split(" ") as [string, string, string];
      table[methodName(operationId)] = (params: Record<string, string>, call: RequestOptions = {}) =>
        callWithPathParams(request, method, path, params, call);
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Refuses any resolved URL whose origin differs from the configured base
   * (origin override / SSRF), and any non-http(s) protocol.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    if (/[\r\n\u0000-\u001f]/.test(path)) {
      throw new Error("Illegal character in endpoint path");
    }
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not embed credentials");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeQueryValue(String(value), key));
      }
    }
    return url;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, { "api-version": query["api-version"] ?? this.apiVersion });
    const payload = body === undefined ? undefined : safeJsonBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeHeaderValue(key, "header name"), safeHeaderValue(value, key));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeaderValue(this.accessToken, "accessToken")}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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

/** Typed client for the Azure Network Watcher API. */
export const NetworkWatcherClient = NetworkWatcherClientImpl as unknown as {
  new (options?: ClientOptions): NetworkWatcherClient;
};

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
