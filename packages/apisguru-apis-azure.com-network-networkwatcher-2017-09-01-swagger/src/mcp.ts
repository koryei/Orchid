import { z } from "zod";
import {
  ApiError,
  NetworkWatcherClient,
  type AvailableProvidersList,
  type AvailableProvidersListParameters,
  type AzureReachabilityReport,
  type AzureReachabilityReportParameters,
  type ConnectivityInformation,
  type ConnectivityParameters,
  type FlowLogInformation,
  type FlowLogStatusParameters,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type NextHopParameters,
  type NextHopResult,
  type PacketCapture,
  type PacketCaptureListResult,
  type PacketCaptureQueryStatusResult,
  type PacketCaptureResult,
  type QueryTroubleshootingParameters,
  type SecurityGroupViewParameters,
  type SecurityGroupViewResult,
  type TagsObject,
  type Topology,
  type TopologyParameters,
  type TroubleshootingParameters,
  type TroubleshootingResult,
  type VerificationIPFlowParameters,
  type VerificationIPFlowResult,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher resource.");
const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session.");

const watcherKeyShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  networkWatcherName: networkWatcherNameSchema,
};

const packetCaptureKeyShape = {
  ...watcherKeyShape,
  packetCaptureName: packetCaptureNameSchema,
};

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const networkWatcherSchema: z.ZodType<NetworkWatcher> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: z
      .object({
        provisioningState: z
          .enum(["Succeeded", "Updating", "Deleting", "Failed"])
          .optional()
          .describe("The provisioning state of the resource."),
      })
      .strict()
      .optional()
      .describe("The network watcher properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const availableProvidersListParametersSchema: z.ZodType<AvailableProvidersListParameters> = z
  .object({
    azureLocations: z.array(z.string()).optional().describe("A list of Azure regions."),
    city: z.string().optional().describe("The city or town for available providers list."),
    country: z.string().optional().describe("The country for available providers list."),
    state: z.string().optional().describe("The state for available providers list."),
  })
  .strict();

const azureReachabilityReportLocationSchema = z
  .object({
    city: z.string().optional().describe("The name of the city or town."),
    country: z.string().min(1).describe("The name of the country."),
    state: z.string().optional().describe("The name of the state."),
  })
  .strict();

const azureReachabilityReportParametersSchema: z.ZodType<AzureReachabilityReportParameters> = z
  .object({
    azureLocations: z.array(z.string()).optional().describe("Optional Azure regions to scope the query to."),
    endTime: z.string().min(1).describe("The end time for the Azure reachability report (date-time)."),
    providerLocation: azureReachabilityReportLocationSchema.describe("Geographic location of the provider."),
    providers: z.array(z.string()).optional().describe("List of Internet service providers."),
    startTime: z.string().min(1).describe("The start time for the Azure reachability report (date-time)."),
  })
  .strict();

const retentionPolicySchema = z
  .object({
    days: z.number().int().optional().describe("Number of days to retain flow log records."),
    enabled: z.boolean().optional().describe("Flag to enable/disable retention."),
  })
  .strict();

const flowLogPropertiesSchema = z
  .object({
    enabled: z.boolean().describe("Flag to enable/disable flow logging."),
    retentionPolicy: retentionPolicySchema.optional().describe("Parameters that define the retention policy."),
    storageId: z.string().min(1).describe("ID of the storage account which is used to store the flow log."),
  })
  .strict();

const flowLogInformationSchema: z.ZodType<FlowLogInformation> = z
  .object({
    properties: flowLogPropertiesSchema.describe("Parameters that define the configuration of flow log."),
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow logging."),
  })
  .strict();

const flowLogStatusParametersSchema: z.ZodType<FlowLogStatusParameters> = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource where getting the flow logging status."),
  })
  .strict();

const connectivitySourceSchema = z
  .object({
    port: z.number().int().optional().describe("The source port from which a connectivity check will be performed."),
    resourceId: z.string().min(1).describe("The ID of the resource from which a connectivity check will be initiated."),
  })
  .strict();

const connectivityDestinationSchema = z
  .object({
    address: z.string().optional().describe("The IP address or URI the connection attempt targets."),
    port: z.number().int().optional().describe("Port on which check connectivity will be performed."),
    resourceId: z.string().optional().describe("The ID of the resource to which a connection attempt will be made."),
  })
  .strict();

const connectivityParametersSchema: z.ZodType<ConnectivityParameters> = z
  .object({
    destination: connectivityDestinationSchema.describe("Parameters that define destination of connection."),
    source: connectivitySourceSchema.describe("Parameters that define the source of the connection."),
  })
  .strict();

