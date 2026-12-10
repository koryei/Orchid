import { z } from "zod";
import { ApiError, OrchidClient, type Json } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Network Watcher RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const WATCHERS = `${RG}/providers/Microsoft.Network/networkWatchers`;
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const MONITORS = `${WATCHER}/connectionMonitors`;
const MONITOR = `${MONITORS}/{connectionMonitorName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");
const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher");
const connectionMonitorNameSchema = z.string().min(1).describe("The name of the connection monitor");
const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, defaults to 2018-11-01");

const jsonBodySchema = z
  .record(z.unknown())
  .describe("JSON request body exactly as defined by the OpenAPI operation");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const watcherSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const watcherBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    apiVersion: apiVersionSchema,
    body: jsonBodySchema,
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

const monitorBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    connectionMonitorName: connectionMonitorNameSchema,
    apiVersion: apiVersionSchema,
    body: jsonBodySchema,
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

const captureBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
    apiVersion: apiVersionSchema,
    body: jsonBodySchema,
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Network/networkWatchers`,
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) => run(subscriptionSchema, input, (p) => client.networkWatchersListAll(p)),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: WATCHERS,
      operationId: "NetworkWatchers_List",
      inputSchema: watcherSchema,
      handler: (input) => run(watcherSchema, input, (p) => client.networkWatchersList(p)),
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersCreateOrUpdate(p, p.body as Json)),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherSchema,
      handler: (input) => run(watcherSchema, input, (p) => client.networkWatchersGet(p)),
    },
    {
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: WATCHER,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersUpdateTags(p, p.body as Json)),
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHER,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherSchema,
      handler: (input) => run(watcherSchema, input, (p) => client.networkWatchersDelete(p)),
    },
    {
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHER}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersListAvailableProviders(p, p.body as Json)),
    },
    {
      name: "network_watchers_get_azure_reachability_report",
      description: "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: `${WATCHER}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersGetAzureReachabilityReport(p, p.body as Json)),
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersSetFlowLogConfiguration(p, p.body as Json)),
    },
    {
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: MONITORS,
      operationId: "ConnectionMonitors_List",
      inputSchema: watcherSchema,
      handler: (input) => run(watcherSchema, input, (p) => client.connectionMonitorsList(p)),
    },
    {
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: MONITOR,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: monitorBodySchema,
      handler: (input) =>
        run(monitorBodySchema, input, (p) => client.connectionMonitorsCreateOrUpdate(p, p.body as Json)),
    },
    {
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: MONITOR,
      operationId: "ConnectionMonitors_Get",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, (p) => client.connectionMonitorsGet(p)),
    },
    {
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: MONITOR,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, (p) => client.connectionMonitorsDelete(p)),
    },
    {
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: `${MONITOR}/query`,
      operationId: "ConnectionMonitors_Query",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, (p) => client.connectionMonitorsQuery(p)),
    },
    {
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: `${MONITOR}/start`,
      operationId: "ConnectionMonitors_Start",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, (p) => client.connectionMonitorsStart(p)),
    },
    {
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: `${MONITOR}/stop`,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: monitorSchema,
      handler: (input) => run(monitorSchema, input, (p) => client.connectionMonitorsStop(p)),
    },
    {
      name: "network_watchers_check_connectivity",
      description: "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHER}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersCheckConnectivity(p, p.body as Json)),
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHER}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherBodySchema,
      handler: (input) => run(watcherBodySchema, input, (p) => client.networkWatchersVerifyIPFlow(p, p.body as Json)),
    },
    {
      name: "network_watchers_get_network_configuration_diagnostic",
      description: "Get network configuration diagnostic.",
      method: "POST",
      path: `${WATCHER}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) =>
          client.networkWatchersGetNetworkConfigurationDiagnostic(p, p.body as Json)
        ),
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHER}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherBodySchema,
      handler: (input) => run(watcherBodySchema, input, (p) => client.networkWatchersGetNextHop(p, p.body as Json)),
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: CAPTURES,
      operationId: "PacketCaptures_List",
      inputSchema: watcherSchema,
      handler: (input) => run(watcherSchema, input, (p) => client.packetCapturesList(p)),
    },
    {
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: CAPTURE,
      operationId: "PacketCaptures_Create",
      inputSchema: captureBodySchema,
      handler: (input) => run(captureBodySchema, input, (p) => client.packetCapturesCreate(p, p.body as Json)),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: CAPTURE,
      operationId: "PacketCaptures_Get",
      inputSchema: captureSchema,
      handler: (input) => run(captureSchema, input, (p) => client.packetCapturesGet(p)),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: CAPTURE,
      operationId: "PacketCaptures_Delete",
      inputSchema: captureSchema,
      handler: (input) => run(captureSchema, input, (p) => client.packetCapturesDelete(p)),
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${CAPTURE}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureSchema,
      handler: (input) => run(captureSchema, input, (p) => client.packetCapturesGetStatus(p)),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${CAPTURE}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: captureSchema,
      handler: (input) => run(captureSchema, input, (p) => client.packetCapturesStop(p)),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHER}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersGetFlowLogStatus(p, p.body as Json)),
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersGetTroubleshootingResult(p, p.body as Json)),
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHER}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersGetVMSecurityRules(p, p.body as Json)),
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHER}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherBodySchema,
      handler: (input) => run(watcherBodySchema, input, (p) => client.networkWatchersGetTopology(p, p.body as Json)),
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHER}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherBodySchema,
      handler: (input) =>
        run(watcherBodySchema, input, (p) => client.networkWatchersGetTroubleshooting(p, p.body as Json)),
    },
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
