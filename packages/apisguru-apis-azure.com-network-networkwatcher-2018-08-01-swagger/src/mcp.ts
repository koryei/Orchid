import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of Azure Network Watcher. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const RESOURCE_GROUP = z.string().min(1).describe("The name of the resource group.");
const WATCHER_NAME = z.string().min(1).describe("The name of the network watcher.");
const CONNECTION_MONITOR_NAME = z.string().min(1).describe("The name of the connection monitor.");
const PACKET_CAPTURE_NAME = z.string().min(1).describe("The name of the packet capture session.");

const watcherPath = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, networkWatcherName: WATCHER_NAME };
const monitorPath = { ...watcherPath, connectionMonitorName: CONNECTION_MONITOR_NAME };
const capturePath = { ...watcherPath, packetCaptureName: PACKET_CAPTURE_NAME };

const subscriptionPath = z.object({ subscriptionId: SUBSCRIPTION }).strict();
const resourceGroupPath = z
  .object({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
  .strict();
const watcherOnly = z.object(watcherPath).strict();
const monitorOnly = z.object(monitorPath).strict();
const captureOnly = z.object(capturePath).strict();

function withBody<PathShape extends z.ZodRawShape, BodyShape extends z.ZodRawShape>(
  pathShape: PathShape,
  bodyShape: BodyShape
) {
  return z.object({ ...pathShape, body: z.object(bodyShape).strict() }).strict();
}

const tagsBody = withBody(watcherPath, { tags: z.record(z.string()).optional() });
const networkWatcherBody = withBody(watcherPath, {
  location: z.string().optional(),
  tags: z.record(z.string()).optional(),
  etag: z.string().optional(),
  properties: z.record(z.unknown()).optional(),
});
const providersBody = withBody(watcherPath, {
  azureLocations: z.array(z.string()).optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  state: z.string().optional(),
});
const reachabilityBody = withBody(watcherPath, {
  providerLocation: z.object({ country: z.string().min(1), state: z.string().optional(), city: z.string().optional() }),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  providers: z.array(z.string()).optional(),
  azureLocations: z.array(z.string()).optional(),
});
const flowLogInformationBody = withBody(watcherPath, {
  targetResourceId: z.string().min(1),
  properties: z
    .object({
      storageId: z.string().min(1),
      enabled: z.boolean(),
      retentionPolicy: z
        .object({ days: z.number().int().optional(), enabled: z.boolean().optional() })
        .strict()
        .optional(),
    })
    .strict(),
  flowAnalyticsConfiguration: z.record(z.unknown()).optional(),
});
const connectionMonitorBody = withBody(monitorPath, {
  location: z.string().optional(),
  tags: z.record(z.string()).optional(),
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
});
const connectivityBody = withBody(watcherPath, {
  source: z.object({ resourceId: z.string().min(1), port: z.number().int().optional() }).strict(),
  destination: z
    .object({ address: z.string().optional(), port: z.number().int().optional(), resourceId: z.string().optional() })
    .strict(),
  protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional(),
  protocolConfiguration: z.record(z.unknown()).optional(),
});
const ipFlowBody = withBody(watcherPath, {
  targetResourceId: z.string().min(1),
  direction: z.enum(["Inbound", "Outbound"]),
  protocol: z.enum(["TCP", "UDP"]),
  localPort: z.string().min(1),
  remotePort: z.string().min(1),
  localIPAddress: z.string().min(1),
  remoteIPAddress: z.string().min(1),
  targetNicResourceId: z.string().optional(),
});
const diagnosticBody = withBody(watcherPath, {
  targetResourceId: z.string().min(1),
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
  verbosityLevel: z.enum(["Normal", "Minimum", "Full"]).optional(),
});
const nextHopBody = withBody(watcherPath, {
  targetResourceId: z.string().min(1),
  sourceIPAddress: z.string().min(1),
  destinationIPAddress: z.string().min(1),
  targetNicResourceId: z.string().optional(),
});
const packetCaptureBody = withBody(capturePath, {
  properties: z
    .object({
      target: z.string().min(1),
      storageLocation: z
        .object({
          storageId: z.string().optional(),
          filePath: z.string().optional(),
          storagePath: z.string().optional(),
        })
        .strict(),
      filters: z.array(z.record(z.unknown())).optional(),
      bytesToCapturePerPacket: z.number().int().optional(),
      timeLimitInSeconds: z.number().int().optional(),
      totalBytesPerSession: z.number().int().optional(),
    })
    .strict(),
});
const targetResourceBody = withBody(watcherPath, { targetResourceId: z.string().min(1) });
const topologyBody = withBody(watcherPath, {
  targetResourceGroupName: z.string().optional(),
  targetVirtualNetwork: z.object({ id: z.string().optional() }).strict().optional(),
  targetSubnet: z.object({ id: z.string().optional() }).strict().optional(),
});
const troubleshootBody = withBody(watcherPath, {
  targetResourceId: z.string().min(1),
  properties: z.object({ storageId: z.string().min(1), storagePath: z.string().min(1) }).strict(),
});

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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
  readonly schema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: (input) => run(definition.schema, input, definition.execute),
  };
}

