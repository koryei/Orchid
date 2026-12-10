import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ConnectionMonitorParams,
  type JsonObject,
  type NetworkWatcherParams,
  type PacketCaptureParams,
  type ResourceGroupParams,
  type SubscriptionParams,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-04-01-swagger";
const SERVER_VERSION = "1.0.0";

const P_WATCHERS_ALL = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers";
const P_WATCHERS_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const P_WATCHER = `${P_WATCHERS_RG}/{networkWatcherName}`;
const P_WATCHER_CM = `${P_WATCHER}/connectionMonitors`;
const P_WATCHER_CM_ONE = `${P_WATCHER_CM}/{connectionMonitorName}`;
const P_WATCHER_PC = `${P_WATCHER}/packetCaptures`;
const P_WATCHER_PC_ONE = `${P_WATCHER_PC}/{packetCaptureName}`;

const PATH_PARAM_HELP: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription credentials which uniquely identify the Microsoft Azure subscription",
  resourceGroupName: "The name of the resource group",
  networkWatcherName: "The name of the network watcher resource",
  connectionMonitorName: "The name of the connection monitor",
  packetCaptureName: "The name of the packet capture session",
};

type Invoke = (
  client: OrchidClient,
  params: Record<string, string>,
  body: JsonObject | undefined
) => Promise<unknown>;

interface OperationDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly string[];
  readonly hasBody: boolean;
  readonly invoke: Invoke;
}

