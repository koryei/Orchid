/**
 * Zero-dependency TypeScript SDK for the Azure Network Watcher API
 * (`apisguru-apis-azure.com-network-networkwatcher-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { isAborted } from "./abort";
import {
  assertHeaderName,
  assertQueryEntry,
  assertSafePayload,
  encodeSegment,
  parseJsonSafely,
  redactSecret,
  redactValue,
  sanitizeHeaderValue,
  validateBaseUrl,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_ListAll",
  },
  { method: "GET", path: WATCHERS, operationId: "NetworkWatchers_List" },
  { method: "DELETE", path: WATCHER, operationId: "NetworkWatchers_Delete" },
  { method: "GET", path: WATCHER, operationId: "NetworkWatchers_Get" },
  { method: "PATCH", path: WATCHER, operationId: "NetworkWatchers_UpdateTags" },
  { method: "PUT", path: WATCHER, operationId: "NetworkWatchers_CreateOrUpdate" },
  { method: "POST", path: `${WATCHER}/availableProvidersList`, operationId: "NetworkWatchers_ListAvailableProviders" },
  {
    method: "POST",
    path: `${WATCHER}/azureReachabilityReport`,
    operationId: "NetworkWatchers_GetAzureReachabilityReport",
  },
  { method: "POST", path: `${WATCHER}/configureFlowLog`, operationId: "NetworkWatchers_SetFlowLogConfiguration" },
  { method: "POST", path: `${WATCHER}/connectivityCheck`, operationId: "NetworkWatchers_CheckConnectivity" },
  { method: "POST", path: `${WATCHER}/ipFlowVerify`, operationId: "NetworkWatchers_VerifyIPFlow" },
  {
    method: "POST",
    path: `${WATCHER}/networkConfigurationDiagnostic`,
    operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
  },
  { method: "POST", path: `${WATCHER}/nextHop`, operationId: "NetworkWatchers_GetNextHop" },
  { method: "GET", path: CAPTURES, operationId: "PacketCaptures_List" },
  { method: "DELETE", path: CAPTURE, operationId: "PacketCaptures_Delete" },
  { method: "GET", path: CAPTURE, operationId: "PacketCaptures_Get" },
  { method: "PUT", path: CAPTURE, operationId: "PacketCaptures_Create" },
  { method: "POST", path: `${CAPTURE}/queryStatus`, operationId: "PacketCaptures_GetStatus" },
  { method: "POST", path: `${CAPTURE}/stop`, operationId: "PacketCaptures_Stop" },
  { method: "POST", path: `${WATCHER}/queryFlowLogStatus`, operationId: "NetworkWatchers_GetFlowLogStatus" },
  {
    method: "POST",
    path: `${WATCHER}/queryTroubleshootResult`,
    operationId: "NetworkWatchers_GetTroubleshootingResult",
  },
  { method: "POST", path: `${WATCHER}/securityGroupView`, operationId: "NetworkWatchers_GetVMSecurityRules" },
  { method: "POST", path: `${WATCHER}/topology`, operationId: "NetworkWatchers_GetTopology" },
  { method: "POST", path: `${WATCHER}/troubleshoot`, operationId: "NetworkWatchers_GetTroubleshooting" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP verbs used by the Azure Network Watcher API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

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

/** Network configuration diagnostic result corresponded to provided traffic query. */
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
/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async bearer-token source; concurrent refreshes are coalesced. */
  tokenProvider?: () => Promise<string>;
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
const DEFAULT_API_VERSION = "2019-08-01";
const MAX_RETRY_DELAY_MS = 2_000;
const MAX_BODY_BYTES = 8 * 1024 * 1024;

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Error raised when a per-attempt timeout fires. */
function timeoutError(ms: number): Error {
  const error = new Error(`Request timed out after ${ms}ms`);
  error.name = "TimeoutError";
  return error;
}

/** Error raised when the caller aborts a request. */
function callerAbortError(method: string, path: string): Error {
  const error = new Error(`Request aborted by caller: ${method} ${path}`);
  error.name = "AbortError";
  return error;
}

/** Result of a single HTTP attempt. */
type AttemptOutcome<T> =
  | { readonly kind: "ok"; readonly value: T }
  | { readonly kind: "unauthorized"; readonly token: string | undefined }
  | { readonly kind: "retryable"; readonly status: number; readonly body: unknown; readonly delayMs: number }
  | { readonly kind: "network"; readonly error: Error };

