/**
 * Static type surface for the Azure Network Watcher SDK.
 *
 * Keeping the (type-only) OpenAPI model here lets `client.ts` stay a small
 * runtime: every declaration in this file is erased by the compiler and adds
 * nothing to the shipped bundle.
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

/** HTTP verbs used by the Azure Network Watcher API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Constructor options for the SDK client. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  tokenProvider?: () => Promise<string>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Path/query parameters shared by every operation. */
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

/** Parameters for operations scoped to a packet capture session. */
export interface PacketCaptureParams extends NetworkWatcherParams {
  packetCaptureName: string;
}

/** The current provisioning state. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Direction of evaluated traffic. */
export type Direction = "Inbound" | "Outbound";

/** Access decision for a verified flow. */
export type SecurityRuleAccess = "Allow" | "Deny";

/** Next hop type reported by the service. */
export type NextHopType =
  | "Internet"
  | "VirtualAppliance"
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "HyperNetGateway"
  | "None";

/** Status of a packet capture session. */
export type PcStatus = "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";

/** Common ARM resource representation. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** The network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher extends Resource {
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** Response for ListNetworkWatchers API service call. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Common error details representation. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly target?: string;
  };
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

/** Geographic and time constraints for Azure reachability report. */
export interface AzureReachabilityReportParameters {
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly startTime: string;
  readonly endTime: string;
  readonly azureLocations?: readonly string[];
  readonly providers?: readonly string[];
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

/** Parameters that define the retention policy for flow log. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Parameters that define the flow log format. */
export interface FlowLogFormatParameters {
  readonly type?: "JSON";
  readonly version?: number;
}

/** Parameters that define the configuration of flow log. */
export interface FlowLogProperties {
  readonly storageId: string;
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
  readonly format?: FlowLogFormatParameters;
}

/** Parameters that define the configuration of traffic analytics. */
export interface TrafficAnalyticsConfigurationProperties {
  readonly enabled: boolean;
  readonly workspaceId?: string;
  readonly workspaceRegion?: string;
  readonly workspaceResourceId?: string;
  readonly trafficAnalyticsInterval?: number;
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

/** Describes the HTTP header of a connectivity check. */
export interface HTTPHeader {
  readonly name?: string;
  readonly value?: string;
}

/** HTTP configuration of the connectivity check. */
export interface HTTPConfiguration {
  readonly method?: "Get";
  readonly headers?: readonly HTTPHeader[];
  readonly validStatusCodes?: readonly number[];
}

/** Configuration of the protocol. */
export interface ProtocolConfiguration {
  readonly HTTPConfiguration?: HTTPConfiguration;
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

/** Parameters that determine how the connectivity check will be performed. */
export interface ConnectivityParameters {
  readonly source: ConnectivitySource;
  readonly destination: ConnectivityDestination;
  readonly protocol?: "Tcp" | "Http" | "Https" | "Icmp";
  readonly protocolConfiguration?: ProtocolConfiguration;
}

/** Information about an issue encountered while checking connectivity. */
export interface ConnectivityIssue {
  readonly origin?: "Local" | "Inbound" | "Outbound";
  readonly severity?: "Error" | "Warning";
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

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly hops?: readonly ConnectivityHop[];
  readonly connectionStatus?: "Unknown" | "Connected" | "Disconnected" | "Degraded";
  readonly avgLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly maxLatencyInMs?: number;
  readonly probesSent?: number;
  readonly probesFailed?: number;
}

/** Parameters that define the IP flow to be verified. */
export interface VerificationIPFlowParameters {
  readonly targetResourceId: string;
  readonly direction: Direction;
  readonly protocol: "TCP" | "UDP";
  readonly localPort: string;
  readonly remotePort: string;
  readonly localIPAddress: string;
  readonly remoteIPAddress: string;
  readonly targetNicResourceId?: string;
}

/** Results of IP flow verification on the target resource. */
export interface VerificationIPFlowResult {
  readonly access?: SecurityRuleAccess;
  readonly ruleName?: string;
}

/** Parameters to compare with network configuration. */
export interface NetworkConfigurationDiagnosticProfile {
  readonly direction: Direction;
  readonly protocol: string;
  readonly source: string;
  readonly destination: string;
  readonly destinationPort: string;
}

/** Parameters to get network configuration diagnostic. */
export interface NetworkConfigurationDiagnosticParameters {
  readonly targetResourceId: string;
  readonly profiles: readonly NetworkConfigurationDiagnosticProfile[];
  readonly verbosityLevel?: "Normal" | "Minimum" | "Full";
}

/** Network security rules evaluation result. */
export interface NetworkSecurityRulesEvaluationResult {
  readonly name?: string;
  readonly protocolMatched?: boolean;
  readonly sourceMatched?: boolean;
  readonly sourcePortMatched?: boolean;
  readonly destinationMatched?: boolean;
  readonly destinationPortMatched?: boolean;
}

/** Matched rule. */
export interface MatchedRule {
  readonly ruleName?: string;
  readonly action?: string;
}

/** Results of network security group evaluation. */
export interface EvaluatedNetworkSecurityGroup {
  readonly networkSecurityGroupId?: string;
  readonly appliedTo?: string;
  readonly matchedRule?: MatchedRule;
  readonly rulesEvaluationResult?: readonly NetworkSecurityRulesEvaluationResult[];
}

/** Network configuration diagnostic result for a security group. */
export interface NetworkSecurityGroupResult {
  readonly securityRuleAccessResult?: SecurityRuleAccess;
  readonly evaluatedNetworkSecurityGroups?: readonly EvaluatedNetworkSecurityGroup[];
}

/** Network configuration diagnostic result for a traffic query. */
export interface NetworkConfigurationDiagnosticResult {
  readonly profile?: NetworkConfigurationDiagnosticProfile;
  readonly networkSecurityGroupResult?: NetworkSecurityGroupResult;
}

/** Results of network configuration diagnostic on the target resource. */
export interface NetworkConfigurationDiagnosticResponse {
  readonly results?: readonly NetworkConfigurationDiagnosticResult[];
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
  readonly nextHopType?: NextHopType;
  readonly nextHopIpAddress?: string;
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly remoteIPAddress?: string;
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

/** Properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: ProvisioningState;
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly name?: string;
  readonly id?: string;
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
  readonly packetCaptureStatus?: PcStatus;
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

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Network interface and its custom security rules. */
export interface NetworkInterfaceAssociation {
  readonly id?: string;
  readonly securityRules?: readonly Record<string, unknown>[];
}

/** Subnet and its custom security rules. */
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
  readonly actionUri?: string;
  readonly actionUriText?: string;
  readonly actionText?: string;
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
