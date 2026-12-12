/**
 * Type vocabulary of the Azure Network Watcher management API SDK.
 *
 * Every interface here is type-only, so the whole file disappears from the
 * runtime bundle. `client.ts` re-exports it, which keeps the public surface of
 * the package unchanged.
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

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Network watcher properties. */
export interface NetworkWatcherPropertiesFormat {
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** Network watcher resource. */
export interface NetworkWatcher {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: NetworkWatcherPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** List of network watcher resources. */
export interface NetworkWatcherListResult {
  readonly value?: readonly NetworkWatcher[];
}

/** Country details for the available providers list. */
export interface AvailableProvidersListCountry {
  readonly countryName?: string;
  readonly providers?: readonly string[];
  readonly states?: readonly AvailableProvidersListState[];
}

/** City details for the available providers list. */
export interface AvailableProvidersListCity {
  readonly cityName?: string;
  readonly providers?: readonly string[];
}

/** State details for the available providers list. */
export interface AvailableProvidersListState {
  readonly cities?: readonly AvailableProvidersListCity[];
  readonly providers?: readonly string[];
  readonly stateName?: string;
}

/** List of available countries with details. */
export interface AvailableProvidersList {
  readonly countries: readonly AvailableProvidersListCountry[];
}

/** Constraints that determine the list of available providers. */
export interface AvailableProvidersListParameters {
  readonly azureLocations?: readonly string[];
  readonly city?: string;
  readonly country?: string;
  readonly state?: string;
}

/** Geographic location used by the reachability report. */
export interface AzureReachabilityReportLocation {
  readonly city?: string;
  readonly country: string;
  readonly state?: string;
}

/** Latency details for a time series. */
export interface AzureReachabilityReportLatencyInfo {
  readonly score?: number;
  readonly timeStamp?: string;
}

/** Reachability report details for a provider location. */
export interface AzureReachabilityReportItem {
  readonly azureLocation?: string;
  readonly latencies?: readonly AzureReachabilityReportLatencyInfo[];
  readonly provider?: string;
}

/** Azure reachability report details. */
export interface AzureReachabilityReport {
  readonly aggregationLevel: string;
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly reachabilityReport: readonly AzureReachabilityReportItem[];
}

/** Parameters for the Azure reachability report. */
export interface AzureReachabilityReportParameters {
  readonly azureLocations?: readonly string[];
  readonly endTime: string;
  readonly providerLocation: AzureReachabilityReportLocation;
  readonly providers?: readonly string[];
  readonly startTime: string;
}

/** Retention policy for flow log records. */
export interface RetentionPolicyParameters {
  readonly days?: number;
  readonly enabled?: boolean;
}

/** Flow log configuration properties. */
export interface FlowLogProperties {
  readonly enabled: boolean;
  readonly retentionPolicy?: RetentionPolicyParameters;
  readonly storageId: string;
}

/** Information on the configuration of flow log. */
export interface FlowLogInformation {
  readonly properties: FlowLogProperties;
  readonly targetResourceId: string;
}

/** Parameters that identify a resource for flow log status. */
export interface FlowLogStatusParameters {
  readonly targetResourceId: string;
}

/** Source of a connectivity check. */
export interface ConnectivitySource {
  readonly port?: number;
  readonly resourceId: string;
}

/** Destination of a connectivity check. */
export interface ConnectivityDestination {
  readonly address?: string;
  readonly port?: number;
  readonly resourceId?: string;
}

/** Parameters that determine how the connectivity check is performed. */
export interface ConnectivityParameters {
  readonly destination: ConnectivityDestination;
  readonly source: ConnectivitySource;
}

/** Issue encountered while checking connectivity. */
export interface ConnectivityIssue {
  readonly context?: readonly Readonly<Record<string, string>>[];
  readonly origin?: string;
  readonly severity?: string;
  readonly type?: string;
}

/** A hop between the source and the destination. */
export interface ConnectivityHop {
  readonly address?: string;
  readonly id?: string;
  readonly issues?: readonly ConnectivityIssue[];
  readonly nextHopIds?: readonly string[];
  readonly resourceId?: string;
  readonly type?: string;
}

/** Information on the connectivity status. */
export interface ConnectivityInformation {
  readonly avgLatencyInMs?: number;
  readonly connectionStatus?: string;
  readonly hops?: readonly ConnectivityHop[];
  readonly maxLatencyInMs?: number;
  readonly minLatencyInMs?: number;
  readonly probesFailed?: number;
  readonly probesSent?: number;
}

/** Parameters that define the IP flow to verify. */
export interface VerificationIPFlowParameters {
  readonly direction: "Inbound" | "Outbound";
  readonly localIPAddress: string;
  readonly localPort: string;
  readonly protocol: "TCP" | "UDP";
  readonly remoteIPAddress: string;
  readonly remotePort: string;
  readonly targetNicResourceId?: string;
  readonly targetResourceId: string;
}

/** Results of IP flow verification. */
export interface VerificationIPFlowResult {
  readonly access?: "Allow" | "Deny";
  readonly ruleName?: string;
}

/** Parameters that define the source and destination endpoint. */
export interface NextHopParameters {
  readonly destinationIPAddress: string;
  readonly sourceIPAddress: string;
  readonly targetNicResourceId?: string;
  readonly targetResourceId: string;
}

/** Information about the next hop from the specified VM. */
export interface NextHopResult {
  readonly nextHopIpAddress?: string;
  readonly nextHopType?: string;
  readonly routeTableId?: string;
}

/** Filter applied to a packet capture request. */
export interface PacketCaptureFilter {
  readonly localIPAddress?: string;
  readonly localPort?: string;
  readonly protocol?: "TCP" | "UDP" | "Any";
  readonly remoteIPAddress?: string;
  readonly remotePort?: string;
}

/** Storage location for a packet capture session. */
export interface PacketCaptureStorageLocation {
  readonly filePath?: string;
  readonly storageId?: string;
  readonly storagePath?: string;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCaptureParameters {
  readonly bytesToCapturePerPacket?: number;
  readonly filters?: readonly PacketCaptureFilter[];
  readonly storageLocation: PacketCaptureStorageLocation;
  readonly target: string;
  readonly timeLimitInSeconds?: number;
  readonly totalBytesPerSession?: number;
}

/** Describes the properties of a packet capture session. */
export interface PacketCaptureResultProperties extends PacketCaptureParameters {
  readonly provisioningState?: "Succeeded" | "Updating" | "Deleting" | "Failed";
}

/** Information about a packet capture session. */
export interface PacketCaptureResult {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PacketCaptureResultProperties;
}

/** Parameters that define the create packet capture operation. */
export interface PacketCapture {
  readonly properties: PacketCaptureParameters;
}

/** List of packet capture sessions. */
export interface PacketCaptureListResult {
  readonly value?: readonly PacketCaptureResult[];
}

/** Status of a packet capture session. */
export interface PacketCaptureQueryStatusResult {
  readonly captureStartTime?: string;
  readonly id?: string;
  readonly name?: string;
  readonly packetCaptureError?: readonly string[];
  readonly packetCaptureStatus?: string;
  readonly stopReason?: string;
}

/** Parameters that define the resource to query the troubleshooting result. */
export interface QueryTroubleshootingParameters {
  readonly targetResourceId: string;
}

/** Parameters that define the VM to check security groups for. */
export interface SecurityGroupViewParameters {
  readonly targetResourceId: string;
}
