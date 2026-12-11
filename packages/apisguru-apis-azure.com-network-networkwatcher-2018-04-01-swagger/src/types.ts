/**
 * Public type surface of the Azure Network Watcher SDK.
 *
 * Declarations only: nothing here survives into the runtime bundle, so the
 * client stays focused on executable code.
 */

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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the network watcher client. */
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
