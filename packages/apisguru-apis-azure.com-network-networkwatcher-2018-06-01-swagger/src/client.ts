/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec { readonly method: string; readonly path: string; readonly operationId: string; }

const S = "/subscriptions/{subscriptionId}";
const G = "/resourceGroups/{resourceGroupName}";
const P = "/providers/Microsoft.Network/networkWatchers";
const WC = `${S}${G}${P}/{networkWatcherName}`;
const CM = `${WC}/connectionMonitors/{connectionMonitorName}`;
const PC = `${WC}/packetCaptures/{packetCaptureName}`;

/** Compact route table: `[method, path, operationId]` per OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${S}${P}`, "NetworkWatchers_ListAll"],
  ["GET", `${S}${G}${P}`, "NetworkWatchers_List"],
  ["DELETE", WC, "NetworkWatchers_Delete"],
  ["GET", WC, "NetworkWatchers_Get"],
  ["PATCH", WC, "NetworkWatchers_UpdateTags"],
  ["PUT", WC, "NetworkWatchers_CreateOrUpdate"],
  ["POST", `${WC}/availableProvidersList`, "NetworkWatchers_ListAvailableProviders"],
  ["POST", `${WC}/azureReachabilityReport`, "NetworkWatchers_GetAzureReachabilityReport"],
  ["POST", `${WC}/configureFlowLog`, "NetworkWatchers_SetFlowLogConfiguration"],
  ["GET", `${WC}/connectionMonitors`, "ConnectionMonitors_List"],
  ["DELETE", CM, "ConnectionMonitors_Delete"],
  ["GET", CM, "ConnectionMonitors_Get"],
  ["PUT", CM, "ConnectionMonitors_CreateOrUpdate"],
  ["POST", `${CM}/query`, "ConnectionMonitors_Query"],
  ["POST", `${CM}/start`, "ConnectionMonitors_Start"],
  ["POST", `${CM}/stop`, "ConnectionMonitors_Stop"],
  ["POST", `${WC}/connectivityCheck`, "NetworkWatchers_CheckConnectivity"],
  ["POST", `${WC}/ipFlowVerify`, "NetworkWatchers_VerifyIPFlow"],
  ["POST", `${WC}/networkConfigurationDiagnostic`, "NetworkWatchers_GetNetworkConfigurationDiagnostic"],
  ["POST", `${WC}/nextHop`, "NetworkWatchers_GetNextHop"],
  ["GET", `${WC}/packetCaptures`, "PacketCaptures_List"],
  ["DELETE", PC, "PacketCaptures_Delete"],
  ["GET", PC, "PacketCaptures_Get"],
  ["PUT", PC, "PacketCaptures_Create"],
  ["POST", `${PC}/queryStatus`, "PacketCaptures_GetStatus"],
  ["POST", `${PC}/stop`, "PacketCaptures_Stop"],
  ["POST", `${WC}/queryFlowLogStatus`, "NetworkWatchers_GetFlowLogStatus"],
  ["POST", `${WC}/queryTroubleshootResult`, "NetworkWatchers_GetTroubleshootingResult"],
  ["POST", `${WC}/securityGroupView`, "NetworkWatchers_GetVMSecurityRules"],
  ["POST", `${WC}/topology`, "NetworkWatchers_GetTopology"],
  ["POST", `${WC}/troubleshoot`, "NetworkWatchers_GetTroubleshooting"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;
/** Free-form JSON object returned by the Network Watcher action endpoints. */
export type JsonObject = Record<string, unknown>;

