import { z } from "zod";
import {
  ApiError,
  NetworkWatcherClient,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkWatcherName = z.string().min(1).describe("The name of the network watcher.");
const connectionMonitorName = z.string().min(1).describe("The name of the connection monitor.");
const packetCaptureName = z.string().min(1).describe("The name of the packet capture session.");

const watcherKey = { subscriptionId, resourceGroupName, networkWatcherName } as const;
const connectionMonitorKey = { ...watcherKey, connectionMonitorName } as const;
const packetCaptureKey = { ...watcherKey, packetCaptureName } as const;

const body = (description: string) =>
  z
    .custom<JsonObject>(
      (value) => typeof value === "object" && value !== null && !Array.isArray(value),
      "Body must be a JSON object"
    )
    .describe(description);

const subscriptionSchema = z.object({ subscriptionId }).strict();
const watcherSchema = z.object(watcherKey).strict();
const watcherBodySchema = (description: string) =>
  z.object({ ...watcherKey, body: body(description) }).strict();
const connectionMonitorSchema = z.object(connectionMonitorKey).strict();
const connectionMonitorBodySchema = z
  .object({
    ...connectionMonitorKey,
    body: body("Parameters that define the operation to create a connection monitor."),
  })
  .strict();
const packetCaptureSchema = z.object(packetCaptureKey).strict();
const packetCaptureBodySchema = z
  .object({
    ...packetCaptureKey,
    body: body("Parameters that define the create packet capture operation."),
  })
  .strict();
const watcherTagsSchema = z
  .object({ ...watcherKey, body: body("Tags object for patch operations.") })
  .strict();
const watcherCreateSchema = z
  .object({
    ...watcherKey,
    body: body("Parameters that define the network watcher resource."),
  })
  .strict();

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

function defineTool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  schema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const RG_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${RG_PREFIX}/{networkWatcherName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "network_watchers_list_all",
        description: "Gets all network watchers by subscription.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
        operationId: "NetworkWatchers_ListAll",
      },
      subscriptionSchema,
      (p): Promise<NetworkWatcherListResult> => client.networkWatchersListAll(p.subscriptionId)
    ),
    defineTool(
      {
        name: "network_watchers_list",
        description: "Gets all network watchers by resource group.",
        method: "GET",
        path: RG_PREFIX,
        operationId: "NetworkWatchers_List",
      },
      watcherSchema,
      (p): Promise<NetworkWatcherListResult> =>
        client.networkWatchersList(p.resourceGroupName, p.subscriptionId)
    ),
    defineTool(
      {
        name: "network_watchers_delete",
        description: "Deletes the specified network watcher resource.",
        method: "DELETE",
        path: WATCHER,
        operationId: "NetworkWatchers_Delete",
      },
      watcherSchema,
      async (p): Promise<null> => {
        await client.networkWatchersDelete(p.resourceGroupName, p.networkWatcherName, p.subscriptionId);
        return null;
      }
    ),
    defineTool(
      {
        name: "network_watchers_get",
        description: "Gets the specified network watcher by resource group.",
        method: "GET",
        path: WATCHER,
        operationId: "NetworkWatchers_Get",
      },
      watcherSchema,
      (p): Promise<NetworkWatcher> =>
        client.networkWatchersGet(p.resourceGroupName, p.networkWatcherName, p.subscriptionId)
    ),
    defineTool(
      {
        name: "network_watchers_update_tags",
        description: "Updates network watcher tags.",
        method: "PATCH",
        path: WATCHER,
        operationId: "NetworkWatchers_UpdateTags",
      },
      watcherTagsSchema,
      (p): Promise<NetworkWatcher> =>
        client.networkWatchersUpdateTags(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_create_or_update",
        description: "Creates or updates a network watcher in the specified resource group.",
        method: "PUT",
        path: WATCHER,
        operationId: "NetworkWatchers_CreateOrUpdate",
      },
      watcherCreateSchema,
      (p): Promise<NetworkWatcher> =>
        client.networkWatchersCreateOrUpdate(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_list_available_providers",
        description: "Lists all available internet service providers for a specified Azure region.",
        method: "POST",
        path: `${WATCHER}/availableProvidersList`,
        operationId: "NetworkWatchers_ListAvailableProviders",
      },
      watcherBodySchema("Parameters that scope the list of available providers."),
      (p): Promise<JsonObject> =>
        client.networkWatchersListAvailableProviders(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_get_azure_reachability_report",
        description:
          "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
        method: "POST",
        path: `${WATCHER}/azureReachabilityReport`,
        operationId: "NetworkWatchers_GetAzureReachabilityReport",
      },
      watcherBodySchema("Parameters that determine Azure reachability report configuration."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetAzureReachabilityReport(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_set_flow_log_configuration",
        description: "Configures flow log and traffic analytics (optional) on a specified resource.",
        method: "POST",
        path: `${WATCHER}/configureFlowLog`,
        operationId: "NetworkWatchers_SetFlowLogConfiguration",
      },
      watcherBodySchema("Parameters that define the configuration of flow log."),
      (p): Promise<JsonObject> =>
        client.networkWatchersSetFlowLogConfiguration(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "connection_monitors_list",
        description: "Lists all connection monitors for the specified Network Watcher.",
        method: "GET",
        path: `${WATCHER}/connectionMonitors`,
        operationId: "ConnectionMonitors_List",
      },
      watcherSchema,
      (p): Promise<JsonObject> =>
        client.connectionMonitorsList(p.resourceGroupName, p.networkWatcherName, p.subscriptionId)
    ),
    defineTool(
      {
        name: "connection_monitors_delete",
        description: "Deletes the specified connection monitor.",
        method: "DELETE",
        path: `${WATCHER}/connectionMonitors/{connectionMonitorName}`,
        operationId: "ConnectionMonitors_Delete",
      },
      connectionMonitorSchema,
      async (p): Promise<null> => {
        await client.connectionMonitorsDelete(
          p.resourceGroupName,
          p.networkWatcherName,
          p.connectionMonitorName,
          p.subscriptionId
        );
        return null;
      }
    ),
    defineTool(
      {
        name: "connection_monitors_get",
        description: "Gets a connection monitor by name.",
        method: "GET",
        path: `${WATCHER}/connectionMonitors/{connectionMonitorName}`,
        operationId: "ConnectionMonitors_Get",
      },
      connectionMonitorSchema,
      (p): Promise<JsonObject> =>
        client.connectionMonitorsGet(
          p.resourceGroupName,
          p.networkWatcherName,
          p.connectionMonitorName,
          p.subscriptionId
        )
    ),
    defineTool(
      {
        name: "connection_monitors_create_or_update",
        description: "Create or update a connection monitor.",
        method: "PUT",
        path: `${WATCHER}/connectionMonitors/{connectionMonitorName}`,
        operationId: "ConnectionMonitors_CreateOrUpdate",
      },
      connectionMonitorBodySchema,
      (p): Promise<JsonObject> =>
        client.connectionMonitorsCreateOrUpdate(
          p.resourceGroupName,
          p.networkWatcherName,
          p.connectionMonitorName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "connection_monitors_query",
        description: "Query a snapshot of the most recent connection states.",
        method: "POST",
        path: `${WATCHER}/connectionMonitors/{connectionMonitorName}/query`,
        operationId: "ConnectionMonitors_Query",
      },
      connectionMonitorSchema,
      (p): Promise<JsonObject> =>
        client.connectionMonitorsQuery(
          p.resourceGroupName,
          p.networkWatcherName,
          p.connectionMonitorName,
          p.subscriptionId
        )
    ),
    defineTool(
      {
        name: "connection_monitors_start",
        description: "Starts the specified connection monitor.",
        method: "POST",
        path: `${WATCHER}/connectionMonitors/{connectionMonitorName}/start`,
        operationId: "ConnectionMonitors_Start",
      },
      connectionMonitorSchema,
      async (p): Promise<null> => {
        await client.connectionMonitorsStart(
          p.resourceGroupName,
          p.networkWatcherName,
          p.connectionMonitorName,
          p.subscriptionId
        );
        return null;
      }
    ),
    defineTool(
      {
        name: "connection_monitors_stop",
        description: "Stops the specified connection monitor.",
        method: "POST",
        path: `${WATCHER}/connectionMonitors/{connectionMonitorName}/stop`,
        operationId: "ConnectionMonitors_Stop",
      },
      connectionMonitorSchema,
      async (p): Promise<null> => {
        await client.connectionMonitorsStop(
          p.resourceGroupName,
          p.networkWatcherName,
          p.connectionMonitorName,
          p.subscriptionId
        );
        return null;
      }
    ),
    defineTool(
      {
        name: "network_watchers_check_connectivity",
        description:
          "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
        method: "POST",
        path: `${WATCHER}/connectivityCheck`,
        operationId: "NetworkWatchers_CheckConnectivity",
      },
      watcherBodySchema("Parameters that determine how the connectivity check will be performed."),
      (p): Promise<JsonObject> =>
        client.networkWatchersCheckConnectivity(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_verify_ip_flow",
        description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
        method: "POST",
        path: `${WATCHER}/ipFlowVerify`,
        operationId: "NetworkWatchers_VerifyIPFlow",
      },
      watcherBodySchema("Parameters that define the IP flow to be verified."),
      (p): Promise<JsonObject> =>
        client.networkWatchersVerifyIpFlow(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_get_network_configuration_diagnostic",
        description: "Get network configuration diagnostic.",
        method: "POST",
        path: `${WATCHER}/networkConfigurationDiagnostic`,
        operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      },
      watcherBodySchema("Parameters to get network configuration diagnostic."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetNetworkConfigurationDiagnostic(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_get_next_hop",
        description: "Gets the next hop from the specified VM.",
        method: "POST",
        path: `${WATCHER}/nextHop`,
        operationId: "NetworkWatchers_GetNextHop",
      },
      watcherBodySchema("Parameters that define the source and destination endpoint."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetNextHop(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "packet_captures_list",
        description: "Lists all packet capture sessions within the specified resource group.",
        method: "GET",
        path: `${WATCHER}/packetCaptures`,
        operationId: "PacketCaptures_List",
      },
      watcherSchema,
      (p): Promise<JsonObject> =>
        client.packetCapturesList(p.resourceGroupName, p.networkWatcherName, p.subscriptionId)
    ),
    defineTool(
      {
        name: "packet_captures_delete",
        description: "Deletes the specified packet capture session.",
        method: "DELETE",
        path: `${WATCHER}/packetCaptures/{packetCaptureName}`,
        operationId: "PacketCaptures_Delete",
      },
      packetCaptureSchema,
      async (p): Promise<null> => {
        await client.packetCapturesDelete(
          p.resourceGroupName,
          p.networkWatcherName,
          p.packetCaptureName,
          p.subscriptionId
        );
        return null;
      }
    ),
    defineTool(
      {
        name: "packet_captures_get",
        description: "Gets a packet capture session by name.",
        method: "GET",
        path: `${WATCHER}/packetCaptures/{packetCaptureName}`,
        operationId: "PacketCaptures_Get",
      },
      packetCaptureSchema,
      (p): Promise<JsonObject> =>
        client.packetCapturesGet(
          p.resourceGroupName,
          p.networkWatcherName,
          p.packetCaptureName,
          p.subscriptionId
        )
    ),
    defineTool(
      {
        name: "packet_captures_create",
        description: "Create and start a packet capture on the specified VM.",
        method: "PUT",
        path: `${WATCHER}/packetCaptures/{packetCaptureName}`,
        operationId: "PacketCaptures_Create",
      },
      packetCaptureBodySchema,
      (p): Promise<JsonObject> =>
        client.packetCapturesCreate(
          p.resourceGroupName,
          p.networkWatcherName,
          p.packetCaptureName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "packet_captures_get_status",
        description: "Query the status of a running packet capture session.",
        method: "POST",
        path: `${WATCHER}/packetCaptures/{packetCaptureName}/queryStatus`,
        operationId: "PacketCaptures_GetStatus",
      },
      packetCaptureSchema,
      (p): Promise<JsonObject> =>
        client.packetCapturesGetStatus(
          p.resourceGroupName,
          p.networkWatcherName,
          p.packetCaptureName,
          p.subscriptionId
        )
    ),
    defineTool(
      {
        name: "packet_captures_stop",
        description: "Stops a specified packet capture session.",
        method: "POST",
        path: `${WATCHER}/packetCaptures/{packetCaptureName}/stop`,
        operationId: "PacketCaptures_Stop",
      },
      packetCaptureSchema,
      async (p): Promise<null> => {
        await client.packetCapturesStop(
          p.resourceGroupName,
          p.networkWatcherName,
          p.packetCaptureName,
          p.subscriptionId
        );
        return null;
      }
    ),
    defineTool(
      {
        name: "network_watchers_get_flow_log_status",
        description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
        method: "POST",
        path: `${WATCHER}/queryFlowLogStatus`,
        operationId: "NetworkWatchers_GetFlowLogStatus",
      },
      watcherBodySchema("Parameters that define a resource to query flow log status."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetFlowLogStatus(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_get_troubleshooting_result",
        description: "Get the last completed troubleshooting result on a specified resource.",
        method: "POST",
        path: `${WATCHER}/queryTroubleshootResult`,
        operationId: "NetworkWatchers_GetTroubleshootingResult",
      },
      watcherBodySchema("Parameters that define the resource to query the troubleshooting result."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetTroubleshootingResult(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_get_vm_security_rules",
        description: "Gets the configured and effective security group rules on the specified VM.",
        method: "POST",
        path: `${WATCHER}/securityGroupView`,
        operationId: "NetworkWatchers_GetVMSecurityRules",
      },
      watcherBodySchema("Parameters that define the VM to check security groups for."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetVmSecurityRules(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_get_topology",
        description: "Gets the current network topology by resource group.",
        method: "POST",
        path: `${WATCHER}/topology`,
        operationId: "NetworkWatchers_GetTopology",
      },
      watcherBodySchema("Parameters that define the representation of topology."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetTopology(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
    defineTool(
      {
        name: "network_watchers_get_troubleshooting",
        description: "Initiate troubleshooting on a specified resource.",
        method: "POST",
        path: `${WATCHER}/troubleshoot`,
        operationId: "NetworkWatchers_GetTroubleshooting",
      },
      watcherBodySchema("Parameters that define the resource to troubleshoot."),
      (p): Promise<JsonObject> =>
        client.networkWatchersGetTroubleshooting(
          p.resourceGroupName,
          p.networkWatcherName,
          p.subscriptionId,
          p.body
        )
    ),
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
