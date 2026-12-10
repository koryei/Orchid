import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableProvidersList,
  type AzureReachabilityReport,
  type ConnectionMonitor,
  type ConnectionMonitorListResult,
  type ConnectionMonitorQueryResult,
  type ConnectionMonitorResult,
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
import { API_PATHS } from "./paths";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-11-01");

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupName = z.string().min(1).describe("The name of the resource group");

const networkWatcherName = z.string().min(1).describe("The name of the network watcher");

const connectionMonitorName = z.string().min(1).describe("The name of the connection monitor");

const packetCaptureName = z.string().min(1).describe("The name of the packet capture session");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const watcherPathShape = { subscriptionId, resourceGroupName, networkWatcherName, apiVersion };
const connectionMonitorPathShape = { ...watcherPathShape, connectionMonitorName };
const packetCapturePathShape = { ...watcherPathShape, packetCaptureName };

const tagsBodySchema: z.ZodType<TagsObject> = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Parameters supplied to update network watcher tags");

const networkWatcherBodySchema: z.ZodType<NetworkWatcher> = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters that define the network watcher resource");

const availableProvidersListParametersSchema: z.ZodType<{
  azureLocations?: readonly string[];
  country?: string;
  state?: string;
  city?: string;
}> = z
  .object({
    azureLocations: z.array(z.string()).optional().describe("A list of Azure regions"),
    country: z.string().optional().describe("The country for available providers list"),
    state: z.string().optional().describe("The state for available providers list"),
    city: z.string().optional().describe("The city or town for available providers list"),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const reachabilityLocationSchema = z
  .object({
    country: z.string().min(1).describe("The name of the country"),
    state: z.string().optional().describe("The name of the state"),
    city: z.string().optional().describe("The name of the city or town"),
  })
  .strict()
  .describe("Parameters that define a geographic location");

const azureReachabilityReportParametersSchema: z.ZodType<{
  providerLocation: { country: string; state?: string; city?: string };
  startTime: string;
  endTime: string;
  azureLocations?: readonly string[];
  providers?: readonly string[];
}> = z
  .object({
    providerLocation: reachabilityLocationSchema,
    startTime: z.string().min(1).describe("The start time for the Azure reachability report"),
    endTime: z.string().min(1).describe("The end time for the Azure reachability report"),
    azureLocations: z.array(z.string()).optional().describe("Optional Azure regions to scope the query to"),
    providers: z.array(z.string()).optional().describe("List of Internet service providers"),
  })
  .strict()
  .describe("Geographic and time constraints for Azure reachability report");

const retentionPolicySchema = z
  .object({
    days: z.number().int().optional().describe("Number of days to retain flow log records"),
    enabled: z.boolean().optional().describe("Flag to enable/disable retention"),
  })
  .strict();

const flowLogPropertiesSchema = z
  .object({
    storageId: z.string().min(1).describe("ID of the storage account which is used to store the flow log"),
    enabled: z.boolean().describe("Flag to enable/disable flow logging"),
    retentionPolicy: retentionPolicySchema.optional(),
  })
  .strict();

const flowLogInformationSchema: z.ZodType<FlowLogInformation> = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow logging"),
    properties: flowLogPropertiesSchema,
  })
  .strict()
  .describe("Parameters that define the configuration of flow log");

const flowLogStatusParametersSchema: z.ZodType<FlowLogStatusParameters> = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource where getting the flow logging status"),
  })
  .strict()
  .describe("Parameters that define a resource to query flow log status");

const connectionMonitorSourceSchema = z
  .object({
    resourceId: z.string().min(1).describe("The ID of the resource used as the source by connection monitor"),
    port: z.number().int().optional().describe("The source port used by connection monitor"),
  })
  .strict();

const connectionMonitorDestinationSchema = z
  .object({
    resourceId: z.string().optional().describe("The ID of the resource used as the destination"),
    address: z.string().optional().describe("Address of the connection monitor destination"),
    port: z.number().int().optional().describe("The destination port used by connection monitor"),
  })
  .strict();

