/**
 * Endpoint table and typed method surface of the Azure Network Watcher SDK.
 *
 * Every OpenAPI operation is one row: `[method, operationId, method name,
 * scope, path suffix, takes body]`. The path template of a row is
 * `BASES[scope] + suffix`, so a row records which path parameters a call
 * consumes without repeating the long ARM resource path.
 */
import type { RequestOptions } from "./models";
import type {
  AvailableProvidersList,
  AvailableProvidersListParameters,
  AzureReachabilityReport,
  AzureReachabilityReportParameters,
  ConnectivityInformation,
  ConnectivityParameters,
  EndpointSpec,
  FlowLogInformation,
  FlowLogStatusParameters,
  NetworkWatcher,
  NetworkWatcherListResult,
  NextHopParameters,
  NextHopResult,
  PacketCapture,
  PacketCaptureListResult,
  PacketCaptureQueryStatusResult,
  PacketCaptureResult,
  QueryTroubleshootingParameters,
  SecurityGroupViewParameters,
  TagsObject,
  VerificationIPFlowParameters,
  VerificationIPFlowResult,
} from "./types";
import type {
  SecurityGroupViewResult,
  Topology,
  TopologyParameters,
  TroubleshootingParameters,
  TroubleshootingResult,
} from "./models";

export const SUB = "/subscriptions/{subscriptionId}";
export const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
export const WATCHERS = `${RG}/providers/Microsoft.Network/networkWatchers`;
export const WATCHER = `${WATCHERS}/{networkWatcherName}`;

/**
 * Path prefix of each resource scope. Scope `n` holds `n + 1` placeholders,
 * so the prefix alone describes which parameters a call consumes.
 */
export const BASES = [
  `${SUB}/providers/Microsoft.Network/networkWatchers`,
  WATCHERS,
  WATCHER,
  `${WATCHER}/packetCaptures/{packetCaptureName}`,
] as const;

/**
 * Operation table: `[method, operationId, client method, scope, path suffix, takes body]`.
 * The path template of an operation is `BASES[scope] + suffix`.
 */
export const OPS = [
  ["GET", "NetworkWatchers_ListAll", "listAllNetworkWatchers", 0, "", 0],
  ["GET", "NetworkWatchers_List", "listNetworkWatchers", 1, "", 0],
  ["DELETE", "NetworkWatchers_Delete", "deleteNetworkWatcher", 2, "", 0],
  ["GET", "NetworkWatchers_Get", "getNetworkWatcher", 2, "", 0],
  ["PATCH", "NetworkWatchers_UpdateTags", "updateNetworkWatcherTags", 2, "", 1],
  ["PUT", "NetworkWatchers_CreateOrUpdate", "createOrUpdateNetworkWatcher", 2, "", 1],
  ["POST", "NetworkWatchers_ListAvailableProviders", "listAvailableProviders", 2, "/availableProvidersList", 1],
  ["POST", "NetworkWatchers_GetAzureReachabilityReport", "getAzureReachabilityReport", 2, "/azureReachabilityReport", 1],
  ["POST", "NetworkWatchers_SetFlowLogConfiguration", "setFlowLogConfiguration", 2, "/configureFlowLog", 1],
  ["POST", "NetworkWatchers_CheckConnectivity", "checkConnectivity", 2, "/connectivityCheck", 1],
  ["POST", "NetworkWatchers_VerifyIPFlow", "verifyIpFlow", 2, "/ipFlowVerify", 1],
  ["POST", "NetworkWatchers_GetNextHop", "getNextHop", 2, "/nextHop", 1],
  ["GET", "PacketCaptures_List", "listPacketCaptures", 2, "/packetCaptures", 0],
  ["DELETE", "PacketCaptures_Delete", "deletePacketCapture", 3, "", 0],
  ["GET", "PacketCaptures_Get", "getPacketCapture", 3, "", 0],
  ["PUT", "PacketCaptures_Create", "createPacketCapture", 3, "", 1],
  ["POST", "PacketCaptures_GetStatus", "getPacketCaptureStatus", 3, "/queryStatus", 0],
  ["POST", "PacketCaptures_Stop", "stopPacketCapture", 3, "/stop", 0],
  ["POST", "NetworkWatchers_GetFlowLogStatus", "getFlowLogStatus", 2, "/queryFlowLogStatus", 1],
  ["POST", "NetworkWatchers_GetTroubleshootingResult", "getTroubleshootingResult", 2, "/queryTroubleshootResult", 1],
  ["POST", "NetworkWatchers_GetVMSecurityRules", "getVmSecurityRules", 2, "/securityGroupView", 1],
  ["POST", "NetworkWatchers_GetTopology", "getTopology", 2, "/topology", 1],
  ["POST", "NetworkWatchers_GetTroubleshooting", "getTroubleshooting", 2, "/troubleshoot", 1],
] as const;

