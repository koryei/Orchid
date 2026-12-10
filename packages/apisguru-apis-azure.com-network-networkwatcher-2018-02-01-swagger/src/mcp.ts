import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
  type JsonValue,
  type NetworkWatcher,
  type NetworkWatcherListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_WATCHERS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const WATCHERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CONNECTION_MONITORS = `${WATCHER}/connectionMonitors`;
const CONNECTION_MONITOR = `${CONNECTION_MONITORS}/{connectionMonitorName}`;
const PACKET_CAPTURES = `${WATCHER}/packetCaptures`;
const PACKET_CAPTURE = `${PACKET_CAPTURES}/{packetCaptureName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-02-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher");

const connectionMonitorNameSchema = z.string().min(1).describe("The name of the connection monitor");

const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session");

const tagsSchema = z.record(z.string()).describe("Resource tags, as a map of tag name to tag value");

const subscriptionInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const watcherInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionMonitorInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    connectionMonitorName: connectionMonitorNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const packetCaptureInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function withBody<Shape extends z.ZodRawShape, Body extends z.ZodTypeAny>(
  base: z.ZodObject<Shape>,
  body: Body
) {
  return base.extend({ body }).strict();
}

const tagsBody = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const watcherBody = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters that define the network watcher resource");

const availableProvidersListBody = z
  .object({
    azureLocations: z.array(z.string()).optional().describe("A list of Azure regions"),
    city: z.string().optional().describe("The city or town for available providers list"),
    country: z.string().optional().describe("The country for available providers list"),
    state: z.string().optional().describe("The state for available providers list"),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const azureReachabilityReportBody = z
  .object({
    providerLocation: z
      .object({
        country: z.string().min(1),
        state: z.string().optional(),
        city: z.string().optional(),
      })
      .strict(),
    startTime: z.string().min(1).describe("The start time for the Azure reachability report"),
    endTime: z.string().min(1).describe("The end time for the Azure reachability report"),
    azureLocations: z.array(z.string()).optional().describe("Optional Azure regions to scope the query to"),
    providers: z.array(z.string()).optional().describe("List of Internet service providers"),
  })
  .strict()
  .describe("Geographic and time constraints for the Azure reachability report");

const flowLogInformationBody = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow logging"),
    properties: z
      .object({
        storageId: z.string().min(1).describe("ID of the storage account used to store the flow log"),
        enabled: z.boolean().describe("Flag to enable/disable flow logging"),
        retentionPolicy: z
          .object({
            days: z.number().int().optional(),
            enabled: z.boolean().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Information on the configuration of flow log");

const connectivityBody = z
  .object({
    source: z
      .object({
        resourceId: z.string().min(1),
        port: z.number().int().optional(),
      })
      .strict(),
    destination: z
      .object({
        address: z.string().optional(),
        port: z.number().int().optional(),
        resourceId: z.string().optional(),
      })
      .strict(),
    protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const ipFlowVerifyBody = z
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

const nextHopBody = z
  .object({
    targetResourceId: z.string().min(1),
    sourceIPAddress: z.string().min(1),
    destinationIPAddress: z.string().min(1),
    targetNicResourceId: z.string().optional(),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const packetCaptureBody = z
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
          .strict(),
        bytesToCapturePerPacket: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
        timeLimitInSeconds: z.number().int().optional(),
        filters: z
          .array(
            z
              .object({
                protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
                localIPAddress: z.string().optional(),
                localPort: z.string().optional(),
                remoteIPAddress: z.string().optional(),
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

const targetResourceBody = z
  .object({ targetResourceId: z.string().min(1).describe("The target resource identifier") })
  .strict();

const topologyBody = z
  .object({
    targetResourceGroupName: z.string().optional(),
    targetSubnet: z.object({ id: z.string().optional() }).strict().optional(),
    targetVirtualNetwork: z.object({ id: z.string().optional() }).strict().optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

const troubleshootingBody = z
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

const connectionMonitorBody = z
  .object({
    location: z.string().optional(),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        source: z.object({ resourceId: z.string().min(1), port: z.number().int().optional() }).strict(),
        destination: z
          .object({
            address: z.string().optional(),
            port: z.number().int().optional(),
            resourceId: z.string().optional(),
          })
          .strict(),
        autoStart: z.boolean().optional(),
        monitoringIntervalInSeconds: z.number().int().optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the operation to create a connection monitor");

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

function toJsonObject(value: unknown): JsonObject {
  const parsed: unknown = JSON.parse(JSON.stringify(value));
  return parsed as JsonObject;
}

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

type ToolFactory = (client: OrchidClient) => McpTool;

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): ToolFactory {
  return (client) => ({
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await config.run(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  });
}

const TOOL_FACTORIES: readonly ToolFactory[] = [
  defineTool({
    name: "network_watchers_list_all",
    description: `Gets all network watchers by subscription from GET ${SUBSCRIPTION_WATCHERS}.`,
    method: "GET",
    path: SUBSCRIPTION_WATCHERS,
    operationId: "NetworkWatchers_ListAll",
    inputSchema: subscriptionInput,
    run: (client, input): Promise<NetworkWatcherListResult> => client.networkWatchersListAll(input),
  }),
  defineTool({
    name: "network_watchers_list",
    description: `Gets all network watchers by resource group from GET ${WATCHERS}.`,
    method: "GET",
    path: WATCHERS,
    operationId: "NetworkWatchers_List",
    inputSchema: resourceGroupInput,
    run: (client, input): Promise<NetworkWatcherListResult> => client.networkWatchersList(input),
  }),
  defineTool({
    name: "network_watchers_delete",
    description: `Deletes the specified network watcher resource via DELETE ${WATCHER}.`,
    method: "DELETE",
    path: WATCHER,
    operationId: "NetworkWatchers_Delete",
    inputSchema: watcherInput,
    run: (client, input): Promise<JsonValue | undefined> => client.networkWatchersDelete(input),
  }),
  defineTool({
    name: "network_watchers_get",
    description: `Gets the specified network watcher by resource group from GET ${WATCHER}.`,
    method: "GET",
    path: WATCHER,
    operationId: "NetworkWatchers_Get",
    inputSchema: watcherInput,
    run: (client, input): Promise<NetworkWatcher> => client.networkWatchersGet(input),
  }),
  defineTool({
    name: "network_watchers_update_tags",
    description: `Updates network watcher tags via PATCH ${WATCHER}.`,
    method: "PATCH",
    path: WATCHER,
    operationId: "NetworkWatchers_UpdateTags",
    inputSchema: withBody(watcherInput, tagsBody),
    run: (client, input): Promise<NetworkWatcher> =>
      client.networkWatchersUpdateTags(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_create_or_update",
    description: `Creates or updates a network watcher in the specified resource group via PUT ${WATCHER}.`,
    method: "PUT",
    path: WATCHER,
    operationId: "NetworkWatchers_CreateOrUpdate",
    inputSchema: withBody(watcherInput, watcherBody),
    run: (client, input): Promise<NetworkWatcher> =>
      client.networkWatchersCreateOrUpdate(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_list_available_providers",
    description: `Lists all available internet service providers for a specified Azure region via POST ${WATCHER}/availableProvidersList.`,
    method: "POST",
    path: `${WATCHER}/availableProvidersList`,
    operationId: "NetworkWatchers_ListAvailableProviders",
    inputSchema: withBody(watcherInput, availableProvidersListBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersListAvailableProviders(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_get_azure_reachability_report",
    description: `Gets the relative latency score for internet service providers from a specified location to Azure regions via POST ${WATCHER}/azureReachabilityReport.`,
    method: "POST",
    path: `${WATCHER}/azureReachabilityReport`,
    operationId: "NetworkWatchers_GetAzureReachabilityReport",
    inputSchema: withBody(watcherInput, azureReachabilityReportBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersGetAzureReachabilityReport(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_set_flow_log_configuration",
    description: `Configures flow log on a specified resource via POST ${WATCHER}/configureFlowLog.`,
    method: "POST",
    path: `${WATCHER}/configureFlowLog`,
    operationId: "NetworkWatchers_SetFlowLogConfiguration",
    inputSchema: withBody(watcherInput, flowLogInformationBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersSetFlowLogConfiguration(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "connection_monitors_list",
    description: `Lists all connection monitors for the specified Network Watcher from GET ${CONNECTION_MONITORS}.`,
    method: "GET",
    path: CONNECTION_MONITORS,
    operationId: "ConnectionMonitors_List",
    inputSchema: watcherInput,
    run: (client, input): Promise<JsonObject> => client.connectionMonitorsList(input),
  }),
  defineTool({
    name: "connection_monitors_delete",
    description: `Deletes the specified connection monitor via DELETE ${CONNECTION_MONITOR}.`,
    method: "DELETE",
    path: CONNECTION_MONITOR,
    operationId: "ConnectionMonitors_Delete",
    inputSchema: connectionMonitorInput,
    run: (client, input): Promise<JsonValue | undefined> => client.connectionMonitorsDelete(input),
  }),
  defineTool({
    name: "connection_monitors_get",
    description: `Gets a connection monitor by name from GET ${CONNECTION_MONITOR}.`,
    method: "GET",
    path: CONNECTION_MONITOR,
    operationId: "ConnectionMonitors_Get",
    inputSchema: connectionMonitorInput,
    run: (client, input): Promise<JsonObject> => client.connectionMonitorsGet(input),
  }),
  defineTool({
    name: "connection_monitors_create_or_update",
    description: `Creates or updates a connection monitor via PUT ${CONNECTION_MONITOR}.`,
    method: "PUT",
    path: CONNECTION_MONITOR,
    operationId: "ConnectionMonitors_CreateOrUpdate",
    inputSchema: withBody(connectionMonitorInput, connectionMonitorBody),
    run: (client, input): Promise<JsonObject> =>
      client.connectionMonitorsCreateOrUpdate(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "connection_monitors_query",
    description: `Queries a snapshot of the most recent connection states via POST ${CONNECTION_MONITOR}/query.`,
    method: "POST",
    path: `${CONNECTION_MONITOR}/query`,
    operationId: "ConnectionMonitors_Query",
    inputSchema: connectionMonitorInput,
    run: (client, input): Promise<JsonObject> => client.connectionMonitorsQuery(input),
  }),
  defineTool({
    name: "connection_monitors_start",
    description: `Starts the specified connection monitor via POST ${CONNECTION_MONITOR}/start.`,
    method: "POST",
    path: `${CONNECTION_MONITOR}/start`,
    operationId: "ConnectionMonitors_Start",
    inputSchema: connectionMonitorInput,
    run: (client, input): Promise<JsonValue | undefined> => client.connectionMonitorsStart(input),
  }),
  defineTool({
    name: "connection_monitors_stop",
    description: `Stops the specified connection monitor via POST ${CONNECTION_MONITOR}/stop.`,
    method: "POST",
    path: `${CONNECTION_MONITOR}/stop`,
    operationId: "ConnectionMonitors_Stop",
    inputSchema: connectionMonitorInput,
    run: (client, input): Promise<JsonValue | undefined> => client.connectionMonitorsStop(input),
  }),
  defineTool({
    name: "network_watchers_check_connectivity",
    description: `Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint via POST ${WATCHER}/connectivityCheck.`,
    method: "POST",
    path: `${WATCHER}/connectivityCheck`,
    operationId: "NetworkWatchers_CheckConnectivity",
    inputSchema: withBody(watcherInput, connectivityBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersCheckConnectivity(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_verify_ip_flow",
    description: `Verifies the IP flow from the specified VM to a location given the currently configured NSG rules via POST ${WATCHER}/ipFlowVerify.`,
    method: "POST",
    path: `${WATCHER}/ipFlowVerify`,
    operationId: "NetworkWatchers_VerifyIPFlow",
    inputSchema: withBody(watcherInput, ipFlowVerifyBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersVerifyIpFlow(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_get_next_hop",
    description: `Gets the next hop from the specified VM via POST ${WATCHER}/nextHop.`,
    method: "POST",
    path: `${WATCHER}/nextHop`,
    operationId: "NetworkWatchers_GetNextHop",
    inputSchema: withBody(watcherInput, nextHopBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersGetNextHop(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "packet_captures_list",
    description: `Lists all packet capture sessions within the specified resource group from GET ${PACKET_CAPTURES}.`,
    method: "GET",
    path: PACKET_CAPTURES,
    operationId: "PacketCaptures_List",
    inputSchema: watcherInput,
    run: (client, input): Promise<JsonObject> => client.packetCapturesList(input),
  }),
  defineTool({
    name: "packet_captures_delete",
    description: `Deletes the specified packet capture session via DELETE ${PACKET_CAPTURE}.`,
    method: "DELETE",
    path: PACKET_CAPTURE,
    operationId: "PacketCaptures_Delete",
    inputSchema: packetCaptureInput,
    run: (client, input): Promise<JsonValue | undefined> => client.packetCapturesDelete(input),
  }),
  defineTool({
    name: "packet_captures_get",
    description: `Gets a packet capture session by name from GET ${PACKET_CAPTURE}.`,
    method: "GET",
    path: PACKET_CAPTURE,
    operationId: "PacketCaptures_Get",
    inputSchema: packetCaptureInput,
    run: (client, input): Promise<JsonObject> => client.packetCapturesGet(input),
  }),
  defineTool({
    name: "packet_captures_create",
    description: `Creates and starts a packet capture on the specified VM via PUT ${PACKET_CAPTURE}.`,
    method: "PUT",
    path: PACKET_CAPTURE,
    operationId: "PacketCaptures_Create",
    inputSchema: withBody(packetCaptureInput, packetCaptureBody),
    run: (client, input): Promise<JsonObject> =>
      client.packetCapturesCreate(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "packet_captures_get_status",
    description: `Queries the status of a running packet capture session via POST ${PACKET_CAPTURE}/queryStatus.`,
    method: "POST",
    path: `${PACKET_CAPTURE}/queryStatus`,
    operationId: "PacketCaptures_GetStatus",
    inputSchema: packetCaptureInput,
    run: (client, input): Promise<JsonObject> => client.packetCapturesGetStatus(input),
  }),
  defineTool({
    name: "packet_captures_stop",
    description: `Stops a specified packet capture session via POST ${PACKET_CAPTURE}/stop.`,
    method: "POST",
    path: `${PACKET_CAPTURE}/stop`,
    operationId: "PacketCaptures_Stop",
    inputSchema: packetCaptureInput,
    run: (client, input): Promise<JsonValue | undefined> => client.packetCapturesStop(input),
  }),
  defineTool({
    name: "network_watchers_get_flow_log_status",
    description: `Queries the status of flow log on a specified resource via POST ${WATCHER}/queryFlowLogStatus.`,
    method: "POST",
    path: `${WATCHER}/queryFlowLogStatus`,
    operationId: "NetworkWatchers_GetFlowLogStatus",
    inputSchema: withBody(watcherInput, targetResourceBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersGetFlowLogStatus(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_get_troubleshooting_result",
    description: `Gets the last completed troubleshooting result on a specified resource via POST ${WATCHER}/queryTroubleshootResult.`,
    method: "POST",
    path: `${WATCHER}/queryTroubleshootResult`,
    operationId: "NetworkWatchers_GetTroubleshootingResult",
    inputSchema: withBody(watcherInput, targetResourceBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersGetTroubleshootingResult(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_get_vm_security_rules",
    description: `Gets the configured and effective security group rules on the specified VM via POST ${WATCHER}/securityGroupView.`,
    method: "POST",
    path: `${WATCHER}/securityGroupView`,
    operationId: "NetworkWatchers_GetVMSecurityRules",
    inputSchema: withBody(watcherInput, targetResourceBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersGetVmSecurityRules(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_get_topology",
    description: `Gets the current network topology by resource group via POST ${WATCHER}/topology.`,
    method: "POST",
    path: `${WATCHER}/topology`,
    operationId: "NetworkWatchers_GetTopology",
    inputSchema: withBody(watcherInput, topologyBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersGetTopology(input, toJsonObject(input.body)),
  }),
  defineTool({
    name: "network_watchers_get_troubleshooting",
    description: `Initiates troubleshooting on a specified resource via POST ${WATCHER}/troubleshoot.`,
    method: "POST",
    path: `${WATCHER}/troubleshoot`,
    operationId: "NetworkWatchers_GetTroubleshooting",
    inputSchema: withBody(watcherInput, troubleshootingBody),
    run: (client, input): Promise<JsonObject> =>
      client.networkWatchersGetTroubleshooting(input, toJsonObject(input.body)),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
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

export type { ClientOptions };
