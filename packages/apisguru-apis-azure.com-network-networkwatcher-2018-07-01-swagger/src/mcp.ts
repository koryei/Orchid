import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AvailableProvidersList,
  type AzureReachabilityReport,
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
import { MAX_BODY_DEPTH, MAX_BODY_LENGTH, MAX_PARAM_LENGTH, isPrototypeKey } from "./security";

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

/** The MCP server identifier. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-07-01-swagger";
/** The MCP server version. */
export const SERVER_VERSION = "0.0.1";

/** Any JSON value accepted in an Azure request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:\.\.|%2e|%2f|%5c|[\\/])/i;

/**
 * Reject prototype-polluting keys and payloads nested deeper than
 * {@link MAX_BODY_DEPTH}. Runs on the raw input so a `__proto__` key cannot be
 * swallowed by object construction before the check happens.
 */
function hasForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_BODY_DEPTH) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  const entries: readonly (readonly [string, unknown])[] = Array.isArray(value)
    ? value.map((item: unknown, index: number): readonly [string, unknown] => [String(index), item])
    : Object.entries(value as Record<string, unknown>);
  for (const [key, child] of entries) {
    if (isPrototypeKey(key) || hasForbiddenKey(child, depth + 1)) {
      return true;
    }
  }
  return false;
}

function bodySize(value: unknown): number {
  try {
    const text = JSON.stringify(value);
    return typeof text === "string" ? text.length : Number.POSITIVE_INFINITY;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const jsonBody = z
  .custom<Record<string, unknown>>(
    (value) => isPlainObject(value) && !hasForbiddenKey(value) && bodySize(value) <= MAX_BODY_LENGTH,
    { message: "Invalid body: forbidden key, excessive nesting or oversized payload" }
  )
  .describe("JSON request body exactly as documented by the OpenAPI operation.");

function pathParam(description: string, name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), { message: `Illegal control character in ${name}` })
    .refine((value) => !TRAVERSAL.test(value), { message: `Illegal traversal sequence in ${name}` })
    .describe(description);
}

const subscriptionField = pathParam(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription.",
  "subscriptionId"
);
const resourceGroupField = pathParam("The name of the resource group.", "resourceGroupName");
const watcherField = pathParam("The name of the network watcher.", "networkWatcherName");
const monitorField = pathParam("The name of the connection monitor.", "connectionMonitorName");
const captureField = pathParam("The name of the packet capture session.", "packetCaptureName");

const tagsRecord = z
  .custom<Record<string, string>>(
    (value) =>
      isPlainObject(value) &&
      !hasForbiddenKey(value) &&
      Object.entries(value).every(
        ([key, entry]) => !isPrototypeKey(key) && typeof entry === "string" && entry.length <= MAX_PARAM_LENGTH
      ),
    { message: "Invalid tags: forbidden key or oversized value" }
  )
  .describe("Resource tags.");

const subOnly = z.object({ subscriptionId: subscriptionField }).strict();
const groupOnly = z.object({ subscriptionId: subscriptionField, resourceGroupName: resourceGroupField }).strict();
const watcherOnly = z
  .object({ subscriptionId: subscriptionField, resourceGroupName: resourceGroupField, networkWatcherName: watcherField })
  .strict();
const monitorOnly = z
  .object({
    subscriptionId: subscriptionField,
    resourceGroupName: resourceGroupField,
    networkWatcherName: watcherField,
    connectionMonitorName: monitorField,
  })
  .strict();
const captureOnly = z
  .object({
    subscriptionId: subscriptionField,
    resourceGroupName: resourceGroupField,
    networkWatcherName: watcherField,
    packetCaptureName: captureField,
  })
  .strict();
const watcherBody = watcherOnly.extend({ body: jsonBody }).strict();
const watcherOptionalBody = watcherOnly.extend({ body: jsonBody.optional() }).strict();
const monitorBody = monitorOnly.extend({ body: jsonBody }).strict();
const captureBody = captureOnly.extend({ body: jsonBody }).strict();
const tagsBody = watcherOnly
  .extend({ body: z.object({ tags: tagsRecord.optional() }).strict() })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "ok" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function scrubMessage(message: string): string {
  return message.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const summary = error.issues
      .map((issue) => `${issue.path.length > 0 ? issue.path.join(".") : "input"}: ${issue.code}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${summary}` }], isError: true };
  }
  const message = scrubMessage(error instanceof Error ? error.message : "Unknown error");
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