const verificationIpFlowParametersSchema: z.ZodType<VerificationIPFlowParameters> = z
  .object({
    direction: z.enum(["Inbound", "Outbound"]).describe("The direction of the packet represented as a 5-tuple."),
    localIPAddress: z.string().min(1).describe("The local IP address (IPv4)."),
    localPort: z.string().min(1).describe("The local port, a single integer in the range (0-65535) or *."),
    protocol: z.enum(["TCP", "UDP"]).describe("Protocol to be verified on."),
    remoteIPAddress: z.string().min(1).describe("The remote IP address (IPv4)."),
    remotePort: z.string().min(1).describe("The remote port, a single integer in the range (0-65535) or *."),
    targetNicResourceId: z.string().optional().describe("The NIC ID."),
    targetResourceId: z.string().min(1).describe("The ID of the target resource to perform next-hop on."),
  })
  .strict();

const nextHopParametersSchema: z.ZodType<NextHopParameters> = z
  .object({
    destinationIPAddress: z.string().min(1).describe("The destination IP address."),
    sourceIPAddress: z.string().min(1).describe("The source IP address."),
    targetNicResourceId: z.string().optional().describe("The NIC ID."),
    targetResourceId: z.string().min(1).describe("The resource identifier of the target resource."),
  })
  .strict();

const packetCaptureFilterSchema = z
  .object({
    localIPAddress: z.string().optional().describe("Local IP Address to be filtered on."),
    localPort: z.string().optional().describe("Local port to be filtered on."),
    protocol: z.enum(["TCP", "UDP", "Any"]).optional().describe("Protocol to be filtered on."),
    remoteIPAddress: z.string().optional().describe("Remote IP Address to be filtered on."),
    remotePort: z.string().optional().describe("Remote port to be filtered on."),
  })
  .strict();

const packetCaptureStorageLocationSchema = z
  .object({
    filePath: z.string().optional().describe("A valid local path on the targeting VM."),
    storageId: z.string().optional().describe("The ID of the storage account to save the capture."),
    storagePath: z.string().optional().describe("The URI of the storage path to save the packet capture."),
  })
  .strict();

const packetCaptureParametersSchema = z
  .object({
    bytesToCapturePerPacket: z.number().int().optional().describe("Number of bytes captured per packet."),
    filters: z.array(packetCaptureFilterSchema).optional().describe("Filters applied to the capture."),
    storageLocation: packetCaptureStorageLocationSchema.describe("Describes the storage location."),
    target: z.string().min(1).describe("The ID of the targeted resource, only VM is currently supported."),
    timeLimitInSeconds: z.number().int().optional().describe("Maximum duration of the capture session in seconds."),
    totalBytesPerSession: z.number().int().optional().describe("Maximum size of the capture output."),
  })
  .strict();

const packetCaptureSchema: z.ZodType<PacketCapture> = z
  .object({ properties: packetCaptureParametersSchema.describe("Packet capture parameters.") })
  .strict();

const queryTroubleshootingParametersSchema: z.ZodType<QueryTroubleshootingParameters> = z
  .object({ targetResourceId: z.string().min(1).describe("The target resource ID to query the troubleshooting result.") })
  .strict();

const securityGroupViewParametersSchema: z.ZodType<SecurityGroupViewParameters> = z
  .object({ targetResourceId: z.string().min(1).describe("ID of the target VM.") })
  .strict();

const topologyParametersSchema: z.ZodType<TopologyParameters> = z
  .object({ targetResourceGroupName: z.string().min(1).describe("The name of the target resource group.") })
  .strict();

