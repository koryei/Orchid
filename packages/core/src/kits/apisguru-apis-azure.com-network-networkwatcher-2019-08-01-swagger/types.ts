/**
 * Static type surface for the Azure Network Watcher SDK.
 *
 * Keeping the (type-only) OpenAPI model here lets `client.ts` stay a small
 * runtime: every declaration in this file is erased by the compiler and adds
 * nothing to the shipped bundle.
 */

export * from "./models";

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