/**
 * Typed client for the Azure Network Watcher API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const watchers = await client.networkWatchersListAll({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: readonly (readonly [string, string])[];
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly urlCache = new Map<string, URL>();
  private readonly headerCache = new Map<string, Headers>();
  private cachedToken: string | undefined;
  private refreshPromise: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    const base = validateBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken =
      options.accessToken === undefined
        ? undefined
        : sanitizeHeaderValue(options.accessToken, "accessToken");
    this.tokenProvider = options.tokenProvider;
    this.headers = OrchidClient.validateHeaders(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  private static validateHeaders(
    headers: Record<string, string>
  ): readonly (readonly [string, string])[] {
    const validated: [string, string][] = [];
    for (const [name, value] of Object.entries(headers)) {
      const key = assertHeaderName(name);
      if (key.toLowerCase() === "authorization") {
        throw new Error("Authorization must be supplied via accessToken");
      }
      validated.push([key, sanitizeHeaderValue(value, key)]);
    }
    return validated;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertQueryEntry(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Cached request URL for an internal path/version pair. The returned URL is
   * shared and never mutated, so repeated calls skip URL parsing entirely.
   */
  private resolveUrl(path: string, apiVersion: string): URL {
    const key = `${apiVersion}\u0000${path}`;
    const cached = this.urlCache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const url = this.buildUrl(path, { "api-version": apiVersion });
    this.urlCache.set(key, url);
    return url;
  }

  /** Cached request headers for a token/body combination. */
  private resolveHeaders(token: string | undefined, withBody: boolean): Headers {
    const key = `${withBody ? "1" : "0"}\u0000${token ?? ""}`;
    const cached = this.headerCache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const headers = new Headers();
    for (const [name, value] of this.headers) {
      headers.set(name, value);
    }
    headers.set("Accept", "application/json");
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token, "accessToken")}`);
    }
    if (withBody) {
      headers.set("Content-Type", "application/json");
    }
    this.headerCache.set(key, headers);
    return headers;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Network/networkWatchers`,
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`. */
  async networkWatchersList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcherListResult> {
    return this.request<NetworkWatcherListResult>(
      "GET",
      this.watchersPath(params),
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersDelete(params: NetworkWatcherParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.watcherPath(params),
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersGet(
    params: NetworkWatcherParams,
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "GET",
      this.watcherPath(params),
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `PATCH .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersUpdateTags(
    params: NetworkWatcherParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "PATCH",
      this.watcherPath(params),
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `PUT .../networkWatchers/{networkWatcherName}`. */
  async networkWatchersCreateOrUpdate(
    params: NetworkWatcherParams & { body: NetworkWatcher },
    options: RequestOptions = {}
  ): Promise<NetworkWatcher> {
    return this.request<NetworkWatcher>(
      "PUT",
      this.watcherPath(params),
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/availableProvidersList`. */
  async networkWatchersListAvailableProviders(
    params: NetworkWatcherParams & { body: AvailableProvidersListParameters },
    options: RequestOptions = {}
  ): Promise<AvailableProvidersList> {
    return this.request<AvailableProvidersList>(
      "POST",
      `${this.watcherPath(params)}/availableProvidersList`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/azureReachabilityReport`. */
  async networkWatchersGetAzureReachabilityReport(
    params: NetworkWatcherParams & { body: AzureReachabilityReportParameters },
    options: RequestOptions = {}
  ): Promise<AzureReachabilityReport> {
    return this.request<AzureReachabilityReport>(
      "POST",
      `${this.watcherPath(params)}/azureReachabilityReport`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/configureFlowLog`. */
  async networkWatchersSetFlowLogConfiguration(
    params: NetworkWatcherParams & { body: FlowLogInformation },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(params)}/configureFlowLog`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/connectivityCheck`. */
  async networkWatchersCheckConnectivity(
    params: NetworkWatcherParams & { body: ConnectivityParameters },
    options: RequestOptions = {}
  ): Promise<ConnectivityInformation> {
    return this.request<ConnectivityInformation>(
      "POST",
      `${this.watcherPath(params)}/connectivityCheck`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/ipFlowVerify`. */
  async networkWatchersVerifyIPFlow(
    params: NetworkWatcherParams & { body: VerificationIPFlowParameters },
    options: RequestOptions = {}
  ): Promise<VerificationIPFlowResult> {
    return this.request<VerificationIPFlowResult>(
      "POST",
      `${this.watcherPath(params)}/ipFlowVerify`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`. */
  async networkWatchersGetNetworkConfigurationDiagnostic(
    params: NetworkWatcherParams & { body: NetworkConfigurationDiagnosticParameters },
    options: RequestOptions = {}
  ): Promise<NetworkConfigurationDiagnosticResponse> {
    return this.request<NetworkConfigurationDiagnosticResponse>(
      "POST",
      `${this.watcherPath(params)}/networkConfigurationDiagnostic`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/nextHop`. */
  async networkWatchersGetNextHop(
    params: NetworkWatcherParams & { body: NextHopParameters },
    options: RequestOptions = {}
  ): Promise<NextHopResult> {
    return this.request<NextHopResult>(
      "POST",
      `${this.watcherPath(params)}/nextHop`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `GET .../networkWatchers/{networkWatcherName}/packetCaptures`. */
  async packetCapturesList(
    params: NetworkWatcherParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureListResult> {
    return this.request<PacketCaptureListResult>(
      "GET",
      this.capturesPath(params),
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `DELETE .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesDelete(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.capturePath(params),
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `GET .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesGet(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "GET",
      this.capturePath(params),
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `PUT .../packetCaptures/{packetCaptureName}`. */
  async packetCapturesCreate(
    params: PacketCaptureParams & { body: PacketCapture },
    options: RequestOptions = {}
  ): Promise<PacketCaptureResult> {
    return this.request<PacketCaptureResult>(
      "PUT",
      this.capturePath(params),
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus`. */
  async packetCapturesGetStatus(
    params: PacketCaptureParams,
    options: RequestOptions = {}
  ): Promise<PacketCaptureQueryStatusResult> {
    return this.request<PacketCaptureQueryStatusResult>(
      "POST",
      `${this.capturePath(params)}/queryStatus`,
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../packetCaptures/{packetCaptureName}/stop`. */
  async packetCapturesStop(params: PacketCaptureParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${this.capturePath(params)}/stop`,
      params.apiVersion ?? this.apiVersion,
      undefined,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus`. */
  async networkWatchersGetFlowLogStatus(
    params: NetworkWatcherParams & { body: FlowLogStatusParameters },
    options: RequestOptions = {}
  ): Promise<FlowLogInformation> {
    return this.request<FlowLogInformation>(
      "POST",
      `${this.watcherPath(params)}/queryFlowLogStatus`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult`. */
  async networkWatchersGetTroubleshootingResult(
    params: NetworkWatcherParams & { body: QueryTroubleshootingParameters },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherPath(params)}/queryTroubleshootResult`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/securityGroupView`. */
  async networkWatchersGetVMSecurityRules(
    params: NetworkWatcherParams & { body: SecurityGroupViewParameters },
    options: RequestOptions = {}
  ): Promise<SecurityGroupViewResult> {
    return this.request<SecurityGroupViewResult>(
      "POST",
      `${this.watcherPath(params)}/securityGroupView`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/topology`. */
  async networkWatchersGetTopology(
    params: NetworkWatcherParams & { body: TopologyParameters },
    options: RequestOptions = {}
  ): Promise<Topology> {
    return this.request<Topology>(
      "POST",
      `${this.watcherPath(params)}/topology`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  /** `POST .../networkWatchers/{networkWatcherName}/troubleshoot`. */
  async networkWatchersGetTroubleshooting(
    params: NetworkWatcherParams & { body: TroubleshootingParameters },
    options: RequestOptions = {}
  ): Promise<TroubleshootingResult> {
    return this.request<TroubleshootingResult>(
      "POST",
      `${this.watcherPath(params)}/troubleshoot`,
      params.apiVersion ?? this.apiVersion,
      params.body,
      options
    );
  }

  private watchersPath(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/networkWatchers"
    );
  }

  private watcherPath(params: NetworkWatcherParams): string {
    return `${this.watchersPath(params)}/${encodeSegment(params.networkWatcherName, "networkWatcherName")}`;
  }

  private capturesPath(params: NetworkWatcherParams): string {
    return `${this.watcherPath(params)}/packetCaptures`;
  }

  private capturePath(params: PacketCaptureParams): string {
    return `${this.capturesPath(params)}/${encodeSegment(params.packetCaptureName, "packetCaptureName")}`;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes into a single
   * in-flight promise so parallel requests never race the token endpoint.
   */
  private async resolveToken(forceRefresh = false): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return this.accessToken;
    }
    if (!forceRefresh && this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.refreshPromise === undefined) {
      const pending = provider().then(
        (token) => {
          const clean = sanitizeHeaderValue(token, "accessToken");
          this.cachedToken = clean;
          return clean;
        },
        (error: unknown) => {
          this.cachedToken = undefined;
          throw error;
        }
      );
      this.refreshPromise = pending;
      pending
        .catch(() => undefined)
        .finally(() => {
          if (this.refreshPromise === pending) {
            this.refreshPromise = undefined;
          }
        });
    }
    return this.refreshPromise;
  }

  /** Perform exactly one HTTP attempt and classify the outcome. */
  private async attempt<T>(
    method: HttpMethod,
    path: string,
    url: URL,
    serialized: string | undefined,
    options: RequestOptions
  ): Promise<AttemptOutcome<T>> {
    const signal = options.signal;
    if (isAborted(signal)) {
      throw callerAbortError(method, path);
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    signal?.addEventListener("abort", forwardAbort, { once: true });
    let token: string | undefined;
    try {
      token = this.tokenProvider === undefined ? this.accessToken : await this.resolveToken();
      const headers = this.resolveHeaders(token, serialized !== undefined);
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (serialized !== undefined) {
        init.body = serialized;
      }

      const response = await this.fetchFn(url, init);
      const text = await response.text();
      const parsed = this.parseBody(text, response.ok, token);

      if (response.ok) {
        return { kind: "ok", value: parsed as T };
      }
      if (response.status === 401 && this.tokenProvider !== undefined) {
        return { kind: "unauthorized", token };
      }
      if (isRetryableStatus(response.status)) {
        return { kind: "retryable", status: response.status, body: parsed, delayMs: this.retryDelay(response) };
      }
      throw new ApiError(
        redactSecret(`HTTP ${response.status} for ${method} ${path}`, token),
        response.status,
        parsed
      );
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      if (isAborted(signal)) {
        throw callerAbortError(method, path);
      }
      if (timedOut) {
        return { kind: "network", error: timeoutError(this.timeoutMs) };
      }
      if (error instanceof Error) {
        return { kind: "network", error };
      }
      return { kind: "network", error: new Error(`Network failure for ${method} ${path}`) };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    apiVersion: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.resolveUrl(path, apiVersion);
    if (body !== undefined) {
      assertSafePayload(body, `${method} ${path}`);
    }
    const serialized = body === undefined ? undefined : JSON.stringify(body);
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const outcome = await this.attempt<T>(method, path, url, serialized, options);
      if (outcome.kind === "ok") {
        return outcome.value;
      }
      if (outcome.kind === "unauthorized") {
        const current = this.cachedToken;
        if (current !== undefined && outcome.token !== undefined && current !== outcome.token) {
          attempt -= 1;
          continue;
        }
        if (refreshed) {
          throw new ApiError(redactSecret(`HTTP 401 for ${method} ${path}`, outcome.token), 401, undefined);
        }
        refreshed = true;
        await this.resolveToken(true);
        attempt -= 1;
        continue;
      }
      if (outcome.kind === "retryable") {
        if (attempt < this.maxRetries) {
          await sleep(outcome.delayMs);
          continue;
        }
        throw new ApiError(`HTTP ${outcome.status} for ${method} ${path}`, outcome.status, outcome.body);
      }
      if (attempt < this.maxRetries) {
        await sleep(this.baseDelayMs * (attempt + 1));
        continue;
      }
      throw outcome.error;
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }

  private parseBody(text: string, ok: boolean, token: string | undefined): unknown {
    if (text.length === 0) {
      return undefined;
    }
    if (text.length > MAX_BODY_BYTES) {
      throw new ApiError("Response body too large", 200, undefined);
    }
    try {
      const parsed = parseJsonSafely(text);
      if (token === undefined || token.length < 4 || text.indexOf(token) < 0) {
        return parsed;
      }
      return redactValue(parsed, token);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, redactSecret(text, token));
      }
      return redactSecret(text, token);
    }
  }

  private retryDelay(response: Response): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs, MAX_RETRY_DELAY_MS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
