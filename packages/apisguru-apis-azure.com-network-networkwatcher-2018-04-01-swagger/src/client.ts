/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  createSingleFlight,
  redactTokens,
  safePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
} from "./guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHER_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_List",
  },
  { method: "DELETE", path: WATCHER_ROOT, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER_ROOT, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER_ROOT, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER_ROOT, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER_ROOT}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  { method: "POST", path: `${WATCHER_ROOT}/azureReachabilityReport`, operationId: "NetworkWatchers_GetAzureReachabilityReport" },
  { method: "POST", path: `${WATCHER_ROOT}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "GET", path: `${WATCHER_ROOT}/connectionMonitors`, operationId: "ConnectionMonitors_List" },
  { method: "DELETE", path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}`, operationId: "ConnectionMonitors_Delete" },
  { method: "GET", path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}`, operationId: "ConnectionMonitors_Get" },
  { method: "PUT", path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}`, operationId: "ConnectionMonitors_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}/query`, operationId: "ConnectionMonitors_Query" },
  { method: "POST", path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}/start`, operationId: "ConnectionMonitors_Start" },
  { method: "POST", path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}/stop`, operationId: "ConnectionMonitors_Stop" },
  { method: "POST", path: `${WATCHER_ROOT}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER_ROOT}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  { method: "POST", path: `${WATCHER_ROOT}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: `${WATCHER_ROOT}/packetCaptures`, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}`, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}`, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}`, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHER_ROOT}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  { method: "POST", path: `${WATCHER_ROOT}/queryTroubleshootResult`, operationId: "NetworkWatchers_GetTroubleshootingResult" },
  { method: "POST", path: `${WATCHER_ROOT}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHER_ROOT}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHER_ROOT}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Tags payload for PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Properties of a network watcher. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher extends Resource {
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Retention policy of a flow log. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Traffic analytics configuration of a flow log. */
export interface TrafficAnalyticsConfigurationProperties {
  readonly enabled: boolean;
  readonly workspaceId: string;
  readonly workspaceRegion: string;
  readonly workspaceResourceId: string;
}

/** Traffic analytics properties wrapper. */
export interface TrafficAnalyticsProperties {
  readonly networkWatcherFlowAnalyticsConfiguration: TrafficAnalyticsConfigurationProperties;
}

/** Parameters of a flow log configuration. */
export interface FlowLogProperties {
  readonly storageId: string;
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
}

/** Flow log and traffic analytics configuration of a target resource. */
export interface FlowLogInformation {
  readonly targetResourceId: string;
  readonly properties: FlowLogProperties;
  readonly flowAnalyticsConfiguration?: TrafficAnalyticsProperties;
}

/** Parameters identifying a resource whose flow log status is queried. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Constraints for the available providers list. */
export interface AvailableProvidersListParameters {
  readonly azureLocations?: readonly string[];
  readonly country?: string;
  readonly state?: string;
  readonly city?: string;
}

/** City details. */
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

/** Geographic location used by the reachability report. */
export interface AzureReachabilityReportLocation {
  readonly country: string;
  readonly state?: string;
  readonly city?: string;
}

/** Geographic and time constraints for the reachability report. */
export interface AzureReachabilityReportParameters {
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly startTime: string;
  readonly endTime: string;
  readonly azureLocations?: readonly string[];
  readonly providers?: readonly string[];
}

/** Latency details of a time series. */
export interface AzureReachabilityReportLatencyInfo {
  readonly timeStamp?: string;
  readonly score?: number;
}

/** Reachability report entry for a provider location. */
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

/** Source of a connection monitor. */
export interface ConnectionMonitorSource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Destination of a connection monitor. */
export interface ConnectionMonitorDestination {
  readonly resourceId?: string;
  readonly address?: string;
  readonly port?: number;
}

/** Parameters that define a connection monitor. */
export interface ConnectionMonitorParameters {
  readonly source: ConnectionMonitorSource;
  readonly destination: ConnectionMonitorDestination;
  readonly autoStart?: boolean;
  readonly monitoringIntervalInSeconds?: number;
}

/** Parameters for creating or updating a connection monitor. */
export interface ConnectionMonitor {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties: ConnectionMonitorParameters;
}

/** Additional properties reported for a connection monitor. */
export interface ConnectionMonitorResultProperties extends ConnectionMonitorParameters {
  readonly provisioningState?: ProvisioningState;
  readonly startTime?: string;
  readonly monitoringStatus?: string;
}

/** Information about a connection monitor. */
export interface ConnectionMonitorResult extends Resource {
  readonly etag?: string;
  readonly properties?: ConnectionMonitorResultProperties;
}

/** List of connection monitors. */
export interface ConnectionMonitorListResult {
  readonly value?: readonly ConnectionMonitorResult[];
}

/** Issue context key/value pair. */
export type IssueContext = Record<string, string>;

/** Information about an issue found while checking connectivity. */
export interface ConnectivityIssue {
  readonly origin?: "Local" | "Inbound" | "Outbound";
  readonly severity?: "Error" | "Warning";
  readonly type?:
    | "Unknown"
    | "AgentStopped"
    | "GuestFirewall"
    | "DnsResolution"
    | "SocketBind"
    | "NetworkSecurityRule"
    | "UserDefinedRoute"
    | "PortThrottled"
    | "Platform";
  readonly context?: readonly IssueContext[];
}

/** One hop between source and destination. */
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

/** Result of querying a connection monitor. */
export interface ConnectionMonitorQueryResult {
  readonly sourceStatus?: "Uknown" | "Active" | "Inactive";
  readonly states?: readonly ConnectionStateSnapshot[];
}

/** Source of a connectivity check. */
export interface ConnectivitySource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Destination of a connectivity check. */
export interface ConnectivityDestination {
  readonly resourceId?: string;
  readonly address?: string;
  readonly port?: number;
}

/** HTTP header of a connectivity check. */
export interface HTTPHeader {
  readonly name?: string;
  readonly value?: string;
}

/** HTTP configuration of a connectivity check. */
export interface HTTPConfiguration {
  readonly method?: "Get";
  readonly headers?: readonly HTTPHeader[];
  readonly validStatusCodes?: readonly number[];
}

/** Protocol configuration of a connectivity check. */
export interface ProtocolConfiguration {
  readonly HTTPConfiguration?: HTTPConfiguration;
}

/** Parameters of a connectivity check. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource;
  readonly destination: ConnectivityDestination;
  readonly protocol?: "Tcp" | "Http" | "Https" | "Icmp";
  readonly protocolConfiguration?: ProtocolConfiguration;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded";
  readonly avgLatencyInMs?: number;
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesSent?: number;
  readonly probesFailed?: number;
  readonly hops?: readonly ConnectivityHop[];
}

/** Parameters for IP flow verification. */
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

/** Result of IP flow verification. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** Parameters of a next hop request. */
export interface NextHopParameters {
  readonly targetResourceId: string;
  readonly sourceIPAddress: string;
  readonly destinationIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** Next hop type. */
export type NextHopType =
  | "Internet"
  | "VirtualAppliance"
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "HyperNetGateway"
  | "None";

/** Information about the next hop from a virtual machine. */
export interface NextHopResult {
  readonly nextHopType?: NextHopType;
  readonly nextHopIpAddress?: string;
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture session. */
export interface PacketCaptureFilter {
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly localIPAddress?: string;
  readonly remoteIPAddress?: string;
  readonly localPort?: string;
  readonly remotePort?: string;
}

/** Storage location of a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly storageId?: string;
  readonly storagePath?: string;
  readonly filePath?: string;
}

/** Parameters of a packet capture session. */
export interface PacketCaptureParameters {
  readonly target: string;
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly bytesToCapturePerPacket?: number;
  readonly totalBytesPerSession?: number;
  readonly timeLimitInSeconds?: number;
  readonly filters?: readonly PacketCaptureFilter[];
}

/** Request body creating a packet capture session. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Properties of a packet capture result. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: ProvisioningState;
}

/** Information about a packet capture session. */
export interface PacketCaptureResult extends Resource {
  readonly etag?: string;
  readonly properties?: PacketCaptureResultProperties;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly name?: string;
  readonly id?: string;
  readonly captureStartTime?: string;
  readonly packetCaptureStatus?: "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";
  readonly stopReason?: string;
  readonly packetCaptureError?: readonly string[];
}

/** Parameters querying a troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Recommended action for a discovered issue. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionText?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
}

/** Details gained from troubleshooting a resource. */
export interface TroubleshootingDetails {
  readonly id?: string;
  readonly reasonType?: string;
  readonly summary?: string;
  readonly detail?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
}

/** Troubleshooting information gained from a resource. */
export interface TroubleshootingResult {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly code?: string;
  readonly results?: readonly TroubleshootingDetails[];
}

/** Storage location for a troubleshooting result. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters defining the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: TroubleshootingProperties;
}

/** Parameters of a security group view request. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** A network security rule. */
export interface SecurityRule extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: {
    readonly protocol?: "Tcp" | "Udp" | "*";
    readonly access?: "Allow" | "Deny";
    readonly direction?: "Inbound" | "Outbound";
    readonly priority?: number;
    readonly description?: string;
    readonly sourceAddressPrefix?: string;
    readonly destinationAddressPrefix?: string;
    readonly sourcePortRange?: string;
    readonly destinationPortRange?: string;
    readonly provisioningState?: string;
  };
}

/** An effective network security rule. */
export interface EffectiveSecurityRule {
  readonly name?: string;
  readonly protocol?: "Tcp" | "Udp" | "All";
  readonly access?: "Allow" | "Deny";
  readonly direction?: "Inbound" | "Outbound";
  readonly priority?: number;
  readonly sourceAddressPrefix?: string;
  readonly destinationAddressPrefix?: string;
  readonly sourcePortRange?: string;
  readonly destinationPortRange?: string;
  readonly expandedSourceAddressPrefix?: readonly string[];
  readonly expandedDestinationAddressPrefix?: readonly string[];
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

/** All security rules associated with a network interface. */
export interface SecurityRuleAssociations {
  readonly networkInterfaceAssociation?: NetworkInterfaceAssociation;
  readonly subnetAssociation?: SubnetAssociation;
  readonly defaultSecurityRules?: readonly SecurityRule[];
  readonly effectiveSecurityRules?: readonly EffectiveSecurityRule[];
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: SecurityRuleAssociations;
}

/** Security rules applied to a virtual machine. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Parameters defining a topology request. */
export interface TopologyParameters {
  readonly targetResourceGroupName?: string;
  readonly targetVirtualNetwork?: SubResource;
  readonly targetSubnet?: SubResource;
}

/** Association of a child resource with its parent. */
export interface TopologyAssociation {
  readonly name?: string;
  readonly resourceId?: string;
  readonly associationType?: "Associated" | "Contains";
}

/** Network resource topology information. */
export interface TopologyResource {
  readonly name?: string;
  readonly id?: string;
  readonly location?: string;
  readonly associations?: readonly TopologyAssociation[];
}

/** Topology of a resource group. */
export interface Topology {
  readonly id?: string;
  readonly createdDateTime?: string;
  readonly lastModified?: string;
  readonly resources?: readonly TopologyResource[];
}

/** Constructor options for {@link NetworkWatcherClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token for the Azure AD OAuth2 `user_impersonation` scope. */
  accessToken?: string;
  /** API version query value (default `2018-04-01`). */
  apiVersion?: string;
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
  /**
   * Refresh hook used when a request answers 401. Concurrent 401s share a
   * single refresh promise so the OAuth token endpoint is never raced.
   */
  refreshToken?: () => Promise<string>;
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
    super(redactTokens(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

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
    if (/(?:^|\/)\.{1,2}(?:\/|$)|%2e|%2f|%5c/i.test(path)) {
      throw new Error("Path traversal sequence not allowed in path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` — list all watchers. */
  async networkWatchersListAll(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      `/subscriptions/${safePathSegment(subscriptionId)}/providers/Microsoft.Network/networkWatchers`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` — list one group. */
  async networkWatchersList(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      `/subscriptions/${safePathSegment(subscriptionId)}/resourceGroups/${safePathSegment(resourceGroupName)}/providers/Microsoft.Network/networkWatchers`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}` — fetch one network watcher. */
  async networkWatchersGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "GET",
      this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../networkWatchers/{networkWatcherName}` — create or update a network watcher. */
  async networkWatchersCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NetworkWatcher,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "PUT",
      this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName),
      {},
      body,
      options
    );
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}` — update network watcher tags. */
  async networkWatchersUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "PATCH",
      this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName),
      {},
      body,
      options
    );
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}` — delete a network watcher. */
  async networkWatchersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName),
      {},
      undefined,
      options
    );
  }

  /** `POST .../availableProvidersList` — list internet service providers for a region. */
  async networkWatchersListAvailableProviders(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AvailableProvidersListParameters,
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    return this.request<AvailableProvidersList>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/availableProvidersList`,
      {},
      body,
      options
    );
  }

  /** `POST .../azureReachabilityReport` — relative latency per provider to Azure regions. */
  async networkWatchersGetAzureReachabilityReport(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AzureReachabilityReportParameters,
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    return this.request<AzureReachabilityReport>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/azureReachabilityReport`,
      {},
      body,
      options
    );
  }

  /** `POST .../configureFlowLog` — configure flow log and traffic analytics. */
  async networkWatchersSetFlowLogConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogInformation,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/configureFlowLog`,
      {},
      body,
      options
    );
  }

  /** `GET .../connectionMonitors` — list connection monitors of a watcher. */
  async connectionMonitorsList(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorListResult> {
    return this.request<ConnectionMonitorListResult>(
      "GET",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectionMonitors`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../connectionMonitors/{connectionMonitorName}` — fetch one connection monitor. */
  async connectionMonitorsGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>(
      "GET",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectionMonitors/${safePathSegment(connectionMonitorName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT .../connectionMonitors/{connectionMonitorName}` — create or update a connection monitor. */
  async connectionMonitorsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    body: ConnectionMonitor,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorResult> {
    return this.request<ConnectionMonitorResult>(
      "PUT",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectionMonitors/${safePathSegment(connectionMonitorName)}`,
      {},
      body,
      options
    );
  }

  /** `DELETE .../connectionMonitors/{connectionMonitorName}` — delete a connection monitor. */
  async connectionMonitorsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectionMonitors/${safePathSegment(connectionMonitorName)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/query` — snapshot of connection states. */
  async connectionMonitorsQuery(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    options: RequestOptions = {}
  ): Promise<ConnectionMonitorQueryResult> {
    return this.request<ConnectionMonitorQueryResult>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectionMonitors/${safePathSegment(connectionMonitorName)}/query`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/start` — start a connection monitor. */
  async connectionMonitorsStart(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectionMonitors/${safePathSegment(connectionMonitorName)}/start`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../connectionMonitors/{connectionMonitorName}/stop` — stop a connection monitor. */
  async connectionMonitorsStop(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    connectionMonitorName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectionMonitors/${safePathSegment(connectionMonitorName)}/stop`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../connectivityCheck` — verify a direct TCP connection to an endpoint. */
  async networkWatchersCheckConnectivity(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: ConnectivityParameters,
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    return this.request<ConnectivityInformation>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/connectivityCheck`,
      {},
      body,
      options
    );
  }

  /** `POST .../ipFlowVerify` — verify an IP flow against the configured NSG rules. */
  async networkWatchersVerifyIPFlow(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: VerificationIPFlowParameters,
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.request<VerificationIPFlowResult>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/ipFlowVerify`,
      {},
      body,
      options
    );
  }

  /** `POST .../nextHop` — next hop from the specified VM. */
  async networkWatchersGetNextHop(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NextHopParameters,
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.request<NextHopResult>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/nextHop`,
      {},
      body,
      options
    );
  }

  /** `GET .../packetCaptures` — list packet capture sessions. */
  async packetCapturesList(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>(
      "GET",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/packetCaptures`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}` — fetch one packet capture session. */
  async packetCapturesGet(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "GET",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/packetCaptures/${safePathSegment(packetCaptureName)}`,
      {},
      undefined,
      options
    );
  }

  /** `PUT .../packetCaptures/{packetCaptureName}` — create and start a packet capture. */
  async packetCapturesCreate(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    body: PacketCapture,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "PUT",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/packetCaptures/${safePathSegment(packetCaptureName)}`,
      {},
      body,
      options
    );
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}` — delete a packet capture session. */
  async packetCapturesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/packetCaptures/${safePathSegment(packetCaptureName)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` — status of a capture session. */
  async packetCapturesGetStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.request<PacketCaptureQueryStatusResult>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/packetCaptures/${safePathSegment(packetCaptureName)}/queryStatus`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop` — stop a capture session. */
  async packetCapturesStop(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/packetCaptures/${safePathSegment(packetCaptureName)}/stop`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../queryFlowLogStatus` — status of flow log and traffic analytics. */
  async networkWatchersGetFlowLogStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogStatusParameters,
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/queryFlowLogStatus`,
      {},
      body,
      options
    );
  }

  /** `POST .../queryTroubleshootResult` — last completed troubleshooting result. */
  async networkWatchersGetTroubleshootingResult(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: QueryTroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/queryTroubleshootResult`,
      {},
      body,
      options
    );
  }

  /** `POST .../securityGroupView` — configured and effective NSG rules on a VM. */
  async networkWatchersGetVMSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: SecurityGroupViewParameters,
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.request<SecurityGroupViewResult>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/securityGroupView`,
      {},
      body,
      options
    );
  }

  /** `POST .../topology` — current network topology of a resource group. */
  async networkWatchersGetTopology(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TopologyParameters,
    options: RequestOptions = {}
  ): Promise<Topology> {
    return this.request<Topology>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/topology`,
      {},
      body,
      options
    );
  }

  /** `POST .../troubleshoot` — initiate troubleshooting on a resource. */
  async networkWatchersGetTroubleshooting(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TroubleshootingParameters,
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherPath(subscriptionId, resourceGroupName, networkWatcherName)}/troubleshoot`,
      {},
      body,
      options
    );
  }

  private watcherPath(subscriptionId: string, resourceGroupName: string, networkWatcherName: string): string {
    return `/subscriptions/${safePathSegment(subscriptionId)}/resourceGroups/${safePathSegment(resourceGroupName)}/providers/Microsoft.Network/networkWatchers/${safePathSegment(networkWatcherName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizePayload(body));
    let refreshed = false;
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined && this.accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        if (response.status === 401 && this.refresh !== null && !refreshed) {
          refreshed = true;
          await this.refresh();
          attempt -= 1;
          continue;
        }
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

/** Convenience factory mirroring `new NetworkWatcherClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkWatcherClient {
  return new NetworkWatcherClient(options);
}
