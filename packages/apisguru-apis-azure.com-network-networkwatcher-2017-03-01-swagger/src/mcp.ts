import { z } from "zod";
import { NetworkWatcherClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkWatcherName = z.string().min(1).describe("The name of the network watcher.");
const packetCaptureName = z.string().min(1).describe("The name of the packet capture session.");

const watcherScope = { subscriptionId, resourceGroupName, networkWatcherName };
const captureScope = { ...watcherScope, packetCaptureName };

const retentionPolicySchema = z
  .object({
    days: z.number().int().min(0).optional().describe("Number of days to retain flow log records."),
    enabled: z.boolean().optional().describe("Flag to enable/disable retention."),
  })
  .strict();

const flowLogPropertiesSchema = z
  .object({
    enabled: z.boolean().describe("Flag to enable/disable flow logging."),
    retentionPolicy: retentionPolicySchema.optional().describe("Parameters that define the retention policy."),
    storageId: z.string().min(1).describe("ID of the storage account used to store the flow log."),
  })
  .strict();

const flowLogInformationSchema = z
  .object({
    properties: flowLogPropertiesSchema.describe("Parameters that define the configuration of flow log."),
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow logging."),
  })
  .strict();

const flowLogStatusParametersSchema = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource where getting the flow logging status."),
  })
  .strict();

const connectivitySourceSchema = z
  .object({
    port: z.number().int().min(0).max(65535).optional().describe("The source port for the connectivity check."),
    resourceId: z.string().min(1).describe("The ID of the resource from which the check is initiated."),
  })
  .strict();

const connectivityDestinationSchema = z
  .object({
    address: z.string().min(1).optional().describe("The IP address or URI of the destination."),
    port: z.number().int().min(0).max(65535).optional().describe("Port on which connectivity is checked."),
    resourceId: z.string().min(1).optional().describe("The ID of the destination resource."),
  })
  .strict();

const connectivityParametersSchema = z
  .object({
    destination: connectivityDestinationSchema.describe("Parameters that define the destination of the connection."),
    source: connectivitySourceSchema.describe("Parameters that define the source of the connection."),
  })
  .strict();

const verificationIPFlowParametersSchema = z
  .object({
    direction: z.enum(["Inbound", "Outbound"]).describe("The direction of the packet as a 5-tuple."),
    localIPAddress: z.string().min(1).describe("The local IP address."),
    localPort: z.string().min(1).describe("The local port."),
    protocol: z.enum(["TCP", "UDP"]).describe("Protocol to be verified on."),
    remoteIPAddress: z.string().min(1).describe("The remote IP address."),
    remotePort: z.string().min(1).describe("The remote port."),
    targetNicResourceId: z.string().min(1).optional().describe("The NIC ID."),
    targetResourceId: z.string().min(1).describe("The ID of the target resource."),
  })
  .strict();

const nextHopParametersSchema = z
  .object({
    destinationIPAddress: z.string().min(1).describe("The destination IP address."),
    sourceIPAddress: z.string().min(1).describe("The source IP address."),
    targetNicResourceId: z.string().min(1).optional().describe("The NIC ID."),
    targetResourceId: z.string().min(1).describe("The resource identifier of the target resource."),
  })
  .strict();

const packetCaptureFilterSchema = z
  .object({
    localIPAddress: z.string().min(1).optional().describe("Local IP address to be filtered on."),
    localPort: z.string().min(1).optional().describe("Local port to be filtered on."),
    protocol: z.enum(["TCP", "UDP", "Any"]).optional().describe("Protocol to be filtered on."),
    remoteIPAddress: z.string().min(1).optional().describe("Remote IP address to be filtered on."),
    remotePort: z.string().min(1).optional().describe("Remote port to be filtered on."),
  })
  .strict();

const packetCaptureStorageLocationSchema = z
  .object({
    filePath: z.string().min(1).optional().describe("A valid local path on the targeting VM."),
    storageId: z.string().min(1).optional().describe("The ID of the storage account to save the capture."),
    storagePath: z.string().min(1).optional().describe("The URI of the storage path to save the capture."),
  })
  .strict();

