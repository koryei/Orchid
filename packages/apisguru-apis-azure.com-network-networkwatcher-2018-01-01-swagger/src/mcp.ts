import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableProvidersList,
  type AvailableProvidersListParameters,
  type AzureReachabilityReport,
  type AzureReachabilityReportParameters,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const WATCHERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER_PATH = `${WATCHERS_PATH}/{networkWatcherName}`;
const CONNECTION_MONITORS_PATH = `${WATCHER_PATH}/connectionMonitors`;
const CONNECTION_MONITOR_PATH = `${CONNECTION_MONITORS_PATH}/{connectionMonitorName}`;
const PACKET_CAPTURES_PATH = `${WATCHER_PATH}/packetCaptures`;
const PACKET_CAPTURE_PATH = `${PACKET_CAPTURES_PATH}/{packetCaptureName}`;
const AVAILABLE_PROVIDERS_PATH = `${WATCHER_PATH}/availableProvidersList`;
const REACHABILITY_PATH = `${WATCHER_PATH}/azureReachabilityReport`;
const CONFIGURE_FLOW_LOG_PATH = `${WATCHER_PATH}/configureFlowLog`;
const CONNECTIVITY_CHECK_PATH = `${WATCHER_PATH}/connectivityCheck`;
const IP_FLOW_VERIFY_PATH = `${WATCHER_PATH}/ipFlowVerify`;
const NEXT_HOP_PATH = `${WATCHER_PATH}/nextHop`;
const QUERY_FLOW_LOG_PATH = `${WATCHER_PATH}/queryFlowLogStatus`;
const QUERY_TROUBLESHOOT_PATH = `${WATCHER_PATH}/queryTroubleshootResult`;
const SECURITY_GROUP_VIEW_PATH = `${WATCHER_PATH}/securityGroupView`;
const TOPOLOGY_PATH = `${WATCHER_PATH}/topology`;
const TROUBLESHOOT_PATH = `${WATCHER_PATH}/troubleshoot`;
const CONNECTION_MONITOR_QUERY_PATH = `${CONNECTION_MONITOR_PATH}/query`;
const CONNECTION_MONITOR_START_PATH = `${CONNECTION_MONITOR_PATH}/start`;
const CONNECTION_MONITOR_STOP_PATH = `${CONNECTION_MONITOR_PATH}/stop`;
const PACKET_CAPTURE_QUERY_PATH = `${PACKET_CAPTURE_PATH}/queryStatus`;
const PACKET_CAPTURE_STOP_PATH = `${PACKET_CAPTURE_PATH}/stop`;

const safeSegment = (max: number) => z.string().min(1).max(max).regex(/^[0-9a-zA-Z._() -]+$/);

const subscriptionIdSchema = safeSegment(256).describe(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription"
);
const resourceGroupNameSchema = safeSegment(90).describe("The name of the resource group");
const networkWatcherNameSchema = safeSegment(80).describe("The name of the network watcher");
const connectionMonitorNameSchema = safeSegment(80).describe("The name of the connection monitor");
const packetCaptureNameSchema = safeSegment(80).describe("The name of the packet capture session");
const apiVersionSchema = z
  .string()
  .min(1)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");
const tagsSchema = z.record(z.string()).describe("Resource tags");
const resourceIdSchema = z.string().min(1).describe("Azure resource identifier");
const ipAddressSchema = z.string().ip({ version: "v4" }).describe("IPv4 address");
const portSchema = z.string().min(1).describe("Port or port wildcard");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const watcherScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionMonitorScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    connectionMonitorName: connectionMonitorNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const packetCaptureScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const networkWatcherBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({ provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional() })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Network watcher resource definition");

const tagsBodySchema = z.object({ tags: tagsSchema.optional() }).strict().describe("Tags object for patch operations");