interface Operation<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const MONITORS = `${WATCHERS}/connectionMonitors/{connectionMonitorName}`;
const CAPTURES = `${WATCHERS}/packetCaptures/{packetCaptureName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  function tool<Schema extends z.ZodTypeAny>(op: Operation<Schema>): McpTool {
    return {
      name: op.name,
      description: op.description,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: op.inputSchema,
      handler: (input) => run(op.inputSchema, input, (parsed) => op.execute(client, parsed)),
    };
  }

  return [
    tool({
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subOnly,
      execute: (c, p): Promise<NetworkWatcherListResult> => c.listAllNetworkWatchers(p.subscriptionId),
    }),
    tool({
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: groupOnly,
      execute: (c, p): Promise<NetworkWatcherListResult> => c.listNetworkWatchers(p.subscriptionId, p.resourceGroupName),
    }),
    tool({
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHERS,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherOnly,
      execute: (c, p): Promise<void> => c.deleteNetworkWatcher(p.subscriptionId, p.resourceGroupName, p.networkWatcherName),
    }),
    tool({
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHERS,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherOnly,
      execute: (c, p): Promise<NetworkWatcher> => c.getNetworkWatcher(p.subscriptionId, p.resourceGroupName, p.networkWatcherName),
    }),
    tool({
      name: "network_watchers_update_tags",
      description: "Updates network watcher tags.",
      method: "PATCH",
      path: WATCHERS,
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: tagsBody,
      execute: (c, p): Promise<NetworkWatcher> =>
        c.updateNetworkWatcherTags(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHERS,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherBody,
      execute: (c, p): Promise<NetworkWatcher> =>
        c.createOrUpdateNetworkWatcher(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: `${WATCHERS}/availableProvidersList`,
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherBody,
      execute: (c, p): Promise<AvailableProvidersList> =>
        c.listAvailableProviders(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_get_azure_reachability_report",
      description: "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: `${WATCHERS}/azureReachabilityReport`,
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherBody,
      execute: (c, p): Promise<AzureReachabilityReport> =>
        c.getAzureReachabilityReport(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherBody,
      execute: (c, p): Promise<FlowLogInformation> =>
        c.setFlowLogConfiguration(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "connection_monitors_list",
      description: "Lists all connection monitors for the specified Network Watcher.",
      method: "GET",
      path: `${WATCHERS}/connectionMonitors`,
      operationId: "ConnectionMonitors_List",
      inputSchema: watcherOnly,
      execute: (c, p): Promise<ConnectionMonitorListResult> =>
        c.listConnectionMonitors(p.subscriptionId, p.resourceGroupName, p.networkWatcherName),
    }),
    tool({
      name: "connection_monitors_delete",
      description: "Deletes the specified connection monitor.",
      method: "DELETE",
      path: MONITORS,
      operationId: "ConnectionMonitors_Delete",
      inputSchema: monitorOnly,
      execute: (c, p): Promise<void> =>
        c.deleteConnectionMonitor(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.connectionMonitorName),
    }),
    tool({
      name: "connection_monitors_get",
      description: "Gets a connection monitor by name.",
      method: "GET",
      path: MONITORS,
      operationId: "ConnectionMonitors_Get",
      inputSchema: monitorOnly,
      execute: (c, p): Promise<ConnectionMonitorResult> =>
        c.getConnectionMonitor(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.connectionMonitorName),
    }),
    tool({
      name: "connection_monitors_create_or_update",
      description: "Create or update a connection monitor.",
      method: "PUT",
      path: MONITORS,
      operationId: "ConnectionMonitors_CreateOrUpdate",
      inputSchema: monitorBody,
      execute: (c, p): Promise<ConnectionMonitorResult> =>
        c.createOrUpdateConnectionMonitor(
          p.subscriptionId,
          p.resourceGroupName,
          p.networkWatcherName,
          p.connectionMonitorName,
          p.body
        ),
    }),
    tool({
      name: "connection_monitors_query",
      description: "Query a snapshot of the most recent connection states.",
      method: "POST",
      path: `${MONITORS}/query`,
      operationId: "ConnectionMonitors_Query",
      inputSchema: monitorOnly,
      execute: (c, p): Promise<ConnectionMonitorQueryResult> =>
        c.queryConnectionMonitor(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.connectionMonitorName),
    }),
    tool({
      name: "connection_monitors_start",
      description: "Starts the specified connection monitor.",
      method: "POST",
      path: `${MONITORS}/start`,
      operationId: "ConnectionMonitors_Start",
      inputSchema: monitorOnly,
      execute: (c, p): Promise<void> =>
        c.startConnectionMonitor(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.connectionMonitorName),
    }),
    tool({
      name: "connection_monitors_stop",
      description: "Stops the specified connection monitor.",
      method: "POST",
      path: `${MONITORS}/stop`,
      operationId: "ConnectionMonitors_Stop",
      inputSchema: monitorOnly,
      execute: (c, p): Promise<void> =>
        c.stopConnectionMonitor(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.connectionMonitorName),
    }),
    tool({
      name: "network_watchers_check_connectivity",
      description: "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: `${WATCHERS}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherBody,
      execute: (c, p): Promise<ConnectivityInformation> =>
        c.checkConnectivity(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHERS}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherBody,
      execute: (c, p): Promise<VerificationIPFlowResult> =>
        c.verifyIPFlow(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_get_network_configuration_diagnostic",
      description: "Get network configuration diagnostic.",
      method: "POST",
      path: `${WATCHERS}/networkConfigurationDiagnostic`,
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: watcherBody,
      execute: (c, p): Promise<NetworkConfigurationDiagnosticResponse> =>
        c.getNetworkConfigurationDiagnostic(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHERS}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherBody,
      execute: (c, p): Promise<NextHopResult> =>
        c.getNextHop(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHERS}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: watcherOnly,
      execute: (c, p): Promise<PacketCaptureListResult> =>
        c.listPacketCaptures(p.subscriptionId, p.resourceGroupName, p.networkWatcherName),
    }),
    tool({
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: CAPTURES,
      operationId: "PacketCaptures_Delete",
      inputSchema: captureOnly,
      execute: (c, p): Promise<void> =>
        c.deletePacketCapture(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.packetCaptureName),
    }),
    tool({
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: CAPTURES,
      operationId: "PacketCaptures_Get",
      inputSchema: captureOnly,
      execute: (c, p): Promise<PacketCaptureResult> =>
        c.getPacketCapture(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.packetCaptureName),
    }),
    tool({
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: CAPTURES,
      operationId: "PacketCaptures_Create",
      inputSchema: captureBody,
      execute: (c, p): Promise<PacketCaptureResult> =>
        c.createPacketCapture(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.packetCaptureName, p.body),
    }),
    tool({
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${CAPTURES}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureOnly,
      execute: (c, p): Promise<PacketCaptureQueryStatusResult> =>
        c.getPacketCaptureStatus(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.packetCaptureName),
    }),
    tool({
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${CAPTURES}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: captureOnly,
      execute: (c, p): Promise<void> =>
        c.stopPacketCapture(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.packetCaptureName),
    }),
    tool({
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherBody,
      execute: (c, p): Promise<FlowLogInformation> =>
        c.getFlowLogStatus(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherBody,
      execute: (c, p): Promise<TroubleshootingResult> =>
        c.getTroubleshootingResult(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHERS}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherBody,
      execute: (c, p): Promise<SecurityGroupViewResult> =>
        c.getVMSecurityRules(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHERS}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherOptionalBody,
      execute: (c, p): Promise<Topology> =>
        c.getTopology(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
    }),
    tool({
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherBody,
      execute: (c, p): Promise<TroubleshootingResult> =>
        c.getTroubleshooting(p.subscriptionId, p.resourceGroupName, p.networkWatcherName, p.body),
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
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
