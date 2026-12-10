import { z } from "zod";
import {
  ApiError,
  NetworkWatcherClient,
  type AvailableProvidersList,
  type AzureReachabilityReport,
  type ClientOptions,
  type ConnectionMonitorListResult,
  type ConnectionMonitorQueryResult,
  type ConnectionMonitorResult,
  type ConnectivityInformation,
  type FlowLogInformation,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";

const WATCHER_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const networkWatcherName = z.string().min(1).describe("The name of the network watcher resource");
const connectionMonitorName = z.string().min(1).describe("The name of the connection monitor");
const packetCaptureName = z.string().min(1).describe("The name of the packet capture session");

const watcherPath = z.object({ subscriptionId, resourceGroupName, networkWatcherName });
const connectionMonitorPath = watcherPath.extend({ connectionMonitorName });
const packetCapturePath = watcherPath.extend({ packetCaptureName });

const tags = z.record(z.string()).describe("Resource tags");
const subResource = z.object({ id: z.string().optional().describe("Resource ID") }).strict();
const provisioningState = z.enum(["Succeeded", "Updating", "Deleting", "Failed"]);
const dateTime = z.string().describe("ISO-8601 date-time string");

const networkWatcherBody = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: tags.optional(),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z
      .object({ provisioningState: provisioningState.optional() })
      .strict()
      .optional()
      .describe("The network watcher properties"),
  })
  .strict();

const tagsObjectBody = z.object({ tags: tags.optional() }).strict();

const availableProvidersListParameters = z
  .object({
    azureLocations: z.array(z.string()).optional().describe("A list of Azure regions"),
    country: z.string().optional().describe("The country for available providers list"),
    state: z.string().optional().describe("The state for available providers list"),
    city: z.string().optional().describe("The city or town for available providers list"),
  })
  .strict();

const reachabilityLocation = z.object({
  country: z.string().min(1).describe("The name of the country"),
  state: z.string().optional().describe("The name of the state"),
  city: z.string().optional().describe("The name of the city or town"),
});

const azureReachabilityReportParameters = z
  .object({
    providerLocation: reachabilityLocation,
    startTime: dateTime.describe("The start time for the Azure reachability report"),
    endTime: dateTime.describe("The end time for the Azure reachability report"),
    azureLocations: z.array(z.string()).optional().describe("Optional Azure regions to scope the query to"),
    providers: z.array(z.string()).optional().describe("List of Internet service providers"),
  })
  .strict();

const flowLogProperties = z.object({
  storageId: z.string().min(1).describe("ID of the storage account which is used to store the flow log"),
  enabled: z.boolean().describe("Flag to enable/disable flow logging"),
  retentionPolicy: z
    .object({
      days: z.number().int().optional().describe("Number of days to retain flow log records"),
      enabled: z.boolean().optional().describe("Flag to enable/disable retention"),
    })
    .strict()
    .optional(),
});

