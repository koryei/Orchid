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

/** Semantic MCP server exposing every operation of the Azure Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted length for any Azure resource identifier segment. */
const MAX_NAME_LENGTH = 128;
/** Azure resource names never contain separators, control characters or percent escapes. */
const SAFE_NAME = /^[A-Za-z0-9._()-]+$/;
/** API version strings are simple date-like tokens. */
const SAFE_API_VERSION = /^[0-9A-Za-z._-]+$/;
/** Maximum accepted nesting depth for a tool request body. */
const MAX_BODY_DEPTH = 32;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

const nameSchema = (label: string): z.ZodString =>
  z.string().min(1).max(MAX_NAME_LENGTH).regex(SAFE_NAME).describe(label);

const subscriptionId = nameSchema(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription."
);
const apiVersion = z
  .string()
  .min(1)
  .max(32)
  .regex(SAFE_API_VERSION)
  .optional()
  .describe("Client API version, defaults to 2019-11-01.");
const resourceGroupName = nameSchema("The name of the resource group.");
const networkWatcherName = nameSchema("The name of the network watcher.");
const connectionMonitorName = nameSchema("The name of the connection monitor.");
const flowLogName = nameSchema("The name of the flow log resource.");
const packetCaptureName = nameSchema("The name of the packet capture session.");

function inspectPayload(value: unknown, depth: number): string | null {
  if (depth > MAX_BODY_DEPTH) {
    return `Request body exceeds maximum nesting depth of ${MAX_BODY_DEPTH}`;
  }
  if (value === null || typeof value !== "object") {
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const issue = inspectPayload(item, depth + 1);
      if (issue !== null) {
        return issue;
      }
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return `Prototype pollution key blocked in request body: ${key}`;
    }
    const issue = inspectPayload(record[key], depth + 1);
    if (issue !== null) {
      return issue;
    }
  }
  return null;
}

const body = z
  .unknown()
  .superRefine((value, ctx) => {
    const issue = inspectPayload(value, 0);
    if (issue !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  })
  .describe("Request body defined by the OpenAPI operation schema.");

const baseShape = { subscriptionId, apiVersion };
const watcherShape = { ...baseShape, resourceGroupName, networkWatcherName };
const connectionMonitorShape = { ...watcherShape, connectionMonitorName };
const flowLogShape = { ...watcherShape, flowLogName };
const packetCaptureShape = { ...watcherShape, packetCaptureName };

const BEARER_TOKEN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
const SECRET_ASSIGNMENT = /(access_token|refresh_token|token|secret|password|sig)(["']?\s*[:=]\s*["']?)[A-Za-z0-9._~+/=-]{8,}/gi;

function redact(text: string): string {
  return text
    .replace(BEARER_TOKEN, "Bearer [REDACTED]")
    .replace(SECRET_ASSIGNMENT, "$1$2[REDACTED]");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): (client: OrchidClient) => McpTool<Schema> {
  return (client) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) => run(spec.inputSchema, input, (parsed) => spec.execute(client, parsed)),
  });
}

const baseSchema = z.object(baseShape).strict();
const watcherSchema = z.object(watcherShape).strict();
const connectionMonitorSchema = z.object(connectionMonitorShape).strict();
const flowLogSchema = z.object(flowLogShape).strict();
const packetCaptureSchema = z.object(packetCaptureShape).strict();
const watcherBodySchema = z.object({ ...watcherShape, body }).strict();
const connectionMonitorBodySchema = z.object({ ...connectionMonitorShape, body }).strict();
const flowLogBodySchema = z.object({ ...flowLogShape, body }).strict();
const packetCaptureBodySchema = z.object({ ...packetCaptureShape, body }).strict();

type BaseInput = z.infer<typeof baseSchema>;
type WatcherInput = z.infer<typeof watcherSchema>;
type ConnectionMonitorInput = z.infer<typeof connectionMonitorSchema>;
type FlowLogInput = z.infer<typeof flowLogSchema>;
type PacketCaptureInput = z.infer<typeof packetCaptureSchema>;
type WatcherBodyInput = z.infer<typeof watcherBodySchema>;
type ConnectionMonitorBodyInput = z.infer<typeof connectionMonitorBodySchema>;
type FlowLogBodyInput = z.infer<typeof flowLogBodySchema>;
type PacketCaptureBodyInput = z.infer<typeof packetCaptureBodySchema>;