const packetCaptureParametersSchema = z
  .object({
    bytesToCapturePerPacket: z.number().int().min(0).optional().describe("Bytes captured per packet."),
    filters: z.array(packetCaptureFilterSchema).optional().describe("Filters applied to the capture request."),
    storageLocation: packetCaptureStorageLocationSchema.describe("Describes the storage location."),
    target: z.string().min(1).describe("The ID of the targeted resource."),
    timeLimitInSeconds: z.number().int().min(0).optional().describe("Maximum duration of the capture session."),
    totalBytesPerSession: z.number().int().min(0).optional().describe("Maximum size of the capture output."),
  })
  .strict();

const packetCaptureSchema = z
  .object({
    properties: packetCaptureParametersSchema.describe("Parameters that define the create packet capture operation."),
  })
  .strict();

const troubleshootingPropertiesSchema = z
  .object({
    storageId: z.string().min(1).describe("The ID of the storage account to save the troubleshoot result."),
    storagePath: z.string().min(1).describe("The path to the blob to save the troubleshoot result in."),
  })
  .strict();

const troubleshootingParametersSchema = z
  .object({
    properties: troubleshootingPropertiesSchema.describe("Storage location provided for troubleshoot."),
    targetResourceId: z.string().min(1).describe("The target resource to troubleshoot."),
  })
  .strict();

const queryTroubleshootingParametersSchema = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource ID to query the troubleshooting result."),
  })
  .strict();

const securityGroupViewParametersSchema = z
  .object({
    targetResourceId: z.string().min(1).describe("ID of the target VM."),
  })
  .strict();

const topologyParametersSchema = z
  .object({
    targetResourceGroupName: z.string().min(1).describe("The name of the target resource group to perform topology on."),
  })
  .strict();

const networkWatcherSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional()
      .describe("The network watcher properties."),
  })
  .strict();

export const ListAllInput = z.object({ subscriptionId }).strict();
export const ListInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const DeleteInput = z.object(watcherScope).strict();
export const GetInput = z.object(watcherScope).strict();
export const CreateOrUpdateInput = z
  .object({ ...watcherScope, body: networkWatcherSchema.describe("Parameters that define the network watcher resource.") })
  .strict();
export const SetFlowLogConfigurationInput = z
  .object({ ...watcherScope, body: flowLogInformationSchema })
  .strict();
export const CheckConnectivityInput = z
  .object({ ...watcherScope, body: connectivityParametersSchema })
  .strict();
export const VerifyIPFlowInput = z
  .object({ ...watcherScope, body: verificationIPFlowParametersSchema })
  .strict();
export const GetNextHopInput = z
  .object({ ...watcherScope, body: nextHopParametersSchema })
  .strict();
export const ListPacketCapturesInput = z.object(watcherScope).strict();
export const DeletePacketCaptureInput = z.object(captureScope).strict();
export const GetPacketCaptureInput = z.object(captureScope).strict();
export const CreatePacketCaptureInput = z
  .object({ ...captureScope, body: packetCaptureSchema })
  .strict();
export const GetPacketCaptureStatusInput = z.object(captureScope).strict();
export const StopPacketCaptureInput = z.object(captureScope).strict();
export const GetFlowLogStatusInput = z
  .object({ ...watcherScope, body: flowLogStatusParametersSchema })
  .strict();
export const GetTroubleshootingResultInput = z
  .object({ ...watcherScope, body: queryTroubleshootingParametersSchema })
  .strict();
export const GetVMSecurityRulesInput = z
  .object({ ...watcherScope, body: securityGroupViewParametersSchema })
  .strict();
export const GetTopologyInput = z
  .object({ ...watcherScope, body: topologyParametersSchema })
  .strict();
export const GetTroubleshootingInput = z
  .object({ ...watcherScope, body: troubleshootingParametersSchema })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

interface ToolDefinition {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<unknown>;
  invoke: (client: NetworkWatcherClient, input: unknown) => Promise<unknown>;
}

