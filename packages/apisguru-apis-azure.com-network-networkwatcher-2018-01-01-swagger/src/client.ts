/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-01-01-swagger`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const WATCHERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER_PATH = `${WATCHERS_PATH}/{networkWatcherName}`;
const CONNECTION_MONITORS_PATH = `${WATCHER_PATH}/connectionMonitors`;
const CONNECTION_MONITOR_PATH = `${CONNECTION_MONITORS_PATH}/{connectionMonitorName}`;
const PACKET_CAPTURES_PATH = `${WATCHER_PATH}/packetCaptures`;
const PACKET_CAPTURE_PATH = `${PACKET_CAPTURES_PATH}/{packetCaptureName}`;
const AVAILABLE_PROVIDERS_PATH = `${WATCHER_PATH}/availableProvidersList`;
const REACHABILITY_PATH = `${WATCHER_PATH}/azureReachabilityReport`;
const CONFIGURE_FLOW_LOG_PATH = `${WATCHER_PATH}/configureFlowLog`;
const CONNECTIVITY_CHECK_PATH = `${WATCHER_PATH}/connectivityCheck`;
const IP_FLOW_VERIFY_PATH = `${WATCHER_PATH}/ipFlowVerify`;
const NEXT_HOP_PATH = `${WATCHER_PATH}/nextHop`;
const QUERY_FLOW_LOG_PATH = `${WATCHER_PATH}/queryFlowLogStatus`;
const QUERY_TROUBLESHOOT_PATH = `${WATCHER_PATH}/queryTroubleshootResult`;
const SECURITY_GROUP_VIEW_PATH = `${WATCHER_PATH}/securityGroupView`;
const TOPOLOGY_PATH = `${WATCHER_PATH}/topology`;
const TROUBLESHOOT_PATH = `${WATCHER_PATH}/troubleshoot`;
const CONNECTION_MONITOR_QUERY_PATH = `${CONNECTION_MONITOR_PATH}/query`;
const CONNECTION_MONITOR_START_PATH = `${CONNECTION_MONITOR_PATH}/start`;
const CONNECTION_MONITOR_STOP_PATH = `${CONNECTION_MONITOR_PATH}/stop`;
const PACKET_CAPTURE_QUERY_PATH = `${PACKET_CAPTURE_PATH}/queryStatus`;
const PACKET_CAPTURE_STOP_PATH = `${PACKET_CAPTURE_PATH}/stop`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: LIST_ALL_PATH, operationId: "NetworkWatchers_ListAll" },
  { method: "GET", path: WATCHERS_PATH, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER_PATH, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER_PATH, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER_PATH, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER_PATH, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: AVAILABLE_PROVIDERS_PATH, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: REACHABILITY_PATH, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: CONFIGURE_FLOW_LOG_PATH, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: CONNECTION_MONITORS_PATH, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: CONNECTION_MONITOR_PATH, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: CONNECTION_MONITOR_QUERY_PATH, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: CONNECTION_MONITOR_START_PATH, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: CONNECTION_MONITOR_STOP_PATH, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: CONNECTIVITY_CHECK_PATH, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: IP_FLOW_VERIFY_PATH, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: NEXT_HOP_PATH, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: PACKET_CAPTURES_PATH, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: PACKET_CAPTURE_PATH, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: PACKET_CAPTURE_PATH, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: PACKET_CAPTURE_PATH, operationId: "PacketCaptures_Create" },
  { method: "POST", path: PACKET_CAPTURE_QUERY_PATH, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: PACKET_CAPTURE_STOP_PATH, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: QUERY_FLOW_LOG_PATH, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: QUERY_TROUBLESHOOT_PATH, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: SECURITY_GROUP_VIEW_PATH, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: TOPOLOGY_PATH, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: TROUBLESHOOT_PATH, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Provisioning state of a Network Watcher resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Common resource representation. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher extends Resource {
  readonly location: string;
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Additional context on a connectivity issue. */
export type IssueContext = Record<string, string>;

/** Issue encountered in the process of checking connectivity. */
export interface ConnectivityIssue {
  readonly origin?: "Local" | "Inbound" | "Outbound";
  readonly severity?: "Error" | "Warning";
  readonly type?: string;
  readonly context?: readonly IssueContext[];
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

/** Snapshot of a connection state. */
export interface ConnectionStateSnapshot {
  readonly connectionState?: "Reachable" | "Unreachable" | "Unknown";
  readonly startTime?: string;
  readonly endTime?: string;
  readonly evaluationState?: "NotStarted" | "InProgress" | "Completed";
  readonly hops?: readonly ConnectivityHop[];
}

/** List of connection states snapshots. */
export interface ConnectionMonitorQueryResult {
  readonly states?: readonly ConnectionStateSnapshot[];
}

/** Describes the source of a connection monitor. */
export interface ConnectionMonitorSource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Describes the destination of a connection monitor. */
export interface ConnectionMonitorDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitorParameters {
  readonly source: ConnectionMonitorSource;
  readonly destination: ConnectionMonitorDestination;
  readonly autoStart?: boolean;
  readonly monitoringIntervalInSeconds?: number;
}

/** Describes the properties of a connection monitor. */
export interface ConnectionMonitorResultProperties extends ConnectionMonitorParameters {
  readonly provisioningState?: ProvisioningState;
  readonly startTime?: string;
  readonly monitoringStatus?: string;
}

/** Parameters that define the operation to create a connection monitor. */
export interface ConnectionMonitor {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties: ConnectionMonitorParameters;
}

/** Information about the connection monitor. */
export interface ConnectionMonitorResult {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: ConnectionMonitorResultProperties;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** Parameters that define the source of the connection. */
export interface ConnectivitySource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Parameters that define destination of connection. */
export interface ConnectivityDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters that determine how the connectivity check is performed. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource;
  readonly destination: ConnectivityDestination;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded";
  readonly hops?: readonly ConnectivityHop[];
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

/** Next hop type of a route. */
export type NextHopType =
  | "Internet"
  | "VirtualAppliance"
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "HyperNetGateway"
  | "None";

/** Information about next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopType?: NextHopType;
  readonly nextHopIpAddress?: string;
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly localIPAddress?: string;
  readonly remoteIPAddress?: string;
  readonly localPort?: string;
  readonly remotePort?: string;
}

/** Storage location for a packet capture session. */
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

/** Describes the properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: ProvisioningState;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCapture {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: PacketCaptureParameters;
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PacketCaptureResultProperties;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Errors reported by a packet capture session. */
export type PcError = "InternalError" | "AgentStopped" | "CaptureFailed" | "LocalFileFailed" | "StorageFailed";

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly name?: string;
  readonly id?: string;
  readonly captureStartTime?: string;
  readonly packetCaptureStatus?: "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";
  readonly stopReason?: string;
  readonly packetCaptureError?: readonly PcError[];
}

/** Retention policy for flow log records. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Parameters that define the configuration of a flow log. */
export interface FlowLogProperties {
  readonly storageId: string;
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
}

/** Configuration of traffic analytics. */
export interface TrafficAnalyticsConfigurationProperties {
  readonly enabled: boolean;
  readonly workspaceId: string;
  readonly workspaceRegion: string;
  readonly workspaceResourceId: string;
}

/** Parameters that define the configuration of traffic analytics. */
export interface TrafficAnalyticsProperties {
  readonly networkWatcherFlowAnalyticsConfiguration: TrafficAnalyticsConfigurationProperties;
}

/** Information on the configuration of flow log and traffic analytics. */
export interface FlowLogInformation {
  readonly targetResourceId: string;
  readonly properties: FlowLogProperties;
  readonly flowAnalyticsConfiguration?: TrafficAnalyticsProperties;
}

/** Parameters that define a resource to query flow log status. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Storage location provided for troubleshooting. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: TroubleshootingProperties;
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionText?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
}

/** Information gained from troubleshooting of a specified resource. */
export interface TroubleshootingDetails {
  readonly id?: string;
  readonly reasonType?: string;
  readonly summary?: string;
  readonly detail?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly code?: string;
  readonly results?: readonly TroubleshootingDetails[];
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Network security rule properties. */
export interface SecurityRuleProperties {
  readonly access?: "Allow" | "Deny";
  readonly direction?: "Inbound" | "Outbound";
  readonly protocol?: "Tcp" | "Udp" | "*";
  readonly priority?: number;
  readonly description?: string;
  readonly provisioningState?: string;
  readonly sourceAddressPrefix?: string;
  readonly sourceAddressPrefixes?: readonly string[];
  readonly destinationAddressPrefix?: string;
  readonly destinationAddressPrefixes?: readonly string[];
  readonly sourcePortRange?: string;
  readonly sourcePortRanges?: readonly string[];
  readonly destinationPortRange?: string;
  readonly destinationPortRanges?: readonly string[];
}

/** Network security rule. */
export interface SecurityRule {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: SecurityRuleProperties;
}

/** Effective network security rule. */
export interface EffectiveNetworkSecurityRule {
  readonly name?: string;
  readonly protocol?: "Tcp" | "Udp" | "All";
  readonly sourcePortRange?: string;
  readonly destinationPortRange?: string;
  readonly sourceAddressPrefix?: string;
  readonly destinationAddressPrefix?: string;
  readonly expandedSourceAddressPrefix?: readonly string[];
  readonly expandedDestinationAddressPrefix?: readonly string[];
  readonly access?: "Allow" | "Deny";
  readonly priority?: number;
  readonly direction?: "Inbound" | "Outbound";
  readonly sourcePortRanges?: readonly string[];
  readonly destinationPortRanges?: readonly string[];
  readonly sourceAddressPrefixes?: readonly string[];
  readonly destinationAddressPrefixes?: readonly string[];
}

/** Network interface and its custom security rules. */
export interface NetworkInterfaceAssociation {
  readonly id?: string;
  readonly securityRules?: readonly SecurityRule[];
}

/** Subnet and its custom security rules. */
export interface SubnetAssociation {
  readonly id?: string;
  readonly securityRules?: readonly SecurityRule[];
}

/** All security rules associated with the network interface. */
export interface SecurityRuleAssociations {
  readonly networkInterfaceAssociation?: NetworkInterfaceAssociation;
  readonly subnetAssociation?: SubnetAssociation;
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly effectiveSecurityRules?: readonly EffectiveNetworkSecurityRule[];
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: SecurityRuleAssociations;
}

/** Information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Resource that has an association with the parent resource. */
export interface TopologyAssociation {
  readonly name?: string;
  readonly resourceId?: string;
  readonly associationType?: "Associated" | "Contains";
}

/** Network resource topology information for the given resource group. */
export interface TopologyResource {
  readonly name?: string;
  readonly id?: string;
  readonly location?: string;
  readonly associations?: readonly TopologyAssociation[];
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName?: string;
  readonly targetVirtualNetwork?: SubResource;
  readonly targetSubnet?: SubResource;
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly id?: string;
  readonly createdDateTime?: string;
  readonly lastModified?: string;
  readonly resources?: readonly TopologyResource[];
}

/** Constraints that determine the list of available Internet service providers. */
export interface AvailableProvidersListParameters {
  readonly azureLocations?: readonly string[];
  readonly country?: string;
  readonly state?: string;
  readonly city?: string;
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

/** Parameters that define a geographic location. */
export interface AzureReachabilityReportLocation {
  readonly country: string;
  readonly state?: string;
  readonly city?: string;
}

/** Geographic and time constraints for the Azure reachability report. */
export interface AzureReachabilityReportParameters {
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly startTime: string;
  readonly endTime: string;
  readonly azureLocations?: readonly string[];
  readonly providers?: readonly string[];
}

/** Latency details for a time series. */
export interface AzureReachabilityReportLatencyInfo {
  readonly timeStamp?: string;
  readonly score?: number;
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Parameters naming a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters naming a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters naming a network watcher. */
export interface WatcherParams extends ResourceGroupParams {
  readonly networkWatcherName: string;
}

/** Parameters naming a connection monitor. */
export interface ConnectionMonitorParams extends WatcherParams {
  readonly connectionMonitorName: string;
}

/** Parameters naming a packet capture session. */
export interface PacketCaptureParams extends WatcherParams {
  readonly packetCaptureName: string;
}

/** A parameter object carrying a request body. */
export interface BodyParams<T> {
  readonly body: T;
}

/** Envelope returned by the transport layer. */
export interface ResponseEnvelope<T> {
  readonly status: number;
  readonly data: T;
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
const DEFAULT_API_VERSION = "2018-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\0")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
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
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const watcher = await client.networkWatchersGet({ subscriptionId: "sub", resourceGroupName: "rg", networkWatcherName: "nw1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: Record<string, PathValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe path parameter name: ${key}`);
      }
      const value = Object.prototype.hasOwnProperty.call(pathParams, key) ? pathParams[key] : undefined;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const response = await this.request<NetworkWatcherListResult>(
      "GET",
      LIST_ALL_PATH,
      { subscriptionId: params.subscriptionId },
      undefined,
      options
    );
    return response.data;
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` */
  async networkWatchersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    const response = await this.request<NetworkWatcherListResult>(
      "GET",
      WATCHERS_PATH,
      this.groupPathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` */
  async networkWatchersDelete(params: WatcherParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", WATCHER_PATH, this.watcherPathParams(params), undefined, options);
  }

  /** `GET .../networkWatchers/{networkWatcherName}` */
  async networkWatchersGet(params: WatcherParams, options: RequestOptions = {}): Promise<NetworkWatcher> {
    const response = await this.request<NetworkWatcher>(
      "GET",
      WATCHER_PATH,
      this.watcherPathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` */
  async networkWatchersUpdateTags(
    params: WatcherParams & BodyParams<TagsObject>,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const response = await this.request<NetworkWatcher>(
      "PATCH",
      WATCHER_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` */
  async networkWatchersCreateOrUpdate(
    params: WatcherParams & BodyParams<NetworkWatcher>,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    const response = await this.request<NetworkWatcher>(
      "PUT",
      WATCHER_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList` */
  async networkWatchersListAvailableProviders(
    params: WatcherParams & BodyParams<AvailableProvidersListParameters>,
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    const response = await this.request<AvailableProvidersList>(
      "POST",
      AVAILABLE_PROVIDERS_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport` */
  async networkWatchersGetAzureReachabilityReport(
    params: WatcherParams & BodyParams<AzureReachabilityReportParameters>,
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    const response = await this.request<AzureReachabilityReport>(
      "POST",
      REACHABILITY_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog` */
  async networkWatchersSetFlowLogConfiguration(
    params: WatcherParams & BodyParams<FlowLogInformation>,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const response = await this.request<FlowLogInformation>(
      "POST",
      CONFIGURE_FLOW_LOG_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `GET .../networkWatchers/{networkWatcherName}/connectionMonitors` */
  async connectionMonitorsList(
    params: WatcherParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorListResult> {
    const response = await this.request<ConnectionMonitorListResult>(
      "GET",
      CONNECTION_MONITORS_PATH,
      this.watcherPathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsDelete(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      CONNECTION_MONITOR_PATH,
      this.connectionMonitorPathParams(params),
      undefined,
      options
    );
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsGet(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    const response = await this.request<ConnectionMonitorResult>(
      "GET",
      CONNECTION_MONITOR_PATH,
      this.connectionMonitorPathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` */
  async connectionMonitorsCreateOrUpdate(
    params: ConnectionMonitorParams & BodyParams<ConnectionMonitor>,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    const response = await this.request<ConnectionMonitorResult>(
      "PUT",
      CONNECTION_MONITOR_PATH,
      this.connectionMonitorPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` */
  async connectionMonitorsQuery(
    params: ConnectionMonitorParams,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorQueryResult> {
    const response = await this.request<ConnectionMonitorQueryResult>(
      "POST",
      CONNECTION_MONITOR_QUERY_PATH,
      this.connectionMonitorPathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` */
  async connectionMonitorsStart(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      CONNECTION_MONITOR_START_PATH,
      this.connectionMonitorPathParams(params),
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` */
  async connectionMonitorsStop(params: ConnectionMonitorParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      CONNECTION_MONITOR_STOP_PATH,
      this.connectionMonitorPathParams(params),
      undefined,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck` */
  async networkWatchersCheckConnectivity(
    params: WatcherParams & BodyParams<ConnectivityParameters>,
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    const response = await this.request<ConnectivityInformation>(
      "POST",
      CONNECTIVITY_CHECK_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify` */
  async networkWatchersVerifyIPFlow(
    params: WatcherParams & BodyParams<VerificationIPFlowParameters>,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    const response = await this.request<VerificationIPFlowResult>(
      "POST",
      IP_FLOW_VERIFY_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop` */
  async networkWatchersGetNextHop(
    params: WatcherParams & BodyParams<NextHopParameters>,
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    const response = await this.request<NextHopResult>(
      "POST",
      NEXT_HOP_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures` */
  async packetCapturesList(
    params: WatcherParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    const response = await this.request<PacketCaptureListResult>(
      "GET",
      PACKET_CAPTURES_PATH,
      this.watcherPathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      PACKET_CAPTURE_PATH,
      this.packetCapturePathParams(params),
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}` */
  async packetCapturesGet(params: PacketCaptureParams, options: RequestOptions = {}): Promise<PacketCaptureResult> {
    const response = await this.request<PacketCaptureResult>(
      "GET",
      PACKET_CAPTURE_PATH,
      this.packetCapturePathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` */
  async packetCapturesCreate(
    params: PacketCaptureParams & BodyParams<PacketCapture>,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    const response = await this.request<PacketCaptureResult>(
      "PUT",
      PACKET_CAPTURE_PATH,
      this.packetCapturePathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    const response = await this.request<PacketCaptureQueryStatusResult>(
      "POST",
      PACKET_CAPTURE_QUERY_PATH,
      this.packetCapturePathParams(params),
      undefined,
      options
    );
    return response.data;
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      PACKET_CAPTURE_STOP_PATH,
      this.packetCapturePathParams(params),
      undefined,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus` */
  async networkWatchersGetFlowLogStatus(
    params: WatcherParams & BodyParams<FlowLogStatusParameters>,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    const response = await this.request<FlowLogInformation>(
      "POST",
      QUERY_FLOW_LOG_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult` */
  async networkWatchersGetTroubleshootingResult(
    params: WatcherParams & BodyParams<QueryTroubleshootingParameters>,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const response = await this.request<TroubleshootingResult>(
      "POST",
      QUERY_TROUBLESHOOT_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView` */
  async networkWatchersGetVMSecurityRules(
    params: WatcherParams & BodyParams<SecurityGroupViewParameters>,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    const response = await this.request<SecurityGroupViewResult>(
      "POST",
      SECURITY_GROUP_VIEW_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology` */
  async networkWatchersGetTopology(
    params: WatcherParams & BodyParams<TopologyParameters>,
    options: RequestOptions = {}
  ): Promise<Topology> {
    const response = await this.request<Topology>(
      "POST",
      TOPOLOGY_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot` */
  async networkWatchersGetTroubleshooting(
    params: WatcherParams & BodyParams<TroubleshootingParameters>,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    const response = await this.request<TroubleshootingResult>(
      "POST",
      TROUBLESHOOT_PATH,
      this.watcherPathParams(params),
      params.body,
      options
    );
    return response.data;
  }

  private groupPathParams(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private watcherPathParams(params: WatcherParams): Record<string, PathValue> {
    return { ...this.groupPathParams(params), networkWatcherName: params.networkWatcherName };
  }

  private connectionMonitorPathParams(params: ConnectionMonitorParams): Record<string, PathValue> {
    return { ...this.watcherPathParams(params), connectionMonitorName: params.connectionMonitorName };
  }

  private packetCapturePathParams(params: PacketCaptureParams): Record<string, PathValue> {
    return { ...this.watcherPathParams(params), packetCaptureName: params.packetCaptureName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams);
    url.searchParams.set("api-version", options.apiVersion ?? this.apiVersion);
    const hasBody = body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { status: response.status, data: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