function required(params: Record<string, string>, key: string): string {
  const value = params[key];
  if (value === undefined || value === "") {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return value;
}

function subscription(params: Record<string, string>): SubscriptionParams {
  const apiVersion = params.apiVersion;
  return apiVersion === undefined
    ? { subscriptionId: required(params, "subscriptionId") }
    : { subscriptionId: required(params, "subscriptionId"), apiVersion };
}

function resourceGroup(params: Record<string, string>): ResourceGroupParams {
  return { ...subscription(params), resourceGroupName: required(params, "resourceGroupName") };
}

function watcher(params: Record<string, string>): NetworkWatcherParams {
  return { ...resourceGroup(params), networkWatcherName: required(params, "networkWatcherName") };
}

function monitor(params: Record<string, string>): ConnectionMonitorParams {
  return { ...watcher(params), connectionMonitorName: required(params, "connectionMonitorName") };
}

function capture(params: Record<string, string>): PacketCaptureParams {
  return { ...watcher(params), packetCaptureName: required(params, "packetCaptureName") };
}

function payload(body: JsonObject | undefined): JsonObject {
  if (body === undefined) {
    throw new Error("Missing request body");
  }
  return body;
}

const SUB: readonly string[] = ["subscriptionId"];
const RG: readonly string[] = ["subscriptionId", "resourceGroupName"];
const NW: readonly string[] = [...RG, "networkWatcherName"];
const CM: readonly string[] = [...NW, "connectionMonitorName"];
const PC: readonly string[] = [...NW, "packetCaptureName"];

const OPERATIONS: readonly OperationDef[] = [
  {
    name: "network_watchers_list_all",
    description: "Gets all network watchers by subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers).",
    method: "GET",
    path: P_WATCHERS_ALL,
    operationId: "NetworkWatchers_ListAll",
    pathParams: SUB,
    hasBody: false,
    invoke: (c, p) => c.networkWatchersListAll(subscription(p)),
  },
  {
    name: "network_watchers_list",
    description: "Gets all network watchers by resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers).",
    method: "GET",
    path: P_WATCHERS_RG,
    operationId: "NetworkWatchers_List",
    pathParams: RG,
    hasBody: false,
    invoke: (c, p) => c.networkWatchersList(resourceGroup(p)),
  },
  {
    name: "network_watchers_delete",
    description: "Deletes the specified network watcher resource (DELETE .../networkWatchers/{networkWatcherName}).",
    method: "DELETE",
    path: P_WATCHER,
    operationId: "NetworkWatchers_Delete",
    pathParams: NW,
    hasBody: false,
    invoke: (c, p) => c.networkWatchersDelete(watcher(p)),
  },
  {
    name: "network_watchers_get",
    description: "Gets the specified network watcher by resource group (GET .../networkWatchers/{networkWatcherName}).",
    method: "GET",
    path: P_WATCHER,
    operationId: "NetworkWatchers_Get",
    pathParams: NW,
    hasBody: false,
    invoke: (c, p) => c.networkWatchersGet(watcher(p)),
  },
  {
    name: "network_watchers_update_tags",
    description: "Updates network watcher tags (PATCH .../networkWatchers/{networkWatcherName}).",
    method: "PATCH",
    path: P_WATCHER,
    operationId: "NetworkWatchers_UpdateTags",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersUpdateTags(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_create_or_update",
    description: "Creates or updates a network watcher in the specified resource group (PUT .../networkWatchers/{networkWatcherName}).",
    method: "PUT",
    path: P_WATCHER,
    operationId: "NetworkWatchers_CreateOrUpdate",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersCreateOrUpdate(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_list_available_providers",
    description: "Lists all available internet service providers for a specified Azure region (POST .../availableProvidersList).",
    method: "POST",
    path: `${P_WATCHER}/availableProvidersList`,
    operationId: "NetworkWatchers_ListAvailableProviders",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersListAvailableProviders(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_get_azure_reachability_report",
    description: "Gets the relative latency score for internet service providers from a specified location to Azure regions (POST .../azureReachabilityReport).",
    method: "POST",
    path: `${P_WATCHER}/azureReachabilityReport`,
    operationId: "NetworkWatchers_GetAzureReachabilityReport",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetAzureReachabilityReport(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_set_flow_log_configuration",
    description: "Configures flow log and traffic analytics on a specified resource (POST .../configureFlowLog).",
    method: "POST",
    path: `${P_WATCHER}/configureFlowLog`,
    operationId: "NetworkWatchers_SetFlowLogConfiguration",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersSetFlowLogConfiguration(watcher(p), payload(b)),
  },
  {
    name: "connection_monitors_list",
    description: "Lists all connection monitors for the specified network watcher (GET .../connectionMonitors).",
    method: "GET",
    path: P_WATCHER_CM,
    operationId: "ConnectionMonitors_List",
    pathParams: NW,
    hasBody: false,
    invoke: (c, p) => c.connectionMonitorsList(watcher(p)),
  },
  {
    name: "connection_monitors_delete",
    description: "Deletes the specified connection monitor (DELETE .../connectionMonitors/{connectionMonitorName}).",
    method: "DELETE",
    path: P_WATCHER_CM_ONE,
    operationId: "ConnectionMonitors_Delete",
    pathParams: CM,
    hasBody: false,
    invoke: (c, p) => c.connectionMonitorsDelete(monitor(p)),
  },
  {
    name: "connection_monitors_get",
    description: "Gets a connection monitor by name (GET .../connectionMonitors/{connectionMonitorName}).",
    method: "GET",
    path: P_WATCHER_CM_ONE,
    operationId: "ConnectionMonitors_Get",
    pathParams: CM,
    hasBody: false,
    invoke: (c, p) => c.connectionMonitorsGet(monitor(p)),
  },
  {
    name: "connection_monitors_create_or_update",
    description: "Creates or updates a connection monitor (PUT .../connectionMonitors/{connectionMonitorName}).",
    method: "PUT",
    path: P_WATCHER_CM_ONE,
    operationId: "ConnectionMonitors_CreateOrUpdate",
    pathParams: CM,
    hasBody: true,
    invoke: (c, p, b) => c.connectionMonitorsCreateOrUpdate(monitor(p), payload(b)),
  },
  {
    name: "connection_monitors_query",
    description: "Queries a snapshot of the most recent connection states (POST .../connectionMonitors/{connectionMonitorName}/query).",
    method: "POST",
    path: `${P_WATCHER_CM_ONE}/query`,
    operationId: "ConnectionMonitors_Query",
    pathParams: CM,
    hasBody: false,
    invoke: (c, p) => c.connectionMonitorsQuery(monitor(p)),
  },
  {
    name: "connection_monitors_start",
    description: "Starts the specified connection monitor (POST .../connectionMonitors/{connectionMonitorName}/start).",
    method: "POST",
    path: `${P_WATCHER_CM_ONE}/start`,
    operationId: "ConnectionMonitors_Start",
    pathParams: CM,
    hasBody: false,
    invoke: (c, p) => c.connectionMonitorsStart(monitor(p)),
  },
  {
    name: "connection_monitors_stop",
    description: "Stops the specified connection monitor (POST .../connectionMonitors/{connectionMonitorName}/stop).",
    method: "POST",
    path: `${P_WATCHER_CM_ONE}/stop`,
    operationId: "ConnectionMonitors_Stop",
    pathParams: CM,
    hasBody: false,
    invoke: (c, p) => c.connectionMonitorsStop(monitor(p)),
  },
  {
    name: "network_watchers_check_connectivity",
    description: "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint (POST .../connectivityCheck).",
    method: "POST",
    path: `${P_WATCHER}/connectivityCheck`,
    operationId: "NetworkWatchers_CheckConnectivity",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersCheckConnectivity(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_verify_ip_flow",
    description: "Verifies IP flow from the specified VM to a location given the currently configured NSG rules (POST .../ipFlowVerify).",
    method: "POST",
    path: `${P_WATCHER}/ipFlowVerify`,
    operationId: "NetworkWatchers_VerifyIPFlow",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersVerifyIPFlow(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_get_network_configuration_diagnostic",
    description: "Gets the network configuration diagnostic for a target resource (POST .../networkConfigurationDiagnostic).",
    method: "POST",
    path: `${P_WATCHER}/networkConfigurationDiagnostic`,
    operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetNetworkConfigurationDiagnostic(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_get_next_hop",
    description: "Gets the next hop from the specified VM (POST .../nextHop).",
    method: "POST",
    path: `${P_WATCHER}/nextHop`,
    operationId: "NetworkWatchers_GetNextHop",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetNextHop(watcher(p), payload(b)),
  },
  {
    name: "packet_captures_list",
    description: "Lists all packet capture sessions within the specified resource group (GET .../packetCaptures).",
    method: "GET",
    path: P_WATCHER_PC,
    operationId: "PacketCaptures_List",
    pathParams: NW,
    hasBody: false,
    invoke: (c, p) => c.packetCapturesList(watcher(p)),
  },
  {
    name: "packet_captures_delete",
    description: "Deletes the specified packet capture session (DELETE .../packetCaptures/{packetCaptureName}).",
    method: "DELETE",
    path: P_WATCHER_PC_ONE,
    operationId: "PacketCaptures_Delete",
    pathParams: PC,
    hasBody: false,
    invoke: (c, p) => c.packetCapturesDelete(capture(p)),
  },
  {
    name: "packet_captures_get",
    description: "Gets a packet capture session by name (GET .../packetCaptures/{packetCaptureName}).",
    method: "GET",
    path: P_WATCHER_PC_ONE,
    operationId: "PacketCaptures_Get",
    pathParams: PC,
    hasBody: false,
    invoke: (c, p) => c.packetCapturesGet(capture(p)),
  },
  {
    name: "packet_captures_create",
    description: "Creates and starts a packet capture on the specified VM (PUT .../packetCaptures/{packetCaptureName}).",
    method: "PUT",
    path: P_WATCHER_PC_ONE,
    operationId: "PacketCaptures_Create",
    pathParams: PC,
    hasBody: true,
    invoke: (c, p, b) => c.packetCapturesCreate(capture(p), payload(b)),
  },
  {
    name: "packet_captures_get_status",
    description: "Queries the status of a running packet capture session (POST .../packetCaptures/{packetCaptureName}/queryStatus).",
    method: "POST",
    path: `${P_WATCHER_PC_ONE}/queryStatus`,
    operationId: "PacketCaptures_GetStatus",
    pathParams: PC,
    hasBody: false,
    invoke: (c, p) => c.packetCapturesGetStatus(capture(p)),
  },
  {
    name: "packet_captures_stop",
    description: "Stops a specified packet capture session (POST .../packetCaptures/{packetCaptureName}/stop).",
    method: "POST",
    path: `${P_WATCHER_PC_ONE}/stop`,
    operationId: "PacketCaptures_Stop",
    pathParams: PC,
    hasBody: false,
    invoke: (c, p) => c.packetCapturesStop(capture(p)),
  },
  {
    name: "network_watchers_get_flow_log_status",
    description: "Queries status of flow log and traffic analytics on a specified resource (POST .../queryFlowLogStatus).",
    method: "POST",
    path: `${P_WATCHER}/queryFlowLogStatus`,
    operationId: "NetworkWatchers_GetFlowLogStatus",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetFlowLogStatus(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_get_troubleshooting_result",
    description: "Gets the last completed troubleshooting result on a specified resource (POST .../queryTroubleshootResult).",
    method: "POST",
    path: `${P_WATCHER}/queryTroubleshootResult`,
    operationId: "NetworkWatchers_GetTroubleshootingResult",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetTroubleshootingResult(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_get_vm_security_rules",
    description: "Gets the configured and effective security group rules on the specified VM (POST .../securityGroupView).",
    method: "POST",
    path: `${P_WATCHER}/securityGroupView`,
    operationId: "NetworkWatchers_GetVMSecurityRules",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetVMSecurityRules(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_get_topology",
    description: "Gets the current network topology by resource group (POST .../topology).",
    method: "POST",
    path: `${P_WATCHER}/topology`,
    operationId: "NetworkWatchers_GetTopology",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetTopology(watcher(p), payload(b)),
  },
  {
    name: "network_watchers_get_troubleshooting",
    description: "Initiates troubleshooting on a specified resource (POST .../troubleshoot).",
    method: "POST",
    path: `${P_WATCHER}/troubleshoot`,
    operationId: "NetworkWatchers_GetTroubleshooting",
    pathParams: NW,
    hasBody: true,
    invoke: (c, p, b) => c.networkWatchersGetTroubleshooting(watcher(p), payload(b)),
  },
];

function buildSchema(pathParams: readonly string[], hasBody: boolean): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version (defaults to 2019-04-01)"),
  };
  for (const param of pathParams) {
    shape[param] = z
      .string()
      .min(1)
      .describe(PATH_PARAM_HELP[param] ?? `Path parameter ${param}`);
  }
  if (hasBody) {
    shape.body = z
      .record(z.unknown())
      .describe("JSON request body defined by the OpenAPI operation");
  }
  return z.object(shape).strict();
}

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

function buildTool(client: OrchidClient, def: OperationDef): McpTool {
  const schema = buildSchema(def.pathParams, def.hasBody);
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const params: Record<string, string> = {};
      for (const key of def.pathParams) {
        const value = data[key];
        if (typeof value === "string") {
          params[key] = value;
        }
      }
      const apiVersion = data.apiVersion;
      if (typeof apiVersion === "string") {
        params.apiVersion = apiVersion;
      }
      const body = data.body as JsonObject | undefined;
      try {
        return textResult(await def.invoke(client, params, body));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((def) => buildTool(client, def));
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