const connectionMonitorBodySchema: z.ZodType<ConnectionMonitor> = z
  .object({
    location: z.string().optional().describe("Connection monitor location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        source: connectionMonitorSourceSchema,
        destination: connectionMonitorDestinationSchema,
        autoStart: z.boolean().optional().describe("Start automatically once created"),
        monitoringIntervalInSeconds: z.number().int().optional().describe("Monitoring interval in seconds"),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the operation to create a connection monitor");

const connectivityParametersSchema: z.ZodType<ConnectivityParameters> = z
  .object({
    source: z
      .object({
        resourceId: z.string().min(1).describe("The ID of the resource from which a check will be initiated"),
        port: z.number().int().optional().describe("The source port from which a check will be performed"),
      })
      .strict(),
    destination: z
      .object({
        resourceId: z.string().optional(),
        address: z.string().optional().describe("The IP address or URI of the destination"),
        port: z.number().int().optional().describe("Port on which check connectivity will be performed"),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const verificationIPFlowParametersSchema: z.ZodType<VerificationIPFlowParameters> = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the target resource to perform next-hop on"),
    direction: z.enum(["Inbound", "Outbound"]).describe("The direction of the packet represented as a 5-tuple"),
    protocol: z.enum(["TCP", "UDP"]).describe("Protocol to be verified on"),
    localPort: z.string().min(1).describe("The local port"),
    remotePort: z.string().min(1).describe("The remote port"),
    localIPAddress: z.string().min(1).describe("The local IP address"),
    remoteIPAddress: z.string().min(1).describe("The remote IP address"),
    targetNicResourceId: z.string().optional().describe("The NIC ID"),
  })
  .strict()
  .describe("Parameters that define the IP flow to be verified");

const nextHopParametersSchema: z.ZodType<NextHopParameters> = z
  .object({
    targetResourceId: z.string().min(1).describe("The resource identifier of the target resource"),
    sourceIPAddress: z.string().min(1).describe("The source IP address"),
    destinationIPAddress: z.string().min(1).describe("The destination IP address"),
    targetNicResourceId: z.string().optional().describe("The NIC ID"),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const packetCaptureBodySchema: z.ZodType<PacketCapture> = z
  .object({
    properties: z
      .object({
        target: z.string().min(1).describe("The ID of the targeted resource, only VM is currently supported"),
        storageLocation: z
          .object({
            storageId: z.string().optional().describe("The ID of the storage account to save the capture"),
            storagePath: z.string().optional().describe("The URI of the storage path to save the capture"),
            filePath: z.string().optional().describe("A valid local path on the targeting VM"),
          })
          .strict(),
        bytesToCapturePerPacket: z.number().int().optional().describe("Bytes captured per packet"),
        totalBytesPerSession: z.number().int().optional().describe("Maximum size of the capture output"),
        timeLimitInSeconds: z.number().int().optional().describe("Maximum duration of the capture session"),
        filters: z
          .array(
            z
              .object({
                protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
                localIPAddress: z.string().optional(),
                remoteIPAddress: z.string().optional(),
                localPort: z.string().optional(),
                remotePort: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the create packet capture operation");

const queryTroubleshootingParametersSchema: z.ZodType<QueryTroubleshootingParameters> = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource ID to query the troubleshooting result"),
  })
  .strict();

const securityGroupViewParametersSchema: z.ZodType<SecurityGroupViewParameters> = z
  .object({ targetResourceId: z.string().min(1).describe("ID of the target VM") })
  .strict();

const topologyParametersSchema: z.ZodType<TopologyParameters> = z
  .object({
    targetResourceGroupName: z.string().optional().describe("The name of the target resource group"),
    targetVirtualNetwork: subResourceSchema.optional(),
    targetSubnet: subResourceSchema.optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

const troubleshootingParametersSchema: z.ZodType<TroubleshootingParameters> = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource to troubleshoot"),
    properties: z
      .object({
        storageId: z.string().min(1).describe("The ID for the storage account to save the troubleshoot result"),
        storagePath: z.string().min(1).describe("The path to the blob to save the troubleshoot result in"),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the resource to troubleshoot");

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny, Out> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<Out>;
}

function defineTool<Schema extends z.ZodTypeAny, Out>(
  definition: ToolDefinition<Schema, Out>
): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input: unknown) => run(definition.inputSchema, input, definition.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: API_PATHS.watchersBySubscription,
      operationId: "NetworkWatchers_ListAll",
      inputSchema: z.object({ subscriptionId, apiVersion }).strict(),
      execute: async (parsed): Promise<NetworkWatcherListResult> =>
        client.networkWatchersListAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }),
    }),
    defineTool({
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: API_PATHS.watchersByResourceGroup,
      operationId: "NetworkWatchers_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName, apiVersion }).strict(),
      execute: async (parsed): Promise<NetworkWatcherListResult> =>
        client.networkWatchersList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: API_PATHS.watcher,
      operationId: "NetworkWatchers_Delete",
      inputSchema: z.object(watcherPathShape).strict(),
      execute: async (parsed): Promise<void> =>
        client.networkWatchersDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: API_PATHS.watcher,
      operationId: "NetworkWatchers_Get",
      inputSchema: z.object(watcherPathShape).strict(),
      execute: async (parsed): Promise<NetworkWatcher> =>
        client.networkWatchersGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: API_PATHS.watcher,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: z.object({ ...watcherPathShape, body: tagsBodySchema }).strict(),
      execute: async (parsed): Promise<NetworkWatcher> =>
        client.networkWatchersUpdateTags(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: API_PATHS.watcher,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: z.object({ ...watcherPathShape, body: networkWatcherBodySchema }).strict(),
      execute: async (parsed): Promise<NetworkWatcher> =>
        client.networkWatchersCreateOrUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: API_PATHS.availableProvidersList,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: z
        .object({ ...watcherPathShape, body: availableProvidersListParametersSchema })
        .strict(),
      execute: async (parsed): Promise<AvailableProvidersList> =>
        client.networkWatchersListAvailableProviders(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_get_azure_reachability_report",
      description:
        "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: API_PATHS.azureReachabilityReport,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: z
        .object({ ...watcherPathShape, body: azureReachabilityReportParametersSchema })
        .strict(),
      execute: async (parsed): Promise<AzureReachabilityReport> =>
        client.networkWatchersGetAzureReachabilityReport(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log on a specified resource.",
      method: "POST",
      path: API_PATHS.configureFlowLog,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: z.object({ ...watcherPathShape, body: flowLogInformationSchema }).strict(),
      execute: async (parsed): Promise<FlowLogInformation> =>
        client.networkWatchersSetFlowLogConfiguration(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: API_PATHS.connectionMonitors,
      operationId: "ConnectionMonitors_List",
      inputSchema: z.object(watcherPathShape).strict(),
      execute: async (parsed): Promise<ConnectionMonitorListResult> =>
        client.connectionMonitorsList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: API_PATHS.connectionMonitor,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: z.object(connectionMonitorPathShape).strict(),
      execute: async (parsed): Promise<void> =>
        client.connectionMonitorsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          connectionMonitorName: parsed.connectionMonitorName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: API_PATHS.connectionMonitor,
      operationId: "ConnectionMonitors_Get",
      inputSchema: z.object(connectionMonitorPathShape).strict(),
      execute: async (parsed): Promise<ConnectionMonitorResult> =>
        client.connectionMonitorsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          connectionMonitorName: parsed.connectionMonitorName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: API_PATHS.connectionMonitor,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: z.object({ ...connectionMonitorPathShape, body: connectionMonitorBodySchema }).strict(),
      execute: async (parsed): Promise<ConnectionMonitorResult> =>
        client.connectionMonitorsCreateOrUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            connectionMonitorName: parsed.connectionMonitorName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: API_PATHS.connectionMonitorQuery,
      operationId: "ConnectionMonitors_Query",
      inputSchema: z.object(connectionMonitorPathShape).strict(),
      execute: async (parsed): Promise<ConnectionMonitorQueryResult> =>
        client.connectionMonitorsQuery({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          connectionMonitorName: parsed.connectionMonitorName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: API_PATHS.connectionMonitorStart,
      operationId: "ConnectionMonitors_Start",
      inputSchema: z.object(connectionMonitorPathShape).strict(),
      execute: async (parsed): Promise<void> =>
        client.connectionMonitorsStart({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          connectionMonitorName: parsed.connectionMonitorName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: API_PATHS.connectionMonitorStop,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: z.object(connectionMonitorPathShape).strict(),
      execute: async (parsed): Promise<void> =>
        client.connectionMonitorsStop({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          connectionMonitorName: parsed.connectionMonitorName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: API_PATHS.connectivityCheck,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: z.object({ ...watcherPathShape, body: connectivityParametersSchema }).strict(),
      execute: async (parsed): Promise<ConnectivityInformation> =>
        client.networkWatchersCheckConnectivity(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: API_PATHS.ipFlowVerify,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: z.object({ ...watcherPathShape, body: verificationIPFlowParametersSchema }).strict(),
      execute: async (parsed): Promise<VerificationIPFlowResult> =>
        client.networkWatchersVerifyIPFlow(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: API_PATHS.nextHop,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: z.object({ ...watcherPathShape, body: nextHopParametersSchema }).strict(),
      execute: async (parsed): Promise<NextHopResult> =>
        client.networkWatchersGetNextHop(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: API_PATHS.packetCaptures,
      operationId: "PacketCaptures_List",
      inputSchema: z.object(watcherPathShape).strict(),
      execute: async (parsed): Promise<PacketCaptureListResult> =>
        client.packetCapturesList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: API_PATHS.packetCapture,
      operationId: "PacketCaptures_Delete",
      inputSchema: z.object(packetCapturePathShape).strict(),
      execute: async (parsed): Promise<void> =>
        client.packetCapturesDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          packetCaptureName: parsed.packetCaptureName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: API_PATHS.packetCapture,
      operationId: "PacketCaptures_Get",
      inputSchema: z.object(packetCapturePathShape).strict(),
      execute: async (parsed): Promise<PacketCaptureResult> =>
        client.packetCapturesGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          packetCaptureName: parsed.packetCaptureName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: API_PATHS.packetCapture,
      operationId: "PacketCaptures_Create",
      inputSchema: z.object({ ...packetCapturePathShape, body: packetCaptureBodySchema }).strict(),
      execute: async (parsed): Promise<PacketCaptureResult> =>
        client.packetCapturesCreate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            packetCaptureName: parsed.packetCaptureName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: API_PATHS.packetCaptureQueryStatus,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: z.object(packetCapturePathShape).strict(),
      execute: async (parsed): Promise<PacketCaptureQueryStatusResult> =>
        client.packetCapturesGetStatus({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          packetCaptureName: parsed.packetCaptureName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: API_PATHS.packetCaptureStop,
      operationId: "PacketCaptures_Stop",
      inputSchema: z.object(packetCapturePathShape).strict(),
      execute: async (parsed): Promise<void> =>
        client.packetCapturesStop({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          packetCaptureName: parsed.packetCaptureName,
          apiVersion: parsed.apiVersion,
        }),
    }),
    defineTool({
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log on a specified resource.",
      method: "POST",
      path: API_PATHS.queryFlowLogStatus,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: z.object({ ...watcherPathShape, body: flowLogStatusParametersSchema }).strict(),
      execute: async (parsed): Promise<FlowLogInformation> =>
        client.networkWatchersGetFlowLogStatus(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: API_PATHS.queryTroubleshootResult,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: z.object({ ...watcherPathShape, body: queryTroubleshootingParametersSchema }).strict(),
      execute: async (parsed): Promise<TroubleshootingResult> =>
        client.networkWatchersGetTroubleshootingResult(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: API_PATHS.securityGroupView,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: z.object({ ...watcherPathShape, body: securityGroupViewParametersSchema }).strict(),
      execute: async (parsed): Promise<SecurityGroupViewResult> =>
        client.networkWatchersGetVMSecurityRules(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: API_PATHS.topology,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: z.object({ ...watcherPathShape, body: topologyParametersSchema }).strict(),
      execute: async (parsed): Promise<Topology> =>
        client.networkWatchersGetTopology(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
    defineTool({
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: API_PATHS.troubleshoot,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: z.object({ ...watcherPathShape, body: troubleshootingParametersSchema }).strict(),
      execute: async (parsed): Promise<TroubleshootingResult> =>
        client.networkWatchersGetTroubleshooting(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkWatcherName: parsed.networkWatcherName,
            apiVersion: parsed.apiVersion,
          },
          parsed.body
        ),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