/** Path template of every operation, in table order. */
export const PATHS = OPS.map(([, , , scope, suffix]) => `${BASES[scope]}${suffix}`);

/** 100% of the operations defined in the Network Watcher OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, operationId], index) => ({
  method,
  path: PATHS[index] ?? "",
  operationId,
}));

/**
 * Typed surface of the generated endpoint methods.
 *
 * The implementation half of this declaration is installed at construction
 * time from {@link OPS}, so the two can never drift apart.
 */
export interface NetworkWatcherMethods {
  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by subscription. */
  listAllNetworkWatchers(subscriptionId: string, options?: RequestOptions): Promise<NetworkWatcherListResult>;
  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers` - gets all network watchers by resource group. */
  listNetworkWatchers(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<NetworkWatcherListResult>;
  /** `DELETE .../networkWatchers/{networkWatcherName}` - deletes the specified network watcher. */
  deleteNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../networkWatchers/{networkWatcherName}` - gets the specified network watcher. */
  getNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  /** `PATCH .../networkWatchers/{networkWatcherName}` - updates network watcher tags. */
  updateNetworkWatcherTags(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  /** `PUT .../networkWatchers/{networkWatcherName}` - creates or updates a network watcher. */
  createOrUpdateNetworkWatcher(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NetworkWatcher,
    options?: RequestOptions
  ): Promise<NetworkWatcher>;
  /** `POST .../availableProvidersList` - lists available internet service providers for a region. */
  listAvailableProviders(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AvailableProvidersListParameters,
    options?: RequestOptions
  ): Promise<AvailableProvidersList>;
  /** `POST .../azureReachabilityReport` - gets the relative latency score for internet service providers. */
  getAzureReachabilityReport(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: AzureReachabilityReportParameters,
    options?: RequestOptions
  ): Promise<AzureReachabilityReport>;
  /** `POST .../configureFlowLog` - configures flow log on a specified resource. */
  setFlowLogConfiguration(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogInformation,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  /** `POST .../connectivityCheck` - verifies a direct TCP connection to an endpoint. */
  checkConnectivity(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: ConnectivityParameters,
    options?: RequestOptions
  ): Promise<ConnectivityInformation>;
  /** `POST .../ipFlowVerify` - verifies IP flow against the configured NSG rules. */
  verifyIpFlow(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: VerificationIPFlowParameters,
    options?: RequestOptions
  ): Promise<VerificationIPFlowResult>;
  /** `POST .../nextHop` - gets the next hop from the specified VM. */
  getNextHop(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: NextHopParameters,
    options?: RequestOptions
  ): Promise<NextHopResult>;
  /** `GET .../packetCaptures` - lists all packet capture sessions. */
  listPacketCaptures(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    options?: RequestOptions
  ): Promise<PacketCaptureListResult>;
  /** `DELETE .../packetCaptures/{packetCaptureName}` - deletes a packet capture session. */
  deletePacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET .../packetCaptures/{packetCaptureName}` - gets a packet capture session by name. */
  getPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<PacketCaptureResult>;
  /** `PUT .../packetCaptures/{packetCaptureName}` - creates and starts a packet capture. */
  createPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    body: PacketCapture,
    options?: RequestOptions
  ): Promise<PacketCaptureResult>;
  /** `POST .../packetCaptures/{packetCaptureName}/queryStatus` - queries the status of a packet capture. */
  getPacketCaptureStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<PacketCaptureQueryStatusResult>;
  /** `POST .../packetCaptures/{packetCaptureName}/stop` - stops a packet capture session. */
  stopPacketCapture(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    packetCaptureName: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `POST .../queryFlowLogStatus` - queries the status of flow log on a resource. */
  getFlowLogStatus(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: FlowLogStatusParameters,
    options?: RequestOptions
  ): Promise<FlowLogInformation>;
  /** `POST .../queryTroubleshootResult` - gets the last completed troubleshooting result. */
  getTroubleshootingResult(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: QueryTroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
  /** `POST .../securityGroupView` - gets configured and effective security group rules on a VM. */
  getVmSecurityRules(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: SecurityGroupViewParameters,
    options?: RequestOptions
  ): Promise<SecurityGroupViewResult>;
  /** `POST .../topology` - gets the current network topology by resource group. */
  getTopology(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TopologyParameters,
    options?: RequestOptions
  ): Promise<Topology>;
  /** `POST .../troubleshoot` - initiates troubleshooting on a specified resource. */
  getTroubleshooting(
    subscriptionId: string,
    resourceGroupName: string,
    networkWatcherName: string,
    body: TroubleshootingParameters,
    options?: RequestOptions
  ): Promise<TroubleshootingResult>;
}
