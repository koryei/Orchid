/**
 * Type declarations for the Azure Network Watcher SDK.
 *
 * Everything here is erased at build time, so the runtime bundle only pays for
 * the compact table-driven client in `client.ts`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Path parameters accepted by a route, keyed by template placeholder. */
export type PathParams = Readonly<Record<string, PathValue>>;

/** Per-operation metadata: verb, path template, operationId and body flag. */
export interface OperationMeta extends EndpointSpec {
  readonly hasBody: boolean;
}

/** Name of one generated SDK method. */
export type MethodName =
  | "networkWatchersListAll"
  | "networkWatchersList"
  | "networkWatchersDelete"
  | "networkWatchersGet"
  | "networkWatchersUpdateTags"
  | "networkWatchersCreateOrUpdate"
  | "networkWatchersListAvailableProviders"
  | "networkWatchersGetAzureReachabilityReport"
  | "networkWatchersSetFlowLogConfiguration"
  | "connectionMonitorsList"
  | "connectionMonitorsDelete"
  | "connectionMonitorsGet"
  | "connectionMonitorsCreateOrUpdate"
  | "connectionMonitorsQuery"
  | "connectionMonitorsStart"
  | "connectionMonitorsStop"
  | "networkWatchersCheckConnectivity"
  | "networkWatchersVerifyIPFlow"
  | "networkWatchersGetNextHop"
  | "packetCapturesList"
  | "packetCapturesDelete"
  | "packetCapturesGet"
  | "packetCapturesCreate"
  | "packetCapturesGetStatus"
  | "packetCapturesStop"
  | "networkWatchersGetFlowLogStatus"
  | "networkWatchersGetTroubleshootingResult"
  | "networkWatchersGetVMSecurityRules"
  | "networkWatchersGetTopology"
  | "networkWatchersGetTroubleshooting";

/** Call signature shared by every generated SDK method. */
export type MethodCall = (params: PathParams & { readonly body?: unknown }, options?: RequestOptions) => Promise<unknown>;

/** The generated method surface of {@link OrchidClient}. */
export type MethodSurface = { readonly [Name in MethodName]: MethodCall };