const flowLogInformationBody = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow log"),
    properties: flowLogProperties,
    flowAnalyticsConfiguration: z
      .object({
        networkWatcherFlowAnalyticsConfiguration: z.object({
          enabled: z.boolean().describe("Flag to enable/disable traffic analytics"),
          workspaceId: z.string().min(1).describe("The resource guid of the attached workspace"),
          workspaceRegion: z.string().min(1).describe("The location of the attached workspace"),
          workspaceResourceId: z.string().min(1).describe("Resource Id of the attached workspace"),
        }),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionMonitorBody = z
  .object({
    location: z.string().optional().describe("Connection monitor location"),
    tags: z.record(z.string()).optional().describe("Connection monitor tags"),
    properties: z
      .object({
        source: z.object({
          resourceId: z.string().min(1).describe("The ID of the resource used as the source"),
          port: z.number().int().optional().describe("The source port used by connection monitor"),
        }),
        destination: z.object({
          resourceId: z.string().optional().describe("The ID of the resource used as the destination"),
          address: z.string().optional().describe("Address of the connection monitor destination (IP or domain name)"),
          port: z.number().int().optional().describe("The destination port used by connection monitor"),
        }),
        autoStart: z.boolean().optional().describe("Start automatically once created"),
        monitoringIntervalInSeconds: z.number().int().optional().describe("Monitoring interval in seconds"),
      })
      .strict(),
  })
  .strict();

const connectivityParameters = z
  .object({
    source: z.object({
      resourceId: z.string().min(1).describe("The ID of the resource from which a connectivity check is initiated"),
      port: z.number().int().optional().describe("The source port from which a connectivity check is performed"),
    }),
    destination: z.object({
      resourceId: z.string().optional().describe("The ID of the resource to which a connection attempt is made"),
      address: z.string().optional().describe("The IP address or URI to which a connection attempt is made"),
      port: z.number().int().optional().describe("Port on which check connectivity is performed"),
    }),
    protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional().describe("Network protocol"),
    protocolConfiguration: z
      .object({
        HTTPConfiguration: z
          .object({
            method: z.enum(["Get"]).optional().describe("HTTP method"),
            headers: z.array(z.object({ name: z.string().optional(), value: z.string().optional() })).optional(),
            validStatusCodes: z.array(z.number().int()).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const verificationIPFlowParameters = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the target resource to perform next-hop on"),
    direction: z.enum(["Inbound", "Outbound"]).describe("The direction of the packet as a 5-tuple"),
    protocol: z.enum(["TCP", "UDP"]).describe("Protocol to be verified on"),
    localPort: z.string().min(1).describe("The local port (0-65535 or *)"),
    remotePort: z.string().min(1).describe("The remote port (0-65535 or *)"),
    localIPAddress: z.string().min(1).describe("The local IPv4 address"),
    remoteIPAddress: z.string().min(1).describe("The remote IPv4 address"),
    targetNicResourceId: z.string().optional().describe("The NIC ID when IP forwarding is enabled"),
  })
  .strict();

const nextHopParameters = z
  .object({
    targetResourceId: z.string().min(1).describe("The resource identifier of the target resource"),
    sourceIPAddress: z.string().min(1).describe("The source IP address"),
    destinationIPAddress: z.string().min(1).describe("The destination IP address"),
    targetNicResourceId: z.string().optional().describe("The NIC ID when IP forwarding is enabled"),
  })
  .strict();

const packetCaptureBody = z
  .object({
    properties: z
      .object({
        target: z.string().min(1).describe("The ID of the targeted resource, only VM is currently supported"),
        storageLocation: z.object({
          storageId: z.string().optional().describe("The ID of the storage account to save the capture"),
          storagePath: z.string().optional().describe("The URI of the storage path to save the capture"),
          filePath: z.string().optional().describe("A valid local path on the targeting VM"),
        }),
        bytesToCapturePerPacket: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
        timeLimitInSeconds: z.number().int().optional(),
        filters: z
          .array(
            z.object({
              protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
              localIPAddress: z.string().optional(),
              remoteIPAddress: z.string().optional(),
              localPort: z.string().optional(),
              remotePort: z.string().optional(),
            })
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

const targetResourceIdBody = z.object({
  targetResourceId: z.string().min(1).describe("The target resource ID"),
});

const topologyParameters = z
  .object({
    targetResourceGroupName: z.string().optional().describe("The name of the target resource group"),
    targetVirtualNetwork: subResource.optional().describe("Reference to the target virtual network"),
    targetSubnet: subResource.optional().describe("Reference to the target subnet"),
  })
  .strict();

const troubleshootingParameters = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource to troubleshoot"),
    properties: z.object({
      storageId: z.string().min(1).describe("The ID for the storage account to save the troubleshoot result"),
      storagePath: z.string().min(1).describe("The path to the blob to save the troubleshoot result in"),
    }),
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description:
        "Gets all network watchers by subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: z.object({ subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId }).strict(),
          input,
          async (parsed): Promise<NetworkWatcherListResult> => client.networkWatchersListAll(parsed.subscriptionId)
        ),
    },
    {
      name: "network_watchers_list",
      description:
        "Gets all network watchers by resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      handler: (input) => {
        const schema = z.object({ subscriptionId, resourceGroupName }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkWatcherListResult> =>
            client.networkWatchersList(parsed.subscriptionId, parsed.resourceGroupName)
        );
      },
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group (GET .../networkWatchers/{networkWatcherName}).",
      method: "GET",
      path: WATCHER_ROOT,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherPath.strict(),
      handler: (input) =>
        run(
          watcherPath.strict(),
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.networkWatchersGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName)
        ),
    },
    {
      name: "network_watchers_create_or_update",
      description:
        "Creates or updates a network watcher in the specified resource group (PUT .../networkWatchers/{networkWatcherName}).",
      method: "PUT",
      path: WATCHER_ROOT,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherPath.extend({ body: networkWatcherBody }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: networkWatcherBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.networkWatchersCreateOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags (PATCH .../networkWatchers/{networkWatcherName}).",
      method: "PATCH",
      path: WATCHER_ROOT,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherPath.extend({ body: tagsObjectBody }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: tagsObjectBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.networkWatchersUpdateTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource (DELETE .../networkWatchers/{networkWatcherName}).",
      method: "DELETE",
      path: WATCHER_ROOT,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherPath.strict(),
      handler: (input) =>
        run(watcherPath.strict(), input, async (parsed): Promise<string> => {
          await client.networkWatchersDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName
          );
          return "deleted";
        }),
    },
    {
      name: "network_watchers_list_available_providers",
      description:
        "Lists all available internet service providers for a specified Azure region (POST .../availableProvidersList).",
      method: "POST",
      path: `${WATCHER_ROOT}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherPath.extend({ body: availableProvidersListParameters }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: availableProvidersListParameters }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<AvailableProvidersList> =>
            client.networkWatchersListAvailableProviders(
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
      description:
        "Gets the relative latency score for internet service providers from a location to Azure regions (POST .../azureReachabilityReport).",
      method: "POST",
      path: `${WATCHER_ROOT}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherPath.extend({ body: azureReachabilityReportParameters }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: azureReachabilityReportParameters }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<AzureReachabilityReport> =>
            client.networkWatchersGetAzureReachabilityReport(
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
      description:
        "Configures flow log and traffic analytics on a specified resource (POST .../configureFlowLog).",
      method: "POST",
      path: `${WATCHER_ROOT}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherPath.extend({ body: flowLogInformationBody }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: flowLogInformationBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<FlowLogInformation> =>
            client.networkWatchersSetFlowLogConfiguration(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "connection_monitors_list",
      description:
        "Lists all connection monitors for the specified network watcher (GET .../connectionMonitors).",
      method: "GET",
      path: `${WATCHER_ROOT}/connectionMonitors`,
      operationId: "ConnectionMonitors_List",
      inputSchema: watcherPath.strict(),
      handler: (input) =>
        run(
          watcherPath.strict(),
          input,
          async (parsed): Promise<ConnectionMonitorListResult> =>
            client.connectionMonitorsList(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName
            )
        ),
    },
    {
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name (GET .../connectionMonitors/{connectionMonitorName}).",
      method: "GET",
      path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}`,
      operationId: "ConnectionMonitors_Get",
      inputSchema: connectionMonitorPath.strict(),
      handler: (input) =>
        run(
          connectionMonitorPath.strict(),
          input,
          async (parsed): Promise<ConnectionMonitorResult> =>
            client.connectionMonitorsGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.connectionMonitorName
            )
        ),
    },
    {
      name: "connection_monitors_create_or_update",
      description:
        "Create or update a connection monitor (PUT .../connectionMonitors/{connectionMonitorName}).",
      method: "PUT",
      path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}`,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: connectionMonitorPath.extend({ body: connectionMonitorBody }).strict(),
      handler: (input) => {
        const schema = connectionMonitorPath.extend({ body: connectionMonitorBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<ConnectionMonitorResult> =>
            client.connectionMonitorsCreateOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.connectionMonitorName,
              parsed.body
            )
        );
      },
    },
    {
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor (DELETE .../connectionMonitors/{connectionMonitorName}).",
      method: "DELETE",
      path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}`,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: connectionMonitorPath.strict(),
      handler: (input) =>
        run(connectionMonitorPath.strict(), input, async (parsed): Promise<string> => {
          await client.connectionMonitorsDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.connectionMonitorName
          );
          return "deleted";
        }),
    },
    {
      name: "connection_monitors_query",
      description:
        "Query a snapshot of the most recent connection states (POST .../connectionMonitors/{connectionMonitorName}/query).",
      method: "POST",
      path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}/query`,
      operationId: "ConnectionMonitors_Query",
      inputSchema: connectionMonitorPath.strict(),
      handler: (input) =>
        run(
          connectionMonitorPath.strict(),
          input,
          async (parsed): Promise<ConnectionMonitorQueryResult> =>
            client.connectionMonitorsQuery(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.connectionMonitorName
            )
        ),
    },
    {
      name: "connection_monitors_start",
      description:
        "Starts the specified connection monitor (POST .../connectionMonitors/{connectionMonitorName}/start).",
      method: "POST",
      path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}/start`,
      operationId: "ConnectionMonitors_Start",
      inputSchema: connectionMonitorPath.strict(),
      handler: (input) =>
        run(connectionMonitorPath.strict(), input, async (parsed): Promise<string> => {
          await client.connectionMonitorsStart(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.connectionMonitorName
          );
          return "started";
        }),
    },
    {
      name: "connection_monitors_stop",
      description:
        "Stops the specified connection monitor (POST .../connectionMonitors/{connectionMonitorName}/stop).",
      method: "POST",
      path: `${WATCHER_ROOT}/connectionMonitors/{connectionMonitorName}/stop`,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: connectionMonitorPath.strict(),
      handler: (input) =>
        run(connectionMonitorPath.strict(), input, async (parsed): Promise<string> => {
          await client.connectionMonitorsStop(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.connectionMonitorName
          );
          return "stopped";
        }),
    },
    {
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a VM to a given endpoint (POST .../connectivityCheck).",
      method: "POST",
      path: `${WATCHER_ROOT}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherPath.extend({ body: connectivityParameters }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: connectivityParameters }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<ConnectivityInformation> =>
            client.networkWatchersCheckConnectivity(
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
      description:
        "Verify IP flow from the specified VM given the currently configured NSG rules (POST .../ipFlowVerify).",
      method: "POST",
      path: `${WATCHER_ROOT}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherPath.extend({ body: verificationIPFlowParameters }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: verificationIPFlowParameters }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<VerificationIPFlowResult> =>
            client.networkWatchersVerifyIPFlow(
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
      description: "Gets the next hop from the specified VM (POST .../nextHop).",
      method: "POST",
      path: `${WATCHER_ROOT}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherPath.extend({ body: nextHopParameters }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: nextHopParameters }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<NextHopResult> =>
            client.networkWatchersGetNextHop(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            )
        );
      },
    },
    {
      name: "packet_captures_list",
      description:
        "Lists all packet capture sessions within the specified resource group (GET .../packetCaptures).",
      method: "GET",
      path: `${WATCHER_ROOT}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: watcherPath.strict(),
      handler: (input) =>
        run(
          watcherPath.strict(),
          input,
          async (parsed): Promise<PacketCaptureListResult> =>
            client.packetCapturesList(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName
            )
        ),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name (GET .../packetCaptures/{packetCaptureName}).",
      method: "GET",
      path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}`,
      operationId: "PacketCaptures_Get",
      inputSchema: packetCapturePath.strict(),
      handler: (input) =>
        run(
          packetCapturePath.strict(),
          input,
          async (parsed): Promise<PacketCaptureResult> =>
            client.packetCapturesGet(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            )
        ),
    },
    {
      name: "packet_captures_create",
      description:
        "Create and start a packet capture on the specified VM (PUT .../packetCaptures/{packetCaptureName}).",
      method: "PUT",
      path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}`,
      operationId: "PacketCaptures_Create",
      inputSchema: packetCapturePath.extend({ body: packetCaptureBody }).strict(),
      handler: (input) => {
        const schema = packetCapturePath.extend({ body: packetCaptureBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<PacketCaptureResult> =>
            client.packetCapturesCreate(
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
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session (DELETE .../packetCaptures/{packetCaptureName}).",
      method: "DELETE",
      path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}`,
      operationId: "PacketCaptures_Delete",
      inputSchema: packetCapturePath.strict(),
      handler: (input) =>
        run(packetCapturePath.strict(), input, async (parsed): Promise<string> => {
          await client.packetCapturesDelete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.packetCaptureName
          );
          return "deleted";
        }),
    },
    {
      name: "packet_captures_get_status",
      description:
        "Query the status of a running packet capture session (POST .../packetCaptures/{packetCaptureName}/queryStatus).",
      method: "POST",
      path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: packetCapturePath.strict(),
      handler: (input) =>
        run(
          packetCapturePath.strict(),
          input,
          async (parsed): Promise<PacketCaptureQueryStatusResult> =>
            client.packetCapturesGetStatus(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            )
        ),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session (POST .../packetCaptures/{packetCaptureName}/stop).",
      method: "POST",
      path: `${WATCHER_ROOT}/packetCaptures/{packetCaptureName}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: packetCapturePath.strict(),
      handler: (input) =>
        run(packetCapturePath.strict(), input, async (parsed): Promise<string> => {
          await client.packetCapturesStop(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.packetCaptureName
          );
          return "stopped";
        }),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description:
        "Queries status of flow log and traffic analytics on a specified resource (POST .../queryFlowLogStatus).",
      method: "POST",
      path: `${WATCHER_ROOT}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherPath.extend({ body: targetResourceIdBody }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: targetResourceIdBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<FlowLogInformation> =>
            client.networkWatchersGetFlowLogStatus(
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
      description:
        "Get the last completed troubleshooting result on a specified resource (POST .../queryTroubleshootResult).",
      method: "POST",
      path: `${WATCHER_ROOT}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherPath.extend({ body: targetResourceIdBody }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: targetResourceIdBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshootingResult(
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
      description:
        "Gets the configured and effective security group rules on the specified VM (POST .../securityGroupView).",
      method: "POST",
      path: `${WATCHER_ROOT}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherPath.extend({ body: targetResourceIdBody }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: targetResourceIdBody }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<SecurityGroupViewResult> =>
            client.networkWatchersGetVMSecurityRules(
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
      description: "Gets the current network topology by resource group (POST .../topology).",
      method: "POST",
      path: `${WATCHER_ROOT}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherPath.extend({ body: topologyParameters }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: topologyParameters }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<Topology> =>
            client.networkWatchersGetTopology(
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
      description: "Initiate troubleshooting on a specified resource (POST .../troubleshoot).",
      method: "POST",
      path: `${WATCHER_ROOT}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherPath.extend({ body: troubleshootingParameters }).strict(),
      handler: (input) => {
        const schema = watcherPath.extend({ body: troubleshootingParameters }).strict();
        return run(
          schema,
          input,
          async (parsed): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshooting(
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

export type { ClientOptions };