const TOOL_SPECS: readonly ((client: OrchidClient) => McpTool)[] = [
  defineTool<typeof baseSchema>({
    name: "network_watchers_list_all",
    description: "Gets all network watchers by subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_ListAll",
    inputSchema: baseSchema,
    execute: (client, parsed: BaseInput) => client.networkWatchersListAll(parsed),
  }),
  defineTool<typeof watcherSchema>({
    name: "network_watchers_list",
    description: "Gets all network watchers by resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
    operationId: "NetworkWatchers_List",
    inputSchema: watcherSchema,
    execute: (client, parsed: WatcherInput) => client.networkWatchersList(parsed),
  }),
  defineTool<typeof watcherSchema>({
    name: "network_watchers_delete",
    description: "Deletes the specified network watcher resource.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_Delete",
    inputSchema: watcherSchema,
    execute: (client, parsed: WatcherInput) => client.networkWatchersDelete(parsed),
  }),
  defineTool<typeof watcherSchema>({
    name: "network_watchers_get",
    description: "Gets the specified network watcher by resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_Get",
    inputSchema: watcherSchema,
    execute: (client, parsed: WatcherInput) => client.networkWatchersGet(parsed),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_update_tags",
    description: "Updates a network watcher tags.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_UpdateTags",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersUpdateTags(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_create_or_update",
    description: "Creates or updates a network watcher in the specified resource group.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
    operationId: "NetworkWatchers_CreateOrUpdate",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersCreateOrUpdate(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_list_available_providers",
    description: "Lists all available internet service providers for a specified Azure region.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList",
    operationId: "NetworkWatchers_ListAvailableProviders",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersListAvailableProviders(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_azure_reachability_report",
    description: "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport",
    operationId: "NetworkWatchers_GetAzureReachabilityReport",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetAzureReachabilityReport(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_set_flow_log_configuration",
    description: "Configures flow log and traffic analytics (optional) on a specified resource.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog",
    operationId: "NetworkWatchers_SetFlowLogConfiguration",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersSetFlowLogConfiguration(parsed, parsed.body),
  }),
  defineTool<typeof watcherSchema>({
    name: "connection_monitors_list",
    description: "Lists all connection monitors for the specified Network Watcher.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors",
    operationId: "ConnectionMonitors_List",
    inputSchema: watcherSchema,
    execute: (client, parsed: WatcherInput) => client.connectionMonitorsList(parsed),
  }),
  defineTool<typeof connectionMonitorSchema>({
    name: "connection_monitors_delete",
    description: "Deletes the specified connection monitor.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
    operationId: "ConnectionMonitors_Delete",
    inputSchema: connectionMonitorSchema,
    execute: (client, parsed: ConnectionMonitorInput) => client.connectionMonitorsDelete(parsed),
  }),
  defineTool<typeof connectionMonitorSchema>({
    name: "connection_monitors_get",
    description: "Gets a connection monitor by name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
    operationId: "ConnectionMonitors_Get",
    inputSchema: connectionMonitorSchema,
    execute: (client, parsed: ConnectionMonitorInput) => client.connectionMonitorsGet(parsed),
  }),
  defineTool<typeof connectionMonitorBodySchema>({
    name: "connection_monitors_update_tags",
    description: "Update tags of the specified connection monitor.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
    operationId: "ConnectionMonitors_UpdateTags",
    inputSchema: connectionMonitorBodySchema,
    execute: (client, parsed: ConnectionMonitorBodyInput) => client.connectionMonitorsUpdateTags(parsed, parsed.body),
  }),
  defineTool<typeof connectionMonitorBodySchema>({
    name: "connection_monitors_create_or_update",
    description: "Create or update a connection monitor.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}",
    operationId: "ConnectionMonitors_CreateOrUpdate",
    inputSchema: connectionMonitorBodySchema,
    execute: (client, parsed: ConnectionMonitorBodyInput) => client.connectionMonitorsCreateOrUpdate(parsed, parsed.body),
  }),
  defineTool<typeof connectionMonitorSchema>({
    name: "connection_monitors_query",
    description: "Query a snapshot of the most recent connection states.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query",
    operationId: "ConnectionMonitors_Query",
    inputSchema: connectionMonitorSchema,
    execute: (client, parsed: ConnectionMonitorInput) => client.connectionMonitorsQuery(parsed),
  }),
  defineTool<typeof connectionMonitorSchema>({
    name: "connection_monitors_start",
    description: "Starts the specified connection monitor.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start",
    operationId: "ConnectionMonitors_Start",
    inputSchema: connectionMonitorSchema,
    execute: (client, parsed: ConnectionMonitorInput) => client.connectionMonitorsStart(parsed),
  }),
  defineTool<typeof connectionMonitorSchema>({
    name: "connection_monitors_stop",
    description: "Stops the specified connection monitor.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop",
    operationId: "ConnectionMonitors_Stop",
    inputSchema: connectionMonitorSchema,
    execute: (client, parsed: ConnectionMonitorInput) => client.connectionMonitorsStop(parsed),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_check_connectivity",
    description: "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck",
    operationId: "NetworkWatchers_CheckConnectivity",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersCheckConnectivity(parsed, parsed.body),
  }),
  defineTool<typeof watcherSchema>({
    name: "flow_logs_list",
    description: "Lists all flow log resources for the specified Network Watcher.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs",
    operationId: "FlowLogs_List",
    inputSchema: watcherSchema,
    execute: (client, parsed: WatcherInput) => client.flowLogsList(parsed),
  }),
  defineTool<typeof flowLogSchema>({
    name: "flow_logs_delete",
    description: "Deletes the specified flow log resource.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}",
    operationId: "FlowLogs_Delete",
    inputSchema: flowLogSchema,
    execute: (client, parsed: FlowLogInput) => client.flowLogsDelete(parsed),
  }),
  defineTool<typeof flowLogSchema>({
    name: "flow_logs_get",
    description: "Gets a flow log resource by name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}",
    operationId: "FlowLogs_Get",
    inputSchema: flowLogSchema,
    execute: (client, parsed: FlowLogInput) => client.flowLogsGet(parsed),
  }),
  defineTool<typeof flowLogBodySchema>({
    name: "flow_logs_create_or_update",
    description: "Create or update a flow log for the specified network security group.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}",
    operationId: "FlowLogs_CreateOrUpdate",
    inputSchema: flowLogBodySchema,
    execute: (client, parsed: FlowLogBodyInput) => client.flowLogsCreateOrUpdate(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_verify_ip_flow",
    description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify",
    operationId: "NetworkWatchers_VerifyIPFlow",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersVerifyIPFlow(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_network_configuration_diagnostic",
    description: "Gets Network Configuration Diagnostic data to help understand and debug network behavior.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic",
    operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetNetworkConfigurationDiagnostic(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_next_hop",
    description: "Gets the next hop from the specified VM.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop",
    operationId: "NetworkWatchers_GetNextHop",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetNextHop(parsed, parsed.body),
  }),
  defineTool<typeof watcherSchema>({
    name: "packet_captures_list",
    description: "Lists all packet capture sessions within the specified resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
    operationId: "PacketCaptures_List",
    inputSchema: watcherSchema,
    execute: (client, parsed: WatcherInput) => client.packetCapturesList(parsed),
  }),
  defineTool<typeof packetCaptureSchema>({
    name: "packet_captures_delete",
    description: "Deletes the specified packet capture session.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Delete",
    inputSchema: packetCaptureSchema,
    execute: (client, parsed: PacketCaptureInput) => client.packetCapturesDelete(parsed),
  }),
  defineTool<typeof packetCaptureSchema>({
    name: "packet_captures_get",
    description: "Gets a packet capture session by name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Get",
    inputSchema: packetCaptureSchema,
    execute: (client, parsed: PacketCaptureInput) => client.packetCapturesGet(parsed),
  }),
  defineTool<typeof packetCaptureBodySchema>({
    name: "packet_captures_create",
    description: "Create and start a packet capture on the specified VM.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
    operationId: "PacketCaptures_Create",
    inputSchema: packetCaptureBodySchema,
    execute: (client, parsed: PacketCaptureBodyInput) => client.packetCapturesCreate(parsed, parsed.body),
  }),
  defineTool<typeof packetCaptureSchema>({
    name: "packet_captures_get_status",
    description: "Query the status of a running packet capture session.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus",
    operationId: "PacketCaptures_GetStatus",
    inputSchema: packetCaptureSchema,
    execute: (client, parsed: PacketCaptureInput) => client.packetCapturesGetStatus(parsed),
  }),
  defineTool<typeof packetCaptureSchema>({
    name: "packet_captures_stop",
    description: "Stops a specified packet capture session.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop",
    operationId: "PacketCaptures_Stop",
    inputSchema: packetCaptureSchema,
    execute: (client, parsed: PacketCaptureInput) => client.packetCapturesStop(parsed),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_flow_log_status",
    description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus",
    operationId: "NetworkWatchers_GetFlowLogStatus",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetFlowLogStatus(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_troubleshooting_result",
    description: "Get the last completed troubleshooting result on a specified resource.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult",
    operationId: "NetworkWatchers_GetTroubleshootingResult",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetTroubleshootingResult(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_vm_security_rules",
    description: "Gets the configured and effective security group rules on the specified VM.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView",
    operationId: "NetworkWatchers_GetVMSecurityRules",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetVMSecurityRules(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_topology",
    description: "Gets the current network topology by resource group.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology",
    operationId: "NetworkWatchers_GetTopology",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetTopology(parsed, parsed.body),
  }),
  defineTool<typeof watcherBodySchema>({
    name: "network_watchers_get_troubleshooting",
    description: "Initiate troubleshooting on a specified resource.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot",
    operationId: "NetworkWatchers_GetTroubleshooting",
    inputSchema: watcherBodySchema,
    execute: (client, parsed: WatcherBodyInput) => client.networkWatchersGetTroubleshooting(parsed, parsed.body),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_SPECS.map((build) => build(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