const troubleshootingParametersSchema: z.ZodType<TroubleshootingParameters> = z
  .object({
    properties: z
      .object({
        storageId: z.string().min(1).describe("The ID for the storage account to save the troubleshoot result."),
        storagePath: z.string().min(1).describe("The path to the blob to save the troubleshoot result in."),
      })
      .strict()
      .describe("Storage location provided for troubleshoot."),
    targetResourceId: z.string().min(1).describe("The target resource to troubleshoot."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const watcherKeySchema = z.object(watcherKeyShape).strict();
const watcherKeyWithBodySchema = <Body extends z.ZodTypeAny,>(name: string, body: Body) =>
  z.object({ ...watcherKeyShape, body }).strict().describe(name);
const packetCaptureKeySchema = z.object(packetCaptureKeyShape).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const WATCHER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<NetworkWatcherListResult> => client.listAllNetworkWatchers(parsed.subscriptionId)
        ),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict(),
      handler: (input) => {
        const schema = z
          .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
          .strict();
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkWatcherListResult> =>
            client.listNetworkWatchers(parsed.subscriptionId, parsed.resourceGroupName)
        );
      },
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherKeySchema,
      handler: (input) =>
        run(watcherKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkWatcher(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName);
          return null;
        }),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherKeySchema,
      handler: (input) =>
        run(
          watcherKeySchema,
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.getNetworkWatcher(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName)
        ),
    },
    {
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherKeyWithBodySchema("Tags object for patch operations.", tagsObjectSchema),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema("Tags object for patch operations.", tagsObjectSchema);
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.updateNetworkWatcherTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherKeyWithBodySchema("Parameters that define the network watcher resource.", networkWatcherSchema),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema("Parameters that define the network watcher resource.", networkWatcherSchema);
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.createOrUpdateNetworkWatcher(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHER_BASE}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that scope the list of available providers.",
        availableProvidersListParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that scope the list of available providers.",
          availableProvidersListParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<AvailableProvidersList> =>
            client.listAvailableProviders(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_get_azure_reachability_report",
      description: "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: `${WATCHER_BASE}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that determine Azure reachability report configuration.",
        azureReachabilityReportParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that determine Azure reachability report configuration.",
          azureReachabilityReportParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<AzureReachabilityReport> =>
            client.getAzureReachabilityReport(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherKeyWithBodySchema("Parameters that define the configuration of flow log.", flowLogInformationSchema),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema("Parameters that define the configuration of flow log.", flowLogInformationSchema);
        return run(
          schema,
          input,
          async (parsed): Promise<FlowLogInformation> =>
            client.setFlowLogConfiguration(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_check_connectivity",
      description: "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHER_BASE}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that determine how the connectivity check will be performed.",
        connectivityParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that determine how the connectivity check will be performed.",
          connectivityParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<ConnectivityInformation> =>
            client.checkConnectivity(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verifies IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHER_BASE}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that define the IP flow to be verified.",
        verificationIpFlowParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that define the IP flow to be verified.",
          verificationIpFlowParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<VerificationIPFlowResult> =>
            client.verifyIpFlow(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHER_BASE}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that define the source and destination endpoint.",
        nextHopParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that define the source and destination endpoint.",
          nextHopParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<NextHopResult> =>
            client.getNextHop(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName, parsed.body)
        );
      },
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHER_BASE}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: watcherKeySchema,
      handler: (input) =>
        run(
          watcherKeySchema,
          input,
          async (parsed): Promise<PacketCaptureListResult> =>
            client.listPacketCaptures(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName)
        ),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: `${WATCHER_BASE}/packetCaptures/{packetCaptureName}`,
      operationId: "PacketCaptures_Delete",
      inputSchema: packetCaptureKeySchema,
      handler: (input) =>
        run(packetCaptureKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePacketCapture(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.packetCaptureName
          );
          return null;
        }),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: `${WATCHER_BASE}/packetCaptures/{packetCaptureName}`,
      operationId: "PacketCaptures_Get",
      inputSchema: packetCaptureKeySchema,
      handler: (input) =>
        run(
          packetCaptureKeySchema,
          input,
          async (parsed): Promise<PacketCaptureResult> =>
            client.getPacketCapture(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            )
        ),
    },
    {
      name: "packet_captures_create",
      description: "Creates and starts a packet capture on the specified VM.",
      method: "PUT",
      path: `${WATCHER_BASE}/packetCaptures/{packetCaptureName}`,
      operationId: "PacketCaptures_Create",
      inputSchema: z.object({ ...packetCaptureKeyShape, body: packetCaptureSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...packetCaptureKeyShape, body: packetCaptureSchema }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<PacketCaptureResult> =>
            client.createPacketCapture(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName,
              parsed.body
            )
        );
      },
    },
    {
      name: "packet_captures_get_status",
      description: "Queries the status of a running packet capture session.",
      method: "POST",
      path: `${WATCHER_BASE}/packetCaptures/{packetCaptureName}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: packetCaptureKeySchema,
      handler: (input) =>
        run(
          packetCaptureKeySchema,
          input,
          async (parsed): Promise<PacketCaptureQueryStatusResult> =>
            client.getPacketCaptureStatus(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            )
        ),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${WATCHER_BASE}/packetCaptures/{packetCaptureName}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: packetCaptureKeySchema,
      handler: (input) =>
        run(packetCaptureKeySchema, input, async (parsed): Promise<null> => {
          await client.stopPacketCapture(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.packetCaptureName
          );
          return null;
        }),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that define a resource to query flow log status.",
        flowLogStatusParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that define a resource to query flow log status.",
          flowLogStatusParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<FlowLogInformation> =>
            client.getFlowLogStatus(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that define the resource to query the troubleshooting result.",
        queryTroubleshootingParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that define the resource to query the troubleshooting result.",
          queryTroubleshootingParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<TroubleshootingResult> =>
            client.getTroubleshootingResult(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHER_BASE}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that define the VM to check security groups for.",
        securityGroupViewParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that define the VM to check security groups for.",
          securityGroupViewParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<SecurityGroupViewResult> =>
            client.getVmSecurityRules(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHER_BASE}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that define the representation of topology.",
        topologyParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that define the representation of topology.",
          topologyParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<Topology> =>
            client.getTopology(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherKeyWithBodySchema(
        "Parameters that define the resource to troubleshoot.",
        troubleshootingParametersSchema
      ),
      handler: (input) => {
        const schema = watcherKeyWithBodySchema(
          "Parameters that define the resource to troubleshoot.",
          troubleshootingParametersSchema
        );
        return run(
          schema,
          input,
          async (parsed): Promise<TroubleshootingResult> =>
            client.getTroubleshooting(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkWatcherClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkWatcherClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkWatcherClient());