const SUBSCRIPTION_WATCHERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const GROUP_WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${GROUP_WATCHERS}/{networkWatcherName}`;
const CAPTURE = `${WATCHER}/packetCaptures/{packetCaptureName}`;

const DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "network_watchers_list_all",
    description: "Gets all network watchers by subscription.",
    method: "GET",
    path: SUBSCRIPTION_WATCHERS,
    operationId: "NetworkWatchers_ListAll",
    inputSchema: ListAllInput,
    invoke: (client, input) => client.listAll(ListAllInput.parse(input)),
  },
  {
    name: "network_watchers_list",
    description: "Gets all network watchers by resource group.",
    method: "GET",
    path: GROUP_WATCHERS,
    operationId: "NetworkWatchers_List",
    inputSchema: ListInput,
    invoke: (client, input) => client.list(ListInput.parse(input)),
  },
  {
    name: "network_watchers_delete",
    description: "Deletes the specified network watcher resource.",
    method: "DELETE",
    path: WATCHER,
    operationId: "NetworkWatchers_Delete",
    inputSchema: DeleteInput,
    invoke: async (client, input) => {
      await client.delete(DeleteInput.parse(input));
      return { deleted: true };
    },
  },
  {
    name: "network_watchers_get",
    description: "Gets the specified network watcher by resource group.",
    method: "GET",
    path: WATCHER,
    operationId: "NetworkWatchers_Get",
    inputSchema: GetInput,
    invoke: (client, input) => client.get(GetInput.parse(input)),
  },
  {
    name: "network_watchers_create_or_update",
    description: "Creates or updates a network watcher in the specified resource group.",
    method: "PUT",
    path: WATCHER,
    operationId: "NetworkWatchers_CreateOrUpdate",
    inputSchema: CreateOrUpdateInput,
    invoke: (client, input) => client.createOrUpdate(CreateOrUpdateInput.parse(input)),
  },
  {
    name: "network_watchers_set_flow_log_configuration",
    description: "Configures flow log on a specified resource.",
    method: "POST",
    path: `${WATCHER}/configureFlowLog`,
    operationId: "NetworkWatchers_SetFlowLogConfiguration",
    inputSchema: SetFlowLogConfigurationInput,
    invoke: (client, input) => client.setFlowLogConfiguration(SetFlowLogConfigurationInput.parse(input)),
  },
  {
    name: "network_watchers_check_connectivity",
    description: "Verifies the possibility of establishing a direct TCP connection from a virtual machine.",
    method: "POST",
    path: `${WATCHER}/connectivityCheck`,
    operationId: "NetworkWatchers_CheckConnectivity",
    inputSchema: CheckConnectivityInput,
    invoke: (client, input) => client.checkConnectivity(CheckConnectivityInput.parse(input)),
  },
  {
    name: "network_watchers_verify_ip_flow",
    description: "Verifies IP flow from the specified VM given the currently configured NSG rules.",
    method: "POST",
    path: `${WATCHER}/ipFlowVerify`,
    operationId: "NetworkWatchers_VerifyIPFlow",
    inputSchema: VerifyIPFlowInput,
    invoke: (client, input) => client.verifyIPFlow(VerifyIPFlowInput.parse(input)),
  },
  {
    name: "network_watchers_get_next_hop",
    description: "Gets the next hop from the specified VM.",
    method: "POST",
    path: `${WATCHER}/nextHop`,
    operationId: "NetworkWatchers_GetNextHop",
    inputSchema: GetNextHopInput,
    invoke: (client, input) => client.getNextHop(GetNextHopInput.parse(input)),
  },
  {
    name: "packet_captures_list",
    description: "Lists all packet capture sessions within the specified resource group.",
    method: "GET",
    path: `${WATCHER}/packetCaptures`,
    operationId: "PacketCaptures_List",
    inputSchema: ListPacketCapturesInput,
    invoke: (client, input) => client.listPacketCaptures(ListPacketCapturesInput.parse(input)),
  },
  {
    name: "packet_captures_delete",
    description: "Deletes the specified packet capture session.",
    method: "DELETE",
    path: CAPTURE,
    operationId: "PacketCaptures_Delete",
    inputSchema: DeletePacketCaptureInput,
    invoke: async (client, input) => {
      await client.deletePacketCapture(DeletePacketCaptureInput.parse(input));
      return { deleted: true };
    },
  },
  {
    name: "packet_captures_get",
    description: "Gets a packet capture session by name.",
    method: "GET",
    path: CAPTURE,
    operationId: "PacketCaptures_Get",
    inputSchema: GetPacketCaptureInput,
    invoke: (client, input) => client.getPacketCapture(GetPacketCaptureInput.parse(input)),
  },
  {
    name: "packet_captures_create",
    description: "Creates and starts a packet capture on the specified VM.",
    method: "PUT",
    path: CAPTURE,
    operationId: "PacketCaptures_Create",
    inputSchema: CreatePacketCaptureInput,
    invoke: (client, input) => client.createPacketCapture(CreatePacketCaptureInput.parse(input)),
  },
  {
    name: "packet_captures_get_status",
    description: "Queries the status of a running packet capture session.",
    method: "POST",
    path: `${CAPTURE}/queryStatus`,
    operationId: "PacketCaptures_GetStatus",
    inputSchema: GetPacketCaptureStatusInput,
    invoke: (client, input) => client.getPacketCaptureStatus(GetPacketCaptureStatusInput.parse(input)),
  },
  {
    name: "packet_captures_stop",
    description: "Stops a specified packet capture session.",
    method: "POST",
    path: `${CAPTURE}/stop`,
    operationId: "PacketCaptures_Stop",
    inputSchema: StopPacketCaptureInput,
    invoke: async (client, input) => {
      await client.stopPacketCapture(StopPacketCaptureInput.parse(input));
      return { stopped: true };
    },
  },
  {
    name: "network_watchers_get_flow_log_status",
    description: "Queries status of flow log on a specified resource.",
    method: "POST",
    path: `${WATCHER}/queryFlowLogStatus`,
    operationId: "NetworkWatchers_GetFlowLogStatus",
    inputSchema: GetFlowLogStatusInput,
    invoke: (client, input) => client.getFlowLogStatus(GetFlowLogStatusInput.parse(input)),
  },
  {
    name: "network_watchers_get_troubleshooting_result",
    description: "Gets the last completed troubleshooting result on a specified resource.",
    method: "POST",
    path: `${WATCHER}/queryTroubleshootResult`,
    operationId: "NetworkWatchers_GetTroubleshootingResult",
    inputSchema: GetTroubleshootingResultInput,
    invoke: (client, input) => client.getTroubleshootingResult(GetTroubleshootingResultInput.parse(input)),
  },
  {
    name: "network_watchers_get_vm_security_rules",
    description: "Gets the configured and effective security group rules on the specified VM.",
    method: "POST",
    path: `${WATCHER}/securityGroupView`,
    operationId: "NetworkWatchers_GetVMSecurityRules",
    inputSchema: GetVMSecurityRulesInput,
    invoke: (client, input) => client.getVMSecurityRules(GetVMSecurityRulesInput.parse(input)),
  },
  {
    name: "network_watchers_get_topology",
    description: "Gets the current network topology by resource group.",
    method: "POST",
    path: `${WATCHER}/topology`,
    operationId: "NetworkWatchers_GetTopology",
    inputSchema: GetTopologyInput,
    invoke: (client, input) => client.getTopology(GetTopologyInput.parse(input)),
  },
  {
    name: "network_watchers_get_troubleshooting",
    description: "Initiates troubleshooting on a specified resource.",
    method: "POST",
    path: `${WATCHER}/troubleshoot`,
    operationId: "NetworkWatchers_GetTroubleshooting",
    inputSchema: GetTroubleshootingInput,
    invoke: (client, input) => client.getTroubleshooting(GetTroubleshootingInput.parse(input)),
  },
];

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new NetworkWatcherClient(options);
  return DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input: unknown): Promise<unknown> => definition.invoke(client, input),
  }));
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
