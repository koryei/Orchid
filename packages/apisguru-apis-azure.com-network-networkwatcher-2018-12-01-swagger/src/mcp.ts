import { z } from "zod";
import {
  ApiError,
  NetworkWatcherClient,
  type AzureReachabilityReport,
  type AvailableProvidersList,
  type ClientOptions,
  type ConnectionMonitorListResult,
  type ConnectionMonitorQueryResult,
  type ConnectionMonitorResult,
  type ConnectivityInformation,
  type FlowLogInformation,
  type NetworkConfigurationDiagnosticResponse,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type NextHopResult,
  type PacketCaptureListResult,
  type PacketCaptureQueryStatusResult,
  type PacketCaptureResult,
  type SecurityGroupViewResult,
  type Topology,
  type TroubleshootingResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_WATCHERS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const WATCHERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER_PATH = `${WATCHERS_PATH}/{networkWatcherName}`;
const MONITORS_PATH = `${WATCHER_PATH}/connectionMonitors`;
const MONITOR_PATH = `${MONITORS_PATH}/{connectionMonitorName}`;
const CAPTURES_PATH = `${WATCHER_PATH}/packetCaptures`;
const CAPTURE_PATH = `${CAPTURES_PATH}/{packetCaptureName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-12-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher");

const connectionMonitorNameSchema = z.string().min(1).describe("The name of the connection monitor");

const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session");

const tagsSchema = z.record(z.string(), z.string()).describe("Resource tags");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const watcherSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const monitorSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    connectionMonitorName: connectionMonitorNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const captureSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jsonObjectSchema = z.record(z.string(), z.unknown());

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const watcherResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
  })
  .strict();

const networkWatcherBodySchema = watcherResourceSchema
  .extend({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .describe("Parameters that define the network watcher resource");

const tagsBodySchema = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const connectionMonitorBodySchema = z
  .object({
    location: z.string().optional().describe("Connection monitor location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        autoStart: z.boolean().optional(),
        source: z
          .object({ port: z.number().int().optional(), resourceId: z.string().min(1) })
          .strict()
          .describe("Describes the source of the connection monitor"),
        destination: z
          .object({
            address: z.string().optional(),
            port: z.number().int().optional(),
            resourceId: z.string().optional(),
          })
          .strict()
          .describe("Describes the destination of the connection monitor"),
        monitoringIntervalInSeconds: z.number().int().optional(),
      })
      .strict()
      .describe("Parameters that define the operation to create a connection monitor"),
  })
  .describe("Parameters that define the operation to create a connection monitor");

const packetCaptureBodySchema = z
  .object({
    properties: z
      .object({
        target: z.string().min(1).describe("The ID of the targeted resource, only VM is currently supported"),
        storageLocation: z
          .object({
            filePath: z.string().optional(),
            storageId: z.string().optional(),
            storagePath: z.string().optional(),
          })
          .strict()
          .describe("Describes the storage location for a packet capture session"),
        bytesToCapturePerPacket: z.number().int().optional(),
        timeLimitInSeconds: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
        filters: z.array(jsonObjectSchema).optional(),
      })
      .describe("Parameters that define the create packet capture operation"),
  })
  .describe("Parameters that define the create packet capture operation");

const availableProvidersBodySchema = z
  .object({
    azureLocations: z.array(z.string()).optional(),
    country: z.string().optional(),
    state: z.string().optional(),
    city: z.string().optional(),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const azureReachabilityBodySchema = z
  .object({
    providerLocation: z
      .object({
        country: z.string().min(1),
        state: z.string().optional(),
        city: z.string().optional(),
      })
      .strict()
      .describe("Parameters that define a geographic location"),
    startTime: z.string().min(1).describe("The start time for the Azure reachability report"),
    endTime: z.string().min(1).describe("The end time for the Azure reachability report"),
    azureLocations: z.array(z.string()).optional(),
    providers: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Geographic and time constraints for Azure reachability report");

const flowLogBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    properties: z
      .object({
        storageId: z.string().min(1),
        enabled: z.boolean(),
        retentionPolicy: jsonObjectSchema.optional(),
        format: jsonObjectSchema.optional(),
      })
      .describe("Parameters that define the configuration of flow log"),
    flowAnalyticsConfiguration: jsonObjectSchema.optional(),
  })
  .describe("Information on the configuration of flow log and traffic analytics");

const flowLogStatusBodySchema = z
  .object({ targetResourceId: z.string().min(1) })
  .strict()
  .describe("Parameters that define a resource to query flow log status");

const connectivityBodySchema = z
  .object({
    source: z
      .object({ resourceId: z.string().min(1), port: z.number().int().optional() })
      .strict()
      .describe("Parameters that define the source of the connection"),
    destination: z
      .object({
        address: z.string().optional(),
        port: z.number().int().optional(),
        resourceId: z.string().optional(),
      })
      .strict()
      .describe("Parameters that define destination of connection"),
    protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional(),
    protocolConfiguration: jsonObjectSchema.optional(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const ipFlowBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    direction: z.enum(["Inbound", "Outbound"]),
    protocol: z.enum(["TCP", "UDP"]),
    localPort: z.string().min(1),
    remotePort: z.string().min(1),
    localIPAddress: z.string().min(1),
    remoteIPAddress: z.string().min(1),
    targetNicResourceId: z.string().optional(),
  })
  .strict()
  .describe("Parameters that define the IP flow to be verified");

const diagnosticBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    verbosityLevel: z.enum(["Normal", "Minimum", "Full"]).optional(),
    profiles: z
      .array(
        z
          .object({
            direction: z.enum(["Inbound", "Outbound"]),
            protocol: z.string().min(1),
            source: z.string().min(1),
            destination: z.string().min(1),
            destinationPort: z.string().min(1),
          })
          .strict()
      )
      .min(1),
  })
  .strict()
  .describe("Parameters to get network configuration diagnostic");

const nextHopBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    sourceIPAddress: z.string().min(1),
    destinationIPAddress: z.string().min(1),
    targetNicResourceId: z.string().optional(),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const troubleshootBodySchema = z
  .object({
    targetResourceId: z.string().min(1),
    properties: z
      .object({ storageId: z.string().min(1), storagePath: z.string().min(1) })
      .strict()
      .describe("Storage location provided for troubleshoot"),
  })
  .strict()
  .describe("Parameters that define the resource to troubleshoot");

const troubleshootQueryBodySchema = z
  .object({ targetResourceId: z.string().min(1) })
  .strict()
  .describe("Parameters that define the resource to query the troubleshooting result");

const securityGroupViewBodySchema = z
  .object({ targetResourceId: z.string().min(1) })
  .strict()
  .describe("Parameters that define the VM to check security groups for");

const topologyBodySchema = z
  .object({
    targetResourceGroupName: z.string().optional(),
    targetVirtualNetwork: subResourceSchema.optional(),
    targetSubnet: subResourceSchema.optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  const { execute, ...rest } = definition;
  return {
    ...rest,
    handler: (input) => run(definition.inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient): readonly McpTool[] {
  return [
    makeTool({
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: SUBSCRIPTION_WATCHERS_PATH,
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionSchema,
      execute: (p): Promise<NetworkWatcherListResult> =>
        client.networkWatchersListAll({ subscriptionId: p.subscriptionId, apiVersion: p.apiVersion }),
    }),
    makeTool({
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: WATCHERS_PATH,
      operationId: "NetworkWatchers_List",
      inputSchema: groupSchema,
      execute: (p): Promise<NetworkWatcherListResult> =>
        client.networkWatchersList({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherSchema,
      execute: (p): Promise<NetworkWatcher> =>
        client.networkWatchersGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherSchema.extend({ body: networkWatcherBodySchema }),
      execute: (p): Promise<NetworkWatcher> =>
        client.networkWatchersCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherSchema.extend({ body: tagsBodySchema }),
      execute: (p): Promise<NetworkWatcher> =>
        client.networkWatchersUpdateTags({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherSchema,
      execute: async (p): Promise<null> => {
        await client.networkWatchersDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
        });
        return null;
      },
    }),
    makeTool({
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHER_PATH}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherSchema.extend({ body: availableProvidersBodySchema }),
      execute: (p): Promise<AvailableProvidersList> =>
        client.networkWatchersListAvailableProviders({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_get_azure_reachability_report",
      description: "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: `${WATCHER_PATH}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherSchema.extend({ body: azureReachabilityBodySchema }),
      execute: (p): Promise<AzureReachabilityReport> =>
        client.networkWatchersGetAzureReachabilityReport({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherSchema.extend({ body: flowLogBodySchema }),
      execute: (p): Promise<FlowLogInformation> =>
        client.networkWatchersSetFlowLogConfiguration({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: MONITORS_PATH,
      operationId: "ConnectionMonitors_List",
      inputSchema: watcherSchema,
      execute: (p): Promise<ConnectionMonitorListResult> =>
        client.connectionMonitorsList({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: MONITOR_PATH,
      operationId: "ConnectionMonitors_Get",
      inputSchema: monitorSchema,
      execute: (p): Promise<ConnectionMonitorResult> =>
        client.connectionMonitorsGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          connectionMonitorName: p.connectionMonitorName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: MONITOR_PATH,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: monitorSchema.extend({ body: connectionMonitorBodySchema }),
      execute: (p): Promise<ConnectionMonitorResult> =>
        client.connectionMonitorsCreateOrUpdate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          connectionMonitorName: p.connectionMonitorName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: MONITOR_PATH,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: monitorSchema,
      execute: async (p): Promise<null> => {
        await client.connectionMonitorsDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          connectionMonitorName: p.connectionMonitorName,
          apiVersion: p.apiVersion,
        });
        return null;
      },
    }),
    makeTool({
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: `${MONITOR_PATH}/query`,
      operationId: "ConnectionMonitors_Query",
      inputSchema: monitorSchema,
      execute: (p): Promise<ConnectionMonitorQueryResult> =>
        client.connectionMonitorsQuery({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          connectionMonitorName: p.connectionMonitorName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: `${MONITOR_PATH}/start`,
      operationId: "ConnectionMonitors_Start",
      inputSchema: monitorSchema,
      execute: async (p): Promise<null> => {
        await client.connectionMonitorsStart({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          connectionMonitorName: p.connectionMonitorName,
          apiVersion: p.apiVersion,
        });
        return null;
      },
    }),
    makeTool({
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: `${MONITOR_PATH}/stop`,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: monitorSchema,
      execute: async (p): Promise<null> => {
        await client.connectionMonitorsStop({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          connectionMonitorName: p.connectionMonitorName,
          apiVersion: p.apiVersion,
        });
        return null;
      },
    }),
    makeTool({
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint including another VM or an arbitrary remote server.",
      method: "POST",
      path: `${WATCHER_PATH}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherSchema.extend({ body: connectivityBodySchema }),
      execute: (p): Promise<ConnectivityInformation> =>
        client.networkWatchersCheckConnectivity({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHER_PATH}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherSchema.extend({ body: ipFlowBodySchema }),
      execute: (p): Promise<VerificationIPFlowResult> =>
        client.networkWatchersVerifyIPFlow({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_get_network_configuration_diagnostic",
      description: "Get network configuration diagnostic.",
      method: "POST",
      path: `${WATCHER_PATH}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: watcherSchema.extend({ body: diagnosticBodySchema }),
      execute: (p): Promise<NetworkConfigurationDiagnosticResponse> =>
        client.networkWatchersGetNetworkConfigurationDiagnostic({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHER_PATH}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherSchema.extend({ body: nextHopBodySchema }),
      execute: (p): Promise<NextHopResult> =>
        client.networkWatchersGetNextHop({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: CAPTURES_PATH,
      operationId: "PacketCaptures_List",
      inputSchema: watcherSchema,
      execute: (p): Promise<PacketCaptureListResult> =>
        client.packetCapturesList({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: CAPTURE_PATH,
      operationId: "PacketCaptures_Get",
      inputSchema: captureSchema,
      execute: (p): Promise<PacketCaptureResult> =>
        client.packetCapturesGet({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          packetCaptureName: p.packetCaptureName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: CAPTURE_PATH,
      operationId: "PacketCaptures_Create",
      inputSchema: captureSchema.extend({ body: packetCaptureBodySchema }),
      execute: (p): Promise<PacketCaptureResult> =>
        client.packetCapturesCreate({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          packetCaptureName: p.packetCaptureName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: CAPTURE_PATH,
      operationId: "PacketCaptures_Delete",
      inputSchema: captureSchema,
      execute: async (p): Promise<null> => {
        await client.packetCapturesDelete({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          packetCaptureName: p.packetCaptureName,
          apiVersion: p.apiVersion,
        });
        return null;
      },
    }),
    makeTool({
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${CAPTURE_PATH}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureSchema,
      execute: (p): Promise<PacketCaptureQueryStatusResult> =>
        client.packetCapturesGetStatus({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          packetCaptureName: p.packetCaptureName,
          apiVersion: p.apiVersion,
        }),
    }),
    makeTool({
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${CAPTURE_PATH}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: captureSchema,
      execute: async (p): Promise<null> => {
        await client.packetCapturesStop({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          packetCaptureName: p.packetCaptureName,
          apiVersion: p.apiVersion,
        });
        return null;
      },
    }),
    makeTool({
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherSchema.extend({ body: flowLogStatusBodySchema }),
      execute: (p): Promise<FlowLogInformation> =>
        client.networkWatchersGetFlowLogStatus({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherSchema.extend({ body: troubleshootQueryBodySchema }),
      execute: (p): Promise<TroubleshootingResult> =>
        client.networkWatchersGetTroubleshootingResult({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHER_PATH}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherSchema.extend({ body: securityGroupViewBodySchema }),
      execute: (p): Promise<SecurityGroupViewResult> =>
        client.networkWatchersGetVMSecurityRules({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHER_PATH}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherSchema.extend({ body: topologyBodySchema }),
      execute: (p): Promise<Topology> =>
        client.networkWatchersGetTopology({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
    makeTool({
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHER_PATH}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherSchema.extend({ body: troubleshootBodySchema }),
      execute: (p): Promise<TroubleshootingResult> =>
        client.networkWatchersGetTroubleshooting({
          subscriptionId: p.subscriptionId,
          resourceGroupName: p.resourceGroupName,
          networkWatcherName: p.networkWatcherName,
          apiVersion: p.apiVersion,
          body: p.body,
        }),
    }),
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

export type { ClientOptions };
