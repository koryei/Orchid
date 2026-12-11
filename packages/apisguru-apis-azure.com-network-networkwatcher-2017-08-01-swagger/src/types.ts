/**
 * Public type surface of the Azure Network Watcher SDK.
 *
 * Everything in this module is erased at build time, so it documents the API
 * (and the OpenAPI document it mirrors) without costing a single bundle byte.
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

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Typed surface generated from the endpoint table. */
export interface Operations {
  networkWatchersListAll(subscriptionId: string, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersList(params: ResourceGroupParams, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  networkWatchersDelete(params: NetworkWatcherParams, options?: RequestOptions): Promise<void>;
  networkWatchersGet(params: NetworkWatcherParams, options?: RequestOptions): Promise<NetworkWatcher>;
  networkWatchersCreateOrUpdate(
    params: NetworkWatcherParams,
    body: NetworkWatcher,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherParams,
    body: FlowLogInformation,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  networkWatchersCheckConnectivity(
    params: NetworkWatcherParams,
    body: ConnectivityParameters,
    options?: RequestOptions
  ): Promise<ConnectivityInformation>;
  networkWatchersVerifyIPFlow(
    params: NetworkWatcherParams,
    body: VerificationIPFlowParameters,
    options?: RequestOptions
  ): Promise<VerificationIPFlowResult>;
  networkWatchersGetNextHop(
    params: NetworkWatcherParams,
    body: NextHopParameters,
    options?: RequestOptions
  ): Promise<NextHopResult>;
  packetCapturesList(params: NetworkWatcherParams, options?: RequestOptions): Promise<PacketCaptureListResult>;
  packetCapturesDelete(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  packetCapturesGet(params: PacketCaptureParams, options?: RequestOptions): Promise<PacketCaptureResult>;
  packetCapturesCreate(
    params: PacketCaptureParams,
    body: PacketCapture,
    options?: RequestOptions
  ): Promise<PacketCaptureResult>;
  packetCapturesGetStatus(
    params: PacketCaptureParams,
    options?: RequestOptions
  ): Promise<PacketCaptureQueryStatusResult>;
  packetCapturesStop(params: PacketCaptureParams, options?: RequestOptions): Promise<void>;
  networkWatchersGetFlowLogStatus(
    params: NetworkWatcherParams,
    body: FlowLogStatusParameters,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherParams,
    body: QueryTroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
  networkWatchersGetVMSecurityRules(
    params: NetworkWatcherParams,
    body: SecurityGroupViewParameters,
    options?: RequestOptions
  ): Promise<SecurityGroupViewResult>;
  networkWatchersGetTopology(
    params: NetworkWatcherParams,
    body: TopologyParameters,
    options?: RequestOptions
  ): Promise<Topology>;
  networkWatchersGetTroubleshooting(
    params: NetworkWatcherParams,
    body: TroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
}

/** Provisioning state of a Network Watcher resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Status of a connectivity probe. */
export type ConnectionStatus = "Unknown" | "Connected" | "Disconnected" | "Degraded";

/** Protocol accepted by packet capture filters. */
export type PcProtocol = "TCP" | "UDP" | "Any";

/** Status of a packet capture session. */
export type PcStatus = "NotStarted" | "Running" | "Stopped" | "Error" | "Unknown";

/** Error raised by a packet capture session. */
export type PcError = "InternalError" | "AgentStopped" | "CaptureFailed" | "LocalFileFailed" | "StorageFailed";

/** Next hop type returned by the next hop probe. */
export type NextHopType =
  | "Internet"
  | "VirtualAppliance"
  | "VirtualNetworkGateway"
  | "VnetLocal"
  | "HyperNetGateway"
  | "None";

/** Properties of a network watcher resource. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
}

/** Network watcher in a resource group. */
export interface NetworkWatcher {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Retention policy parameters for flow logs. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Configuration of flow log. */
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

/** Parameters that define the source of a connection. */
export interface ConnectivitySource {
  readonly resourceId: string;
  readonly port?: number;
}

/** Parameters that define the destination of a connection. */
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

/** Information about an issue encountered while checking connectivity. */
export interface ConnectivityIssue {
  readonly origin?: string;
  readonly severity?: string;
  readonly type?: string;
  readonly context?: readonly Record<string, string>[];
}

/** Information about a hop between source and destination. */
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
  readonly connectionStatus?: ConnectionStatus;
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

/** Information about the next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopType?: NextHopType;
  readonly nextHopIpAddress?: string;
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  readonly protocol?: PcProtocol;
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly remoteIPAddress?: string;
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
  readonly bytesToCapturePerPacket?: number;
  readonly totalBytesPerSession?: number;
  readonly timeLimitInSeconds?: number;
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly filters?: readonly PacketCaptureFilter[];
}

/** Packet capture request body. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** Describes the properties of a packet capture session. */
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
  readonly packetCaptureError?: readonly PcError[];
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
  readonly actionText?: string;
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

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly targetResourceId: string;
  readonly properties: TroubleshootingProperties;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}

/** Network security rule reference. */
export interface SecurityRule {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly protocol?: string;
    readonly access?: string;
    readonly direction?: string;
    readonly priority?: number;
    readonly description?: string;
    readonly provisioningState?: string;
    readonly sourceAddressPrefix?: string;
    readonly sourcePortRange?: string;
    readonly destinationAddressPrefix?: string;
    readonly destinationPortRange?: string;
  };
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
  readonly effectiveSecurityRules?: readonly Record<string, unknown>[];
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

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName: string;
}

/** Association of a child resource with a parent resource. */
export interface TopologyAssociation {
  readonly name?: string;
  readonly resourceId?: string;
  readonly associationType?: "Associated" | "Contains";
}

/** Network resource topology information for a resource group. */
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

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Subscription + resource group + network watcher scoped parameters. */
export interface NetworkWatcherParams extends ResourceGroupParams {
  networkWatcherName: string;
}

/** Subscription + resource group + network watcher + packet capture scoped parameters. */
export interface PacketCaptureParams extends NetworkWatcherParams {
  packetCaptureName: string;
}