/** Common ARM resource shape used by Network Watcher resources. */
export interface Resource {
  readonly id?: string; readonly name?: string; readonly type?: string;
  readonly location?: string; readonly etag?: string; readonly tags?: Record<string, string>;
}
/** A Network Watcher resource. */
export interface NetworkWatcher extends Resource {
  readonly properties?: { readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed" };
}
/** List of Network Watcher resources. */
export interface NetworkWatcherListResult { readonly value?: readonly NetworkWatcher[]; }
/** Error payload returned by the ARM `default` response. */
export interface ErrorResponse {
  readonly error?: { readonly code?: string; readonly message?: string; readonly target?: string };
}
/** Tags-only patch body accepted by `PATCH` on a Network Watcher. */
export interface TagsObject { readonly tags?: Record<string, string>; }
/** Body of the available providers list action. */
export interface AvailableProvidersListParameters {
  readonly azureLocations?: readonly string[]; readonly city?: string;
  readonly country?: string; readonly state?: string;
}
/** Geographic location used by the Azure reachability report. */
export interface AzureReachabilityReportLocation {
  readonly country: string; readonly state?: string; readonly city?: string;
}
/** Body of the Azure reachability report action. */
export interface AzureReachabilityReportParameters {
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly startTime: string; readonly endTime: string;
  readonly azureLocations?: readonly string[]; readonly providers?: readonly string[];
}
/** Retention policy of a flow log. */
export interface RetentionPolicyParameters { readonly days?: number; readonly enabled?: boolean; }
/** Traffic analytics configuration of a flow log. */
export interface TrafficAnalyticsProperties {
  readonly networkWatcherFlowAnalyticsConfiguration: {
    readonly enabled: boolean; readonly workspaceId: string;
    readonly workspaceRegion: string; readonly workspaceResourceId: string;
  };
}
/** Flow log configuration body. */
export interface FlowLogInformation {
  readonly targetResourceId: string;
  readonly properties: {
    readonly storageId: string; readonly enabled: boolean;
    readonly retentionPolicy?: RetentionPolicyParameters;
  };
  readonly flowAnalyticsConfiguration?: TrafficAnalyticsProperties;
}
/** Body used to query the flow log status of a resource. */
export interface FlowLogStatusParameters { readonly targetResourceId: string; }
/** Body of the troubleshooting action. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: { readonly storageId: string; readonly storagePath: string };
}
/** Body used to query a troubleshooting result. */
export interface QueryTroubleshootingParameters { readonly targetResourceId: string; }
/** Body of the security group view action. */
export interface SecurityGroupViewParameters { readonly targetResourceId: string; }
/** Sub-resource reference used by the topology action. */
export interface SubResource { readonly id?: string; }
/** Body of the topology action. */
export interface TopologyParameters {
  readonly targetResourceGroupName?: string; readonly targetVirtualNetwork?: SubResource;
  readonly targetSubnet?: SubResource;
}
/** Body of the IP flow verify action. */
export interface VerificationIPFlowParameters {
  readonly targetResourceId: string; readonly direction: "Inbound" | "Outbound";
  readonly protocol: "TCP" | "UDP"; readonly localPort: string; readonly remotePort: string;
  readonly localIPAddress: string; readonly remoteIPAddress: string; readonly targetNicResourceId?: string;
}
/** Body of the next hop action. */
export interface NextHopParameters {
  readonly targetResourceId: string; readonly sourceIPAddress: string;
  readonly destinationIPAddress: string; readonly targetNicResourceId?: string;
}
/** Source of a connectivity check. */
export interface ConnectivitySource { readonly resourceId: string; readonly port?: number; }
/** Destination of a connectivity check. */
export interface ConnectivityDestination {
  readonly address?: string; readonly port?: number; readonly resourceId?: string;
}
/** Body of the connectivity check action. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource; readonly destination: ConnectivityDestination;
  readonly protocol?: "Tcp" | "Http" | "Https" | "Icmp"; readonly protocolConfiguration?: JsonObject;
}
/** One traffic query of the network configuration diagnostic action. */
export interface TrafficQuery {
  readonly direction: "Inbound" | "Outbound"; readonly protocol: string;
  readonly source: string; readonly destination: string; readonly destinationPort: string;
}
/** Body of the network configuration diagnostic action. */
export interface NetworkConfigurationDiagnosticParameters {
  readonly targetResourceId: string; readonly queries: readonly TrafficQuery[];
}
/** Source of a connection monitor. */
export interface ConnectionMonitorSource { readonly resourceId: string; readonly port?: number; }
/** Destination of a connection monitor. */
export interface ConnectionMonitorDestination {
  readonly address?: string; readonly port?: number; readonly resourceId?: string;
}
/** Parameters used to create a connection monitor. */
export interface ConnectionMonitorParameters {
  readonly source: ConnectionMonitorSource; readonly destination: ConnectionMonitorDestination;
  readonly autoStart?: boolean; readonly monitoringIntervalInSeconds?: number;
}
/** Connection monitor resource body. */
export interface ConnectionMonitor {
  readonly location?: string; readonly tags?: Record<string, string>;
  readonly properties: ConnectionMonitorParameters;
}
/** Filter applied to a packet capture session. */
export interface PacketCaptureFilter {
  readonly protocol?: "TCP" | "UDP" | "Any"; readonly localIPAddress?: string;
  readonly localPort?: string; readonly remoteIPAddress?: string; readonly remotePort?: string;
}
/** Storage location of a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly storageId?: string; readonly storagePath?: string; readonly filePath?: string;
}
/** Parameters used to create a packet capture session. */
export interface PacketCaptureParameters {
  readonly target: string; readonly storageLocation: PacketCaptureStorageLocation;
  readonly bytesToCapturePerPacket?: number; readonly totalBytesPerSession?: number;
  readonly timeLimitInSeconds?: number; readonly filters?: readonly PacketCaptureFilter[];
}
/** Packet capture resource body. */
export interface PacketCapture { readonly properties: PacketCaptureParameters; }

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
export interface RequestOptions { signal?: AbortSignal; }
/** Path parameters shared by every operation of the service. */
export interface SubscriptionParams { subscriptionId: string; apiVersion?: string; }
/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams { resourceGroupName: string; }
/** Path parameters for Network Watcher scoped operations. */
export interface WatcherParams extends ResourceGroupParams { networkWatcherName: string; }
/** Path parameters for connection monitor operations. */
export interface ConnectionMonitorParams extends WatcherParams { connectionMonitorName: string; }
/** Path parameters for packet capture operations. */
export interface PacketCaptureParams extends WatcherParams { packetCaptureName: string; }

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

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2018-06-01";
const SLASH = "/subscriptions/";
const RG = "/resourceGroups/";
const NW = "/providers/Microsoft.Network/networkWatchers";

function header(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  return value;
}

function seg(value: string): string {
  if (value.length === 0) throw new Error("Missing required path parameter");
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly v: string;
  private readonly t: string | undefined;
  private readonly h: Record<string, string>;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.v = options.apiVersion ?? API_VERSION;
    this.t = options.accessToken;
    this.h = options.headers ?? {};
    this.to = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`. */
  networkWatchersListAll(p: SubscriptionParams, o: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.req("GET", `${SLASH}${seg(p.subscriptionId)}${NW}`, p, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  networkWatchersList(p: ResourceGroupParams, o: RequestOptions = {}): Promise<NetworkWatcherListResult> {
    return this.req("GET", `${SLASH}${seg(p.subscriptionId)}${RG}${seg(p.resourceGroupName)}${NW}`, p, o);
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  networkWatchersGet(p: WatcherParams, o: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.w("GET", "", p, o);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  networkWatchersCreateOrUpdate(
    p: WatcherParams,
    b: NetworkWatcher,
    o: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.w("PUT", "", p, o, b);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}`. */
  networkWatchersUpdateTags(p: WatcherParams, b: TagsObject, o: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.w("PATCH", "", p, o, b);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}`. */
  networkWatchersDelete(p: WatcherParams, o: RequestOptions = {}): Promise<void> {
    return this.w("DELETE", "", p, o);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList`. */
  networkWatchersListAvailableProviders(
    p: WatcherParams,
    b: AvailableProvidersListParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/availableProvidersList", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport`. */
  networkWatchersGetAzureReachabilityReport(
    p: WatcherParams,
    b: AzureReachabilityReportParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/azureReachabilityReport", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog`. */
  networkWatchersSetFlowLogConfiguration(
    p: WatcherParams,
    b: FlowLogInformation,
    o: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.w("POST", "/configureFlowLog", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus`. */
  networkWatchersGetFlowLogStatus(
    p: WatcherParams,
    b: FlowLogStatusParameters,
    o: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.w("POST", "/queryFlowLogStatus", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck`. */
  networkWatchersCheckConnectivity(
    p: WatcherParams,
    b: ConnectivityParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/connectivityCheck", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify`. */
  networkWatchersVerifyIpFlow(
    p: WatcherParams,
    b: VerificationIPFlowParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/ipFlowVerify", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`. */
  networkWatchersGetNetworkConfigurationDiagnostic(
    p: WatcherParams,
    b: NetworkConfigurationDiagnosticParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/networkConfigurationDiagnostic", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop`. */
  networkWatchersGetNextHop(p: WatcherParams, b: NextHopParameters, o: RequestOptions = {}): Promise<JsonObject> {
    return this.w("POST", "/nextHop", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult`. */
  networkWatchersGetTroubleshootingResult(
    p: WatcherParams,
    b: QueryTroubleshootingParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/queryTroubleshootResult", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView`. */
  networkWatchersGetVmSecurityRules(
    p: WatcherParams,
    b: SecurityGroupViewParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/securityGroupView", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology`. */
  networkWatchersGetTopology(p: WatcherParams, b: TopologyParameters, o: RequestOptions = {}): Promise<JsonObject> {
    return this.w("POST", "/topology", p, o, b);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot`. */
  networkWatchersGetTroubleshooting(
    p: WatcherParams,
    b: TroubleshootingParameters,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.w("POST", "/troubleshoot", p, o, b);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/connectionMonitors`. */
  connectionMonitorsList(p: WatcherParams, o: RequestOptions = {}): Promise<JsonObject> {
    return this.w("GET", "/connectionMonitors", p, o);
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}`. */
  connectionMonitorsGet(p: ConnectionMonitorParams, o: RequestOptions = {}): Promise<JsonObject> {
    return this.cm("GET", "", p, o);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}`. */
  connectionMonitorsCreateOrUpdate(
    p: ConnectionMonitorParams,
    b: ConnectionMonitor,
    o: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.cm("PUT", "", p, o, b);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}`. */
  connectionMonitorsDelete(p: ConnectionMonitorParams, o: RequestOptions = {}): Promise<void> {
    return this.cm("DELETE", "", p, o);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query`. */
  connectionMonitorsQuery(p: ConnectionMonitorParams, o: RequestOptions = {}): Promise<JsonObject> {
    return this.cm("POST", "/query", p, o);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start`. */
  connectionMonitorsStart(p: ConnectionMonitorParams, o: RequestOptions = {}): Promise<void> {
    return this.cm("POST", "/start", p, o);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop`. */
  connectionMonitorsStop(p: ConnectionMonitorParams, o: RequestOptions = {}): Promise<void> {
    return this.cm("POST", "/stop", p, o);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures`. */
  packetCapturesList(p: WatcherParams, o: RequestOptions = {}): Promise<JsonObject> {
    return this.w("GET", "/packetCaptures", p, o);
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  packetCapturesGet(p: PacketCaptureParams, o: RequestOptions = {}): Promise<JsonObject> {
    return this.pc("GET", "", p, o);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  packetCapturesCreate(p: PacketCaptureParams, b: PacketCapture, o: RequestOptions = {}): Promise<JsonObject> {
    return this.pc("PUT", "", p, o, b);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}`. */
  packetCapturesDelete(p: PacketCaptureParams, o: RequestOptions = {}): Promise<void> {
    return this.pc("DELETE", "", p, o);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  packetCapturesGetStatus(p: PacketCaptureParams, o: RequestOptions = {}): Promise<JsonObject> {
    return this.pc("POST", "/queryStatus", p, o);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop`. */
  packetCapturesStop(p: PacketCaptureParams, o: RequestOptions = {}): Promise<void> {
    return this.pc("POST", "/stop", p, o);
  }

  private watcher(p: WatcherParams): string {
    return `${SLASH}${seg(p.subscriptionId)}${RG}${seg(p.resourceGroupName)}${NW}/${seg(p.networkWatcherName)}`;
  }

  private w<T>(m: string, suffix: string, p: WatcherParams, o: RequestOptions, b?: unknown): Promise<T> {
    return this.req<T>(m, this.watcher(p) + suffix, p, o, b);
  }

  private cm<T>(m: string, suffix: string, p: ConnectionMonitorParams, o: RequestOptions, b?: unknown): Promise<T> {
    return this.req<T>(m, `${this.watcher(p)}/connectionMonitors/${seg(p.connectionMonitorName)}${suffix}`, p, o, b);
  }

  private pc<T>(m: string, suffix: string, p: PacketCaptureParams, o: RequestOptions, b?: unknown): Promise<T> {
    return this.req<T>(m, `${this.watcher(p)}/packetCaptures/${seg(p.packetCaptureName)}${suffix}`, p, o, b);
  }

  private req<T>(m: string, path: string, p: SubscriptionParams, o: RequestOptions, b?: unknown): Promise<T> {
    return this.q<T>(m, path, { "api-version": p.apiVersion ?? this.v }, b, o);
  }

  private async q<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let n = 0; n <= this.mr; n += 1) {
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), this.to);
      const onAbort = (): void => c.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) headers.set(key, header(value));
        headers.set("Accept", "application/json");
        if (this.t !== undefined) headers.set("Authorization", `Bearer ${header(this.t)}`);
        const init: RequestInit = { method, headers, signal: c.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const res = await this.f(url, init);
        const text = await res.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (res.ok) throw new ApiError("Malformed JSON response", 200, text);
            parsed = text;
          }
        }

        if (res.ok) return parsed as T;
        if ((res.status === 429 || (res.status >= 502 && res.status <= 504)) && n < this.mr) {
          const after = Number(res.headers.get("Retry-After") ?? "0");
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.bd * (n + 1));
          continue;
        }
        throw new ApiError(`HTTP ${res.status} for ${method} ${path}`, res.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (n < this.mr) {
          await sleep(this.bd * (n + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
