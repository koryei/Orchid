/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher REST API
 * (`apisguru-apis-azure.com-network-networkwatcher-2017-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { API_PATHS, fillPath, type PathParams } from "./paths";

export { API_PATHS, fillPath, type PathParams } from "./paths";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: API_PATHS.watchersBySubscription, operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: API_PATHS.watchersByResourceGroup, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: API_PATHS.watcher, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: API_PATHS.watcher, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: API_PATHS.watcher, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: API_PATHS.watcher, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: API_PATHS.availableProvidersList, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: API_PATHS.azureReachabilityReport, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: API_PATHS.configureFlowLog, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: API_PATHS.connectionMonitors, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: API_PATHS.connectionMonitor, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: API_PATHS.connectionMonitor, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: API_PATHS.connectionMonitor, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: API_PATHS.connectionMonitorQuery, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: API_PATHS.connectionMonitorStart, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: API_PATHS.connectionMonitorStop, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: API_PATHS.connectivityCheck, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: API_PATHS.ipFlowVerify, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: API_PATHS.nextHop, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: API_PATHS.packetCaptures, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: API_PATHS.packetCapture, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: API_PATHS.packetCapture, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: API_PATHS.packetCapture, operationId: "PacketCaptures_Create" },
  { method: "POST", path: API_PATHS.packetCaptureQueryStatus, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: API_PATHS.packetCaptureStop, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: API_PATHS.queryFlowLogStatus, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: API_PATHS.queryTroubleshootResult, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: API_PATHS.securityGroupView, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: API_PATHS.topology, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: API_PATHS.troubleshoot, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single `key: value` tag on an Azure resource. */
export type ResourceTags = Record<string, string>;

/** Common Azure resource envelope. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Provisioning states reported by Network Watcher resources. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher extends Resource {
  readonly location: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** City or town details. */
export interface AvailableProvidersListCity {
  readonly cityName?: string;
  readonly providers?: readonly string[];
}

/** State details. */
export interface AvailableProvidersListState {
  readonly stateName?: string;
  readonly providers?: readonly string[];
  readonly cities?: readonly AvailableProvidersListCity[];
}

/** Country details. */
export interface AvailableProvidersListCountry {
  readonly countryName?: string;
  readonly providers?: readonly string[];
  readonly states?: readonly AvailableProvidersListState[];
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries: readonly AvailableProvidersListCountry[];
}

/** Constraints that determine the list of available Internet service providers. */
export interface AvailableProvidersListParameters {
  readonly azureLocations?: readonly string[];
  readonly country?: string;
  readonly state?: string;
  readonly city?: string;
}

/** Parameters that define a geographic location. */
export interface AzureReachabilityReportLocation {
  readonly country: string;
  readonly state?: string;
  readonly city?: string;
}

/** Details on latency for a time series. */
export interface AzureReachabilityReportLatencyInfo {
  readonly score?: number;
  readonly timeStamp?: string;
}

/** Azure reachability report details for a given provider location. */
export interface AzureReachabilityReportItem {
  readonly provider?: string;
  readonly azureLocation?: string;
  readonly latencies?: readonly AzureReachabilityReportLatencyInfo[];
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel: string;
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly reachabilityReport: readonly AzureReachabilityReportItem[];
}

/** Geographic and time constraints for Azure reachability report. */
export interface AzureReachabilityReportParameters {
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly startTime: string;
  readonly endTime: string;
  readonly azureLocations?: readonly string[];
  readonly providers?: readonly string[];
}

/** Parameters that define the retention policy for flow log. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Parameters that define the configuration of flow log. */
export interface FlowLogProperties {
  readonly storageId: string;
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
}

/** Information on the configuration of flow log. */
export interface FlowLogInformation {
  readonly targetResourceId: string;
  readonly properties: FlowLogProperties;
}

/** Parameters that define a resource to query flow log status. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Describes the source of connection monitor. */
export interface ConnectionMonitorSource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Describes the destination of connection monitor. */
export interface ConnectionMonitorDestination {
  readonly resourceId?: string;
  readonly address?: string;
  readonly port?: number;
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitorParameters {
  readonly source: ConnectionMonitorSource;
  readonly destination: ConnectionMonitorDestination;
  readonly autoStart?: boolean;
  readonly monitoringIntervalInSeconds?: number;
}

/** Parameters that define the operation to create a connection monitor resource. */
export interface ConnectionMonitor {
  readonly location?: string;
  readonly tags?: ResourceTags;
  readonly properties: ConnectionMonitorParameters;
}

/** Describes the properties of a connection monitor. */
export interface ConnectionMonitorResultProperties extends ConnectionMonitorParameters {
  readonly provisioningState?: ProvisioningState;
  readonly startTime?: string;
  readonly monitoringStatus?: string;
}

/** Information about the connection monitor. */
export interface ConnectionMonitorResult extends Resource {
  readonly properties?: ConnectionMonitorResultProperties;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** Information about an issue encountered in the process of checking for connectivity. */
export interface ConnectivityIssue {
  readonly origin?: string;
  readonly severity?: string;
  readonly type?: string;
  readonly context?: readonly Record<string, string>[];
}

/** Information about a hop between the source and the destination. */
export interface ConnectivityHop {
  readonly type?: string;
  readonly id?: string;
  readonly address?: string;
  readonly resourceId?: string;
  readonly nextHopIds?: readonly string[];
  readonly issues?: readonly ConnectivityIssue[];
}

/** Connection state snapshot. */
export interface ConnectionStateSnapshot {
  readonly connectionState?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly evaluationState?: string;
  readonly hops?: readonly ConnectivityHop[];
}

/** List of connection states snapshots. */
export interface ConnectionMonitorQueryResult {
  readonly states?: readonly ConnectionStateSnapshot[];
}

/** Parameters that define the source of the connection. */
export interface ConnectivitySource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Parameters that define destination of connection. */
export interface ConnectivityDestination {
  readonly resourceId?: string;
  readonly address?: string;
  readonly port?: number;
}

/** Parameters that determine how the connectivity check will be performed. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource;
  readonly destination: ConnectivityDestination;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly hops?: readonly ConnectivityHop[];
  readonly connectionStatus?: string;
  readonly avgLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly maxLatencyInMs?: number;
  readonly probesSent?: number;
  readonly probesFailed?: number;
}

/** Parameters that define the IP flow to be verified. */
export interface VerificationIPFlowParameters {
  readonly targetResourceId: string;
  readonly direction: "Inbound" | "Outbound";
  readonly protocol: "TCP" | "UDP";
  readonly localPort: string;
  readonly remotePort: string;
  readonly localIPAddress: string;
  readonly remoteIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** Parameters that define the source and destination endpoint. */
export interface NextHopParameters {
  readonly targetResourceId: string;
  readonly sourceIPAddress: string;
  readonly destinationIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** The information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopType?: string;
  readonly nextHopIpAddress?: string;
  readonly routeTableId?: string;
}

/** Filter that is applied to packet capture request. */
export interface PacketCaptureFilter {
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly localIPAddress?: string;
  readonly remoteIPAddress?: string;
  readonly localPort?: string;
  readonly remotePort?: string;
}

/** Describes the storage location for a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly storageId?: string;
  readonly storagePath?: string;
  readonly filePath?: string;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCaptureParameters {
  readonly target: string;
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly bytesToCapturePerPacket?: number;
  readonly totalBytesPerSession?: number;
  readonly timeLimitInSeconds?: number;
  readonly filters?: readonly PacketCaptureFilter[];
}

/** Request body of the create packet capture operation. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Describes the properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: ProvisioningState;
}

/** Information about packet capture session. */
export interface PacketCaptureResult extends Resource {
  readonly properties?: PacketCaptureResultProperties;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly name?: string;
  readonly id?: string;
  readonly captureStartTime?: string;
  readonly packetCaptureStatus?: string;
  readonly stopReason?: string;
  readonly packetCaptureError?: readonly string[];
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Network interface and its custom security rules. */
export interface NetworkInterfaceAssociation {
  readonly id?: string;
  readonly securityRules?: readonly Record<string, unknown>[];
}

/** Network interface and its custom security rules. */
export interface SubnetAssociation {
  readonly id?: string;
  readonly securityRules?: readonly Record<string, unknown>[];
}

/** All security rules associated with the network interface. */
export interface SecurityRuleAssociations {
  readonly networkInterfaceAssociation?: NetworkInterfaceAssociation;
  readonly subnetAssociation?: SubnetAssociation;
  readonly defaultSecurityRules?: readonly Record<string, unknown>[];
  readonly effectiveSecurityRules?: readonly Record<string, unknown>[];
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: SecurityRuleAssociations;
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Resources that have an association with the parent resource. */
export interface TopologyAssociation {
  readonly name?: string;
  readonly resourceId?: string;
  readonly associationType?: "Associated" | "Contains";
}

/** The network resource topology information for the given resource group. */
export interface TopologyResource {
  readonly name?: string;
  readonly id?: string;
  readonly location?: string;
  readonly associations?: readonly TopologyAssociation[];
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly id?: string;
  readonly createdDateTime?: string;
  readonly lastModified?: string;
  readonly resources?: readonly TopologyResource[];
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName?: string;
  readonly targetVirtualNetwork?: SubResource;
  readonly targetSubnet?: SubResource;
}

/** Storage location provided for troubleshoot. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: TroubleshootingProperties;
}

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionText?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
}

/** Information gained from troubleshooting of specified resource. */
export interface TroubleshootingDetails {
  readonly id?: string;
  readonly reasonType?: string;
  readonly summary?: string;
  readonly detail?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
}

/** Troubleshooting information gained from specified resource. */
export interface TroubleshootingResult {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly code?: string;
  readonly results?: readonly TroubleshootingDetails[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Microsoft Azure subscription identifier. */
export type SubscriptionId = string;

/** Resource group name. */
export type ResourceGroupName = string;

/** Network watcher name. */
export type NetworkWatcherName = string;

/** Connection monitor name. */
export type ConnectionMonitorName = string;

/** Packet capture session name. */
export type PacketCaptureName = string;

/** Path parameters addressing a subscription. */
export interface SubscriptionParams extends PathParams {
  subscriptionId: SubscriptionId;
}

/** Path parameters addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: ResourceGroupName;
}

/** Path parameters addressing one network watcher. */
export interface WatcherParams extends ResourceGroupParams {
  networkWatcherName: NetworkWatcherName;
}

/** Path parameters addressing one connection monitor. */
export interface ConnectionMonitorParams extends WatcherParams {
  connectionMonitorName: ConnectionMonitorName;
}

/** Path parameters addressing one packet capture session. */
export interface PacketCaptureParams extends WatcherParams {
  packetCaptureName: PacketCaptureName;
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
const DEFAULT_API_VERSION = "2017-11-01";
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

/**
 * Typed client for the Azure Network Watcher REST API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (relative.startsWith("//") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.call<NetworkWatcherListResult>("GET", API_PATHS.watchersBySubscription, params, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.call<NetworkWatcherListResult>("GET", API_PATHS.watchersByResourceGroup, params, undefined, options);
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  async networkWatchersDelete(params: WatcherParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", API_PATHS.watcher, params, undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  async networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    return this.call<NetworkWatcher>("GET", API_PATHS.watcher, params, undefined, options);
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` */
  async networkWatchersUpdateTags(
    params: WatcherParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call<NetworkWatcher>("PATCH", API_PATHS.watcher, params, body, options);
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  async networkWatchersCreateOrUpdate(
    params: WatcherParams,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.call<NetworkWatcher>("PUT", API_PATHS.watcher, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList` */
  async networkWatchersListAvailableProviders(
    params: WatcherParams,
    body: AvailableProvidersListParameters,
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    return this.call<AvailableProvidersList>("POST", API_PATHS.availableProvidersList, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport` */
  async networkWatchersGetAzureReachabilityReport(
    params: WatcherParams,
    body: AzureReachabilityReportParameters,
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    return this.call<AzureReachabilityReport>("POST", API_PATHS.azureReachabilityReport, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog` */
  async networkWatchersSetFlowLogConfiguration(
    params: WatcherParams,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.call<FlowLogInformation>("POST", API_PATHS.configureFlowLog, params, body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/connectionMonitors` */
  async connectionMonitorsList(
    params: WatcherParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorListResult> {
    return this.call<ConnectionMonitorListResult>("GET", API_PATHS.connectionMonitors, params, undefined, options);
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsDelete(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", API_PATHS.connectionMonitor, params, undefined, options);
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsGet(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.call<ConnectionMonitorResult>("GET", API_PATHS.connectionMonitor, params, undefined, options);
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorParams,
    body: ConnectionMonitor,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.call<ConnectionMonitorResult>("PUT", API_PATHS.connectionMonitor, params, body, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` */
  async connectionMonitorsQuery(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorQueryResult> {
    return this.call<ConnectionMonitorQueryResult>("POST", API_PATHS.connectionMonitorQuery, params, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` */
  async connectionMonitorsStart(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", API_PATHS.connectionMonitorStart, params, undefined, options);
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` */
  async connectionMonitorsStop(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", API_PATHS.connectionMonitorStop, params, undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck` */
  async networkWatchersCheckConnectivity(
    params: WatcherParams,
    body: ConnectivityParameters,
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    return this.call<ConnectivityInformation>("POST", API_PATHS.connectivityCheck, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify` */
  async networkWatchersVerifyIPFlow(
    params: WatcherParams,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.call<VerificationIPFlowResult>("POST", API_PATHS.ipFlowVerify, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop` */
  async networkWatchersGetNextHop(
    params: WatcherParams,
    body: NextHopParameters,
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.call<NextHopResult>("POST", API_PATHS.nextHop, params, body, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures` */
  async packetCapturesList(
    params: WatcherParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    return this.call<PacketCaptureListResult>("GET", API_PATHS.packetCaptures, params, undefined, options);
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", API_PATHS.packetCapture, params, undefined, options);
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  async packetCapturesGet(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.call<PacketCaptureResult>("GET", API_PATHS.packetCapture, params, undefined, options);
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  async packetCapturesCreate(
    params: PacketCaptureParams,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.call<PacketCaptureResult>("PUT", API_PATHS.packetCapture, params, body, options);
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.call<PacketCaptureQueryStatusResult>(
      "POST",
      API_PATHS.packetCaptureQueryStatus,
      params,
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", API_PATHS.packetCaptureStop, params, undefined, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus` */
  async networkWatchersGetFlowLogStatus(
    params: WatcherParams,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.call<FlowLogInformation>("POST", API_PATHS.queryFlowLogStatus, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult` */
  async networkWatchersGetTroubleshootingResult(
    params: WatcherParams,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.call<TroubleshootingResult>("POST", API_PATHS.queryTroubleshootResult, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView` */
  async networkWatchersGetVMSecurityRules(
    params: WatcherParams,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.call<SecurityGroupViewResult>("POST", API_PATHS.securityGroupView, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology` */
  async networkWatchersGetTopology(
    params: WatcherParams,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<Topology> {
    return this.call<Topology>("POST", API_PATHS.topology, params, body, options);
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot` */
  async networkWatchersGetTroubleshooting(
    params: WatcherParams,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.call<TroubleshootingResult>("POST", API_PATHS.troubleshoot, params, body, options);
  }

  private call<T>(
    method: string,
    template: string,
    params: PathParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, params);
    return this.request<T>(method, path, { "api-version": params.apiVersion ?? this.apiVersion }, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
