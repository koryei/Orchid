import { z } from "zod";
import {
  NetworkWatcherClient,
  type ClientOptions,
  type ConnectionMonitor,
  type FlowLogInformation,
  type JsonObject,
  type NetworkWatcher,
  type PacketCapture,
  type TagsObject,
} from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkWatcherName = z.string().min(1).describe("The name of the network watcher resource.");
const connectionMonitorName = z.string().min(1).describe("The name of the connection monitor.");
const packetCaptureName = z.string().min(1).describe("The name of the packet capture session.");

const watcherScope = { subscriptionId, resourceGroupName, networkWatcherName };
const connectionMonitorScope = { ...watcherScope, connectionMonitorName };
const packetCaptureScope = { ...watcherScope, packetCaptureName };

const jsonObject = z.record(z.string(), z.unknown()).describe("JSON request payload for this operation.");
const tagsObject = z
  .object({ tags: z.record(z.string(), z.string()).optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");

export const NetworkWatchersListAllInput = z.object({ subscriptionId }).strict();
export const NetworkWatchersListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const NetworkWatchersDeleteInput = z.object(watcherScope).strict();
export const NetworkWatchersGetInput = z.object(watcherScope).strict();
export const NetworkWatchersUpdateTagsInput = z.object({ ...watcherScope, body: tagsObject }).strict();
export const NetworkWatchersCreateOrUpdateInput = z
  .object({ ...watcherScope, body: z.record(z.string(), z.unknown()).describe("The network watcher resource.") })
  .strict();
export const NetworkWatchersListAvailableProvidersInput = z.object({ ...watcherScope, body: jsonObject }).strict();
export const NetworkWatchersGetAzureReachabilityReportInput = z
  .object({ ...watcherScope, body: jsonObject })
  .strict();
export const NetworkWatchersSetFlowLogConfigurationInput = z
  .object({ ...watcherScope, body: jsonObject })
  .strict();
export const ConnectionMonitorsListInput = z.object(watcherScope).strict();
export const ConnectionMonitorsDeleteInput = z.object(connectionMonitorScope).strict();
export const ConnectionMonitorsGetInput = z.object(connectionMonitorScope).strict();
export const ConnectionMonitorsCreateOrUpdateInput = z
  .object({
    ...connectionMonitorScope,
    body: z
      .object({
        location: z.string().optional(),
        tags: z.record(z.string(), z.string()).optional(),
        properties: z.record(z.string(), z.unknown()),
      })
      .describe("Parameters that define the connection monitor."),
  })
  .strict();
export const ConnectionMonitorsQueryInput = z.object(connectionMonitorScope).strict();
export const ConnectionMonitorsStartInput = z.object(connectionMonitorScope).strict();
export const ConnectionMonitorsStopInput = z.object(connectionMonitorScope).strict();
export const NetworkWatchersCheckConnectivityInput = z.object({ ...watcherScope, body: jsonObject }).strict();
export const NetworkWatchersVerifyIPFlowInput = z.object({ ...watcherScope, body: jsonObject }).strict();
export const NetworkWatchersGetNetworkConfigurationDiagnosticInput = z
  .object({ ...watcherScope, body: jsonObject })
  .strict();
export const NetworkWatchersGetNextHopInput = z.object({ ...watcherScope, body: jsonObject }).strict();
export const PacketCapturesListInput = z.object(watcherScope).strict();
export const PacketCapturesDeleteInput = z.object(packetCaptureScope).strict();
export const PacketCapturesGetInput = z.object(packetCaptureScope).strict();
export const PacketCapturesCreateInput = z
  .object({
    ...packetCaptureScope,
    body: z
      .object({ properties: z.record(z.string(), z.unknown()) })
      .describe("Parameters that define the create packet capture operation."),
  })
  .strict();
export const PacketCapturesGetStatusInput = z.object(packetCaptureScope).strict();
export const PacketCapturesStopInput = z.object(packetCaptureScope).strict();
export const NetworkWatchersGetFlowLogStatusInput = z.object({ ...watcherScope, body: jsonObject }).strict();
export const NetworkWatchersGetTroubleshootingResultInput = z
  .object({ ...watcherScope, body: jsonObject })
  .strict();
export const NetworkWatchersGetVMSecurityRulesInput = z.object({ ...watcherScope, body: jsonObject }).strict();
export const NetworkWatchersGetTopologyInput = z.object({ ...watcherScope, body: jsonObject }).strict();
export const NetworkWatchersGetTroubleshootingInput = z.object({ ...watcherScope, body: jsonObject }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const WATCHER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CONNECTION_MONITOR_PATH = `${WATCHER_PATH}/connectionMonitors/{connectionMonitorName}`;
const PACKET_CAPTURE_PATH = `${WATCHER_PATH}/packetCaptures/{packetCaptureName}`;

function tool<TInput, TOutput>(entry: McpTool<TInput, TOutput>): McpTool<unknown, unknown> {
  return entry as McpTool<unknown, unknown>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkWatcherClient(options);
  const accepted = async (action: () => Promise<void>): Promise<{ accepted: boolean }> => {
    await action();
    return { accepted: true };
  };

  return [
    tool({
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: NetworkWatchersListAllInput,
      handler: (input) => client.listAllNetworkWatchers(NetworkWatchersListAllInput.parse(input)),
    }),
    tool({
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: NetworkWatchersListInput,
      handler: (input) => client.listNetworkWatchers(NetworkWatchersListInput.parse(input)),
    }),
    tool({
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_Delete",
      inputSchema: NetworkWatchersDeleteInput,
      handler: (input) => accepted(() => client.deleteNetworkWatcher(NetworkWatchersDeleteInput.parse(input))),
    }),
    tool({
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_Get",
      inputSchema: NetworkWatchersGetInput,
      handler: (input) => client.getNetworkWatcher(NetworkWatchersGetInput.parse(input)),
    }),
    tool({
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: NetworkWatchersUpdateTagsInput,
      handler: (input) => {
        const parsed = NetworkWatchersUpdateTagsInput.parse(input);
        const body: TagsObject = parsed.body;
        return client.updateNetworkWatcherTags({ ...parsed, body });
      },
    }),
    tool({
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: NetworkWatchersCreateOrUpdateInput,
      handler: (input) => {
        const parsed = NetworkWatchersCreateOrUpdateInput.parse(input);
        const body = parsed.body as NetworkWatcher;
        return client.createOrUpdateNetworkWatcher({ ...parsed, body });
      },
    }),
    tool({
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHER_PATH}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: NetworkWatchersListAvailableProvidersInput,
      handler: (input) => {
        const parsed = NetworkWatchersListAvailableProvidersInput.parse(input);
        return client.listAvailableProviders({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_get_azure_reachability_report",
      description:
        "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: `${WATCHER_PATH}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: NetworkWatchersGetAzureReachabilityReportInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetAzureReachabilityReportInput.parse(input);
        return client.getAzureReachabilityReport({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: NetworkWatchersSetFlowLogConfigurationInput,
      handler: (input) => {
        const parsed = NetworkWatchersSetFlowLogConfigurationInput.parse(input);
        const body = parsed.body as unknown as FlowLogInformation;
        return client.setFlowLogConfiguration({ ...parsed, body });
      },
    }),
    tool({
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: `${WATCHER_PATH}/connectionMonitors`,
      operationId: "ConnectionMonitors_List",
      inputSchema: ConnectionMonitorsListInput,
      handler: (input) => client.listConnectionMonitors(ConnectionMonitorsListInput.parse(input)),
    }),
    tool({
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: CONNECTION_MONITOR_PATH,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: ConnectionMonitorsDeleteInput,
      handler: (input) => accepted(() => client.deleteConnectionMonitor(ConnectionMonitorsDeleteInput.parse(input))),
    }),
    tool({
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: CONNECTION_MONITOR_PATH,
      operationId: "ConnectionMonitors_Get",
      inputSchema: ConnectionMonitorsGetInput,
      handler: (input) => client.getConnectionMonitor(ConnectionMonitorsGetInput.parse(input)),
    }),
    tool({
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: CONNECTION_MONITOR_PATH,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: ConnectionMonitorsCreateOrUpdateInput,
      handler: (input) => {
        const parsed = ConnectionMonitorsCreateOrUpdateInput.parse(input);
        const body = parsed.body as ConnectionMonitor;
        return client.createOrUpdateConnectionMonitor({ ...parsed, body });
      },
    }),
    tool({
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: `${CONNECTION_MONITOR_PATH}/query`,
      operationId: "ConnectionMonitors_Query",
      inputSchema: ConnectionMonitorsQueryInput,
      handler: (input) => client.queryConnectionMonitor(ConnectionMonitorsQueryInput.parse(input)),
    }),
    tool({
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: `${CONNECTION_MONITOR_PATH}/start`,
      operationId: "ConnectionMonitors_Start",
      inputSchema: ConnectionMonitorsStartInput,
      handler: (input) => accepted(() => client.startConnectionMonitor(ConnectionMonitorsStartInput.parse(input))),
    }),
    tool({
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: `${CONNECTION_MONITOR_PATH}/stop`,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: ConnectionMonitorsStopInput,
      handler: (input) => accepted(() => client.stopConnectionMonitor(ConnectionMonitorsStopInput.parse(input))),
    }),
    tool({
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHER_PATH}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: NetworkWatchersCheckConnectivityInput,
      handler: (input) => {
        const parsed = NetworkWatchersCheckConnectivityInput.parse(input);
        return client.checkConnectivity({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHER_PATH}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: NetworkWatchersVerifyIPFlowInput,
      handler: (input) => {
        const parsed = NetworkWatchersVerifyIPFlowInput.parse(input);
        return client.verifyIpFlow({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_get_network_configuration_diagnostic",
      description: "Get network configuration diagnostic.",
      method: "POST",
      path: `${WATCHER_PATH}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: NetworkWatchersGetNetworkConfigurationDiagnosticInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetNetworkConfigurationDiagnosticInput.parse(input);
        return client.getNetworkConfigurationDiagnostic({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHER_PATH}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: NetworkWatchersGetNextHopInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetNextHopInput.parse(input);
        return client.getNextHop({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHER_PATH}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: PacketCapturesListInput,
      handler: (input) => client.listPacketCaptures(PacketCapturesListInput.parse(input)),
    }),
    tool({
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: PACKET_CAPTURE_PATH,
      operationId: "PacketCaptures_Delete",
      inputSchema: PacketCapturesDeleteInput,
      handler: (input) => accepted(() => client.deletePacketCapture(PacketCapturesDeleteInput.parse(input))),
    }),
    tool({
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: PACKET_CAPTURE_PATH,
      operationId: "PacketCaptures_Get",
      inputSchema: PacketCapturesGetInput,
      handler: (input) => client.getPacketCapture(PacketCapturesGetInput.parse(input)),
    }),
    tool({
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: PACKET_CAPTURE_PATH,
      operationId: "PacketCaptures_Create",
      inputSchema: PacketCapturesCreateInput,
      handler: (input) => {
        const parsed = PacketCapturesCreateInput.parse(input);
        const body = parsed.body as unknown as PacketCapture;
        return client.createPacketCapture({ ...parsed, body });
      },
    }),
    tool({
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${PACKET_CAPTURE_PATH}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: PacketCapturesGetStatusInput,
      handler: (input) => client.getPacketCaptureStatus(PacketCapturesGetStatusInput.parse(input)),
    }),
    tool({
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${PACKET_CAPTURE_PATH}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: PacketCapturesStopInput,
      handler: (input) => accepted(() => client.stopPacketCapture(PacketCapturesStopInput.parse(input))),
    }),
    tool({
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: NetworkWatchersGetFlowLogStatusInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetFlowLogStatusInput.parse(input);
        return client.getFlowLogStatus({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: NetworkWatchersGetTroubleshootingResultInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetTroubleshootingResultInput.parse(input);
        return client.getTroubleshootingResult({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHER_PATH}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: NetworkWatchersGetVMSecurityRulesInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetVMSecurityRulesInput.parse(input);
        return client.getVmSecurityRules({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHER_PATH}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: NetworkWatchersGetTopologyInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetTopologyInput.parse(input);
        return client.getTopology({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
    tool({
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: NetworkWatchersGetTroubleshootingInput,
      handler: (input) => {
        const parsed = NetworkWatchersGetTroubleshootingInput.parse(input);
        return client.getTroubleshooting({ ...parsed, body: parsed.body as JsonObject });
      },
    }),
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