const availableProvidersBodySchema = z
  .object({
    azureLocations: z.array(z.string()).optional(),
    country: z.string().optional(),
    state: z.string().optional(),
    city: z.string().optional(),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const reachabilityBodySchema = z
  .object({
    providerLocation: z
      .object({ country: z.string().min(1), state: z.string().optional(), city: z.string().optional() })
      .strict(),
    startTime: z.string().min(1).describe("The start time for the report"),
    endTime: z.string().min(1).describe("The end time for the report"),
    azureLocations: z.array(z.string()).optional(),
    providers: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Geographic and time constraints for Azure reachability report");

const flowLogPropertiesSchema = z
  .object({
    storageId: resourceIdSchema,
    enabled: z.boolean(),
    retentionPolicy: z
      .object({ days: z.number().int().min(0).optional(), enabled: z.boolean().optional() })
      .strict()
      .optional(),
  })
  .strict();

const flowLogInformationSchema = z
  .object({
    targetResourceId: resourceIdSchema,
    properties: flowLogPropertiesSchema,
    flowAnalyticsConfiguration: z
      .object({
        networkWatcherFlowAnalyticsConfiguration: z
          .object({
            enabled: z.boolean(),
            workspaceId: z.string().min(1),
            workspaceRegion: z.string().min(1),
            workspaceResourceId: resourceIdSchema,
          })
          .strict(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Information on the configuration of flow log and traffic analytics");

const flowLogStatusBodySchema = z
  .object({ targetResourceId: resourceIdSchema })
  .strict()
  .describe("Parameters that define a resource to query flow log status");

const connectionMonitorBodySchema = z
  .object({
    location: z.string().optional(),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        source: z.object({ resourceId: resourceIdSchema, port: z.number().int().min(0).optional() }).strict(),
        destination: z
          .object({
            address: z.string().optional(),
            port: z.number().int().min(0).optional(),
            resourceId: resourceIdSchema.optional(),
          })
          .strict(),
        autoStart: z.boolean().optional(),
        monitoringIntervalInSeconds: z.number().int().min(30).max(1800).optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the operation to create a connection monitor");

const connectivityBodySchema = z
  .object({
    source: z.object({ resourceId: resourceIdSchema, port: z.number().int().min(0).optional() }).strict(),
    destination: z
      .object({
        address: z.string().optional(),
        port: z.number().int().min(0).optional(),
        resourceId: resourceIdSchema.optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const ipFlowVerifyBodySchema = z
  .object({
    targetResourceId: resourceIdSchema,
    direction: z.enum(["Inbound", "Outbound"]),
    protocol: z.enum(["TCP", "UDP"]),
    localPort: portSchema,
    remotePort: portSchema,
    localIPAddress: ipAddressSchema,
    remoteIPAddress: ipAddressSchema,
    targetNicResourceId: resourceIdSchema.optional(),
  })
  .strict()
  .describe("Parameters that define the IP flow to be verified");

const nextHopBodySchema = z
  .object({
    targetResourceId: resourceIdSchema,
    sourceIPAddress: ipAddressSchema,
    destinationIPAddress: ipAddressSchema,
    targetNicResourceId: resourceIdSchema.optional(),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const packetCaptureBodySchema = z
  .object({
    properties: z
      .object({
        target: resourceIdSchema,
        storageLocation: z
          .object({
            storageId: resourceIdSchema.optional(),
            storagePath: z.string().optional(),
            filePath: z.string().optional(),
          })
          .strict(),
        bytesToCapturePerPacket: z.number().int().min(0).optional(),
        totalBytesPerSession: z.number().int().min(0).optional(),
        timeLimitInSeconds: z.number().int().min(0).optional(),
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

const securityGroupViewBodySchema = z
  .object({ targetResourceId: resourceIdSchema })
  .strict()
  .describe("Parameters that define the VM to check security groups for");

const topologyBodySchema = z
  .object({
    targetResourceGroupName: z.string().min(1).optional(),
    targetVirtualNetwork: z.object({ id: resourceIdSchema.optional() }).strict().optional(),
    targetSubnet: z.object({ id: resourceIdSchema.optional() }).strict().optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

const troubleshootBodySchema = z
  .object({
    targetResourceId: resourceIdSchema,
    properties: z.object({ storageId: resourceIdSchema, storagePath: z.string().min(1) }).strict(),
  })
  .strict()
  .describe("Parameters that define the resource to troubleshoot");

const queryTroubleshootBodySchema = z
  .object({ targetResourceId: resourceIdSchema })
  .strict()
  .describe("Parameters that define the resource to query the troubleshooting result");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function defineTool<Schema extends z.ZodTypeAny, Out>(spec: {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<Out>;
}): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) => run(spec.inputSchema, input, spec.execute),
  };
}

type ApiVersionInput = { readonly apiVersion?: string };

function callOptions(parsed: ApiVersionInput): { apiVersion?: string } {
  return parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: LIST_ALL_PATH,
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionScopeSchema,
      execute: (p): Promise<NetworkWatcherListResult> =>
        client.networkWatchersListAll({ subscriptionId: p.subscriptionId }, callOptions(p)),
    }),
    defineTool({
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: WATCHERS_PATH,
      operationId: "NetworkWatchers_List",
      inputSchema: groupScopeSchema,
      execute: (p): Promise<NetworkWatcherListResult> =>
        client.networkWatchersList(
          { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherScopeSchema,
      execute: async (p): Promise<{ deleted: true }> => {
        await client.networkWatchersDelete(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
          },
          callOptions(p)
        );
        return { deleted: true };
      },
    }),
    defineTool({
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherScopeSchema,
      execute: (p): Promise<NetworkWatcher> =>
        client.networkWatchersGet(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherScopeSchema.extend({ body: tagsBodySchema }),
      execute: (p): Promise<NetworkWatcher> =>
        client.networkWatchersUpdateTags(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as TagsObject,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER_PATH,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherScopeSchema.extend({ body: networkWatcherBodySchema }),
      execute: (p): Promise<NetworkWatcher> =>
        client.networkWatchersCreateOrUpdate(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as NetworkWatcher,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: AVAILABLE_PROVIDERS_PATH,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherScopeSchema.extend({ body: availableProvidersBodySchema }),
      execute: (p): Promise<AvailableProvidersList> =>
        client.networkWatchersListAvailableProviders(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as AvailableProvidersListParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_get_azure_reachability_report",
      description:
        "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: REACHABILITY_PATH,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherScopeSchema.extend({ body: reachabilityBodySchema }),
      execute: (p): Promise<AzureReachabilityReport> =>
        client.networkWatchersGetAzureReachabilityReport(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as AzureReachabilityReportParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: CONFIGURE_FLOW_LOG_PATH,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherScopeSchema.extend({ body: flowLogInformationSchema }),
      execute: (p): Promise<FlowLogInformation> =>
        client.networkWatchersSetFlowLogConfiguration(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as FlowLogInformation,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: CONNECTION_MONITORS_PATH,
      operationId: "ConnectionMonitors_List",
      inputSchema: watcherScopeSchema,
      execute: (p): Promise<ConnectionMonitorListResult> =>
        client.connectionMonitorsList(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: CONNECTION_MONITOR_PATH,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: connectionMonitorScopeSchema,
      execute: async (p): Promise<{ deleted: true }> => {
        await client.connectionMonitorsDelete(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            connectionMonitorName: p.connectionMonitorName,
          },
          callOptions(p)
        );
        return { deleted: true };
      },
    }),
    defineTool({
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: CONNECTION_MONITOR_PATH,
      operationId: "ConnectionMonitors_Get",
      inputSchema: connectionMonitorScopeSchema,
      execute: (p): Promise<ConnectionMonitorResult> =>
        client.connectionMonitorsGet(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            connectionMonitorName: p.connectionMonitorName,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: CONNECTION_MONITOR_PATH,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: connectionMonitorScopeSchema.extend({ body: connectionMonitorBodySchema }),
      execute: (p): Promise<ConnectionMonitorResult> =>
        client.connectionMonitorsCreateOrUpdate(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            connectionMonitorName: p.connectionMonitorName,
            body: p.body as ConnectionMonitor,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: CONNECTION_MONITOR_QUERY_PATH,
      operationId: "ConnectionMonitors_Query",
      inputSchema: connectionMonitorScopeSchema,
      execute: (p): Promise<ConnectionMonitorQueryResult> =>
        client.connectionMonitorsQuery(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            connectionMonitorName: p.connectionMonitorName,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: CONNECTION_MONITOR_START_PATH,
      operationId: "ConnectionMonitors_Start",
      inputSchema: connectionMonitorScopeSchema,
      execute: async (p): Promise<{ started: true }> => {
        await client.connectionMonitorsStart(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            connectionMonitorName: p.connectionMonitorName,
          },
          callOptions(p)
        );
        return { started: true };
      },
    }),
    defineTool({
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: CONNECTION_MONITOR_STOP_PATH,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: connectionMonitorScopeSchema,
      execute: async (p): Promise<{ stopped: true }> => {
        await client.connectionMonitorsStop(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            connectionMonitorName: p.connectionMonitorName,
          },
          callOptions(p)
        );
        return { stopped: true };
      },
    }),
    defineTool({
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: CONNECTIVITY_CHECK_PATH,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherScopeSchema.extend({ body: connectivityBodySchema }),
      execute: (p): Promise<ConnectivityInformation> =>
        client.networkWatchersCheckConnectivity(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as ConnectivityParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: IP_FLOW_VERIFY_PATH,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherScopeSchema.extend({ body: ipFlowVerifyBodySchema }),
      execute: (p): Promise<VerificationIPFlowResult> =>
        client.networkWatchersVerifyIPFlow(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as VerificationIPFlowParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: NEXT_HOP_PATH,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherScopeSchema.extend({ body: nextHopBodySchema }),
      execute: (p): Promise<NextHopResult> =>
        client.networkWatchersGetNextHop(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as NextHopParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: PACKET_CAPTURES_PATH,
      operationId: "PacketCaptures_List",
      inputSchema: watcherScopeSchema,
      execute: (p): Promise<PacketCaptureListResult> =>
        client.packetCapturesList(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: PACKET_CAPTURE_PATH,
      operationId: "PacketCaptures_Delete",
      inputSchema: packetCaptureScopeSchema,
      execute: async (p): Promise<{ deleted: true }> => {
        await client.packetCapturesDelete(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            packetCaptureName: p.packetCaptureName,
          },
          callOptions(p)
        );
        return { deleted: true };
      },
    }),
    defineTool({
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: PACKET_CAPTURE_PATH,
      operationId: "PacketCaptures_Get",
      inputSchema: packetCaptureScopeSchema,
      execute: (p): Promise<PacketCaptureResult> =>
        client.packetCapturesGet(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            packetCaptureName: p.packetCaptureName,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: PACKET_CAPTURE_PATH,
      operationId: "PacketCaptures_Create",
      inputSchema: packetCaptureScopeSchema.extend({ body: packetCaptureBodySchema }),
      execute: (p): Promise<PacketCaptureResult> =>
        client.packetCapturesCreate(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            packetCaptureName: p.packetCaptureName,
            body: p.body as PacketCapture,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: PACKET_CAPTURE_QUERY_PATH,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: packetCaptureScopeSchema,
      execute: (p): Promise<PacketCaptureQueryStatusResult> =>
        client.packetCapturesGetStatus(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            packetCaptureName: p.packetCaptureName,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: PACKET_CAPTURE_STOP_PATH,
      operationId: "PacketCaptures_Stop",
      inputSchema: packetCaptureScopeSchema,
      execute: async (p): Promise<{ stopped: true }> => {
        await client.packetCapturesStop(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            packetCaptureName: p.packetCaptureName,
          },
          callOptions(p)
        );
        return { stopped: true };
      },
    }),
    defineTool({
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: QUERY_FLOW_LOG_PATH,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherScopeSchema.extend({ body: flowLogStatusBodySchema }),
      execute: (p): Promise<FlowLogInformation> =>
        client.networkWatchersGetFlowLogStatus(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as FlowLogStatusParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: QUERY_TROUBLESHOOT_PATH,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherScopeSchema.extend({ body: queryTroubleshootBodySchema }),
      execute: (p): Promise<TroubleshootingResult> =>
        client.networkWatchersGetTroubleshootingResult(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as QueryTroubleshootingParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: SECURITY_GROUP_VIEW_PATH,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherScopeSchema.extend({ body: securityGroupViewBodySchema }),
      execute: (p): Promise<SecurityGroupViewResult> =>
        client.networkWatchersGetVMSecurityRules(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as SecurityGroupViewParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: TOPOLOGY_PATH,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherScopeSchema.extend({ body: topologyBodySchema }),
      execute: (p): Promise<Topology> =>
        client.networkWatchersGetTopology(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as TopologyParameters,
          },
          callOptions(p)
        ),
    }),
    defineTool({
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: TROUBLESHOOT_PATH,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherScopeSchema.extend({ body: troubleshootBodySchema }),
      execute: (p): Promise<TroubleshootingResult> =>
        client.networkWatchersGetTroubleshooting(
          {
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            networkWatcherName: p.networkWatcherName,
            body: p.body as TroubleshootingParameters,
          },
          callOptions(p)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