const COLLECTION_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER_BASE = `${COLLECTION_BASE}/{networkWatcherName}`;
const MONITOR_BASE = `${WATCHER_BASE}/connectionMonitors/{connectionMonitorName}`;
const CAPTURE_BASE = `${WATCHER_BASE}/packetCaptures/{packetCaptureName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      schema: subscriptionPath,
      execute: (parsed) => client.networkWatchersListAll({ subscriptionId: parsed.subscriptionId }),
    }),
    defineTool({
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: COLLECTION_BASE,
      operationId: "NetworkWatchers_List",
      schema: resourceGroupPath,
      execute: (parsed) =>
        client.networkWatchersList({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
        }),
    }),
    defineTool({
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_Delete",
      schema: watcherOnly,
      execute: (parsed) => client.networkWatchersDelete(parsed),
    }),
    defineTool({
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_Get",
      schema: watcherOnly,
      execute: (parsed) => client.networkWatchersGet(parsed),
    }),
    defineTool({
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_UpdateTags",
      schema: tagsBody,
      execute: (parsed) =>
        client.networkWatchersUpdateTags({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: { tags: parsed.body.tags },
        }),
    }),
    defineTool({
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER_BASE,
      operationId: "NetworkWatchers_CreateOrUpdate",
      schema: networkWatcherBody,
      execute: (parsed) =>
        client.networkWatchersCreateOrUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHER_BASE}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      schema: providersBody,
      execute: (parsed) =>
        client.networkWatchersListAvailableProviders({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_get_azure_reachability_report",
      description:
        "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: `${WATCHER_BASE}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      schema: reachabilityBody,
      execute: (parsed) =>
        client.networkWatchersGetAzureReachabilityReport({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      schema: flowLogInformationBody,
      execute: (parsed) =>
        client.networkWatchersSetFlowLogConfiguration({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: `${WATCHER_BASE}/connectionMonitors`,
      operationId: "ConnectionMonitors_List",
      schema: watcherOnly,
      execute: (parsed) => client.connectionMonitorsList(parsed),
    }),
    defineTool({
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: MONITOR_BASE,
      operationId: "ConnectionMonitors_Delete",
      schema: monitorOnly,
      execute: (parsed) => client.connectionMonitorsDelete(parsed),
    }),
    defineTool({
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: MONITOR_BASE,
      operationId: "ConnectionMonitors_Get",
      schema: monitorOnly,
      execute: (parsed) => client.connectionMonitorsGet(parsed),
    }),
    defineTool({
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: MONITOR_BASE,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      schema: connectionMonitorBody,
      execute: (parsed) =>
        client.connectionMonitorsCreateOrUpdate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          connectionMonitorName: parsed.connectionMonitorName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: `${MONITOR_BASE}/query`,
      operationId: "ConnectionMonitors_Query",
      schema: monitorOnly,
      execute: (parsed) => client.connectionMonitorsQuery(parsed),
    }),
    defineTool({
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: `${MONITOR_BASE}/start`,
      operationId: "ConnectionMonitors_Start",
      schema: monitorOnly,
      execute: (parsed) => client.connectionMonitorsStart(parsed),
    }),
    defineTool({
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: `${MONITOR_BASE}/stop`,
      operationId: "ConnectionMonitors_Stop",
      schema: monitorOnly,
      execute: (parsed) => client.connectionMonitorsStop(parsed),
    }),
    defineTool({
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHER_BASE}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      schema: connectivityBody,
      execute: (parsed) =>
        client.networkWatchersCheckConnectivity({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHER_BASE}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      schema: ipFlowBody,
      execute: (parsed) =>
        client.networkWatchersVerifyIPFlow({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_get_network_configuration_diagnostic",
      description: "Get network configuration diagnostic.",
      method: "POST",
      path: `${WATCHER_BASE}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      schema: diagnosticBody,
      execute: (parsed) =>
        client.networkWatchersGetNetworkConfigurationDiagnostic({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHER_BASE}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      schema: nextHopBody,
      execute: (parsed) =>
        client.networkWatchersGetNextHop({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHER_BASE}/packetCaptures`,
      operationId: "PacketCaptures_List",
      schema: watcherOnly,
      execute: (parsed) => client.packetCapturesList(parsed),
    }),
    defineTool({
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: CAPTURE_BASE,
      operationId: "PacketCaptures_Delete",
      schema: captureOnly,
      execute: (parsed) => client.packetCapturesDelete(parsed),
    }),
    defineTool({
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: CAPTURE_BASE,
      operationId: "PacketCaptures_Get",
      schema: captureOnly,
      execute: (parsed) => client.packetCapturesGet(parsed),
    }),
    defineTool({
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: CAPTURE_BASE,
      operationId: "PacketCaptures_Create",
      schema: packetCaptureBody,
      execute: (parsed) =>
        client.packetCapturesCreate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          packetCaptureName: parsed.packetCaptureName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${CAPTURE_BASE}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      schema: captureOnly,
      execute: (parsed) => client.packetCapturesGetStatus(parsed),
    }),
    defineTool({
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${CAPTURE_BASE}/stop`,
      operationId: "PacketCaptures_Stop",
      schema: captureOnly,
      execute: (parsed) => client.packetCapturesStop(parsed),
    }),
    defineTool({
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      schema: targetResourceBody,
      execute: (parsed) =>
        client.networkWatchersGetFlowLogStatus({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      schema: targetResourceBody,
      execute: (parsed) =>
        client.networkWatchersGetTroubleshootingResult({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHER_BASE}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      schema: targetResourceBody,
      execute: (parsed) =>
        client.networkWatchersGetVMSecurityRules({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHER_BASE}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      schema: topologyBody,
      execute: (parsed) =>
        client.networkWatchersGetTopology({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
    }),
    defineTool({
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHER_BASE}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      schema: troubleshootBody,
      execute: (parsed) =>
        client.networkWatchersGetTroubleshooting({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          networkWatcherName: parsed.networkWatcherName,
          body: parsed.body,
        }),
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
