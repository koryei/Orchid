/**
 * Semantic MCP server for the Azure Network Watcher management API.
 *
 * One tool per OpenAPI operation. Each tool's strict Zod input schema is
 * generated from the operation's path template (plus an optional body schema),
 * so the catalogue stays in lockstep with {@link SDK_ENDPOINTS} without a
 * hand-written schema per endpoint.
 */
import { z } from "zod";
import { ApiError, NetworkWatcherClient, SDK_ENDPOINTS } from "./client";
import { expandPath } from "./security";
import { assertBoundedInput, redact } from "./mcp-head";
import {
  availableProvidersListParametersSchema,
  azureReachabilityReportParametersSchema,
  connectivityParametersSchema,
  flowLogInformationSchema,
  inputSchemaFor,
  networkWatcherSchema,
  nextHopParametersSchema,
  packetCaptureSchema,
  tagsObjectSchema,
  targetResourceIdSchema,
  topologyParametersSchema,
  troubleshootingParametersSchema,
  verificationIpFlowParametersSchema,
} from "./mcp-schemas";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Guard, validate and execute one tool call, mapping every failure to a result. */
async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertBoundedInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** One tool: `[name, description, operationId, body schema or null]`. */
type ToolRow = readonly [string, string, string, z.ZodTypeAny | null];

const TOOL_ROWS: readonly ToolRow[] = [
  ["network_watchers_list_all", "Gets all network watchers by subscription.", "NetworkWatchers_ListAll", null],
  ["network_watchers_list", "Gets all network watchers by resource group.", "NetworkWatchers_List", null],
  ["network_watchers_delete", "Deletes the specified network watcher resource.", "NetworkWatchers_Delete", null],
  ["network_watchers_get", "Gets the specified network watcher by resource group.", "NetworkWatchers_Get", null],
  ["network_watchers_update_tags", "Updates a network watcher tags.", "NetworkWatchers_UpdateTags", tagsObjectSchema],
  [
    "network_watchers_create_or_update",
    "Creates or updates a network watcher in the specified resource group.",
    "NetworkWatchers_CreateOrUpdate",
    networkWatcherSchema,
  ],
  [
    "network_watchers_list_available_providers",
    "Lists all available internet service providers for a specified Azure region.",
    "NetworkWatchers_ListAvailableProviders",
    availableProvidersListParametersSchema,
  ],
  [
    "network_watchers_get_azure_reachability_report",
    "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
    "NetworkWatchers_GetAzureReachabilityReport",
    azureReachabilityReportParametersSchema,
  ],
  [
    "network_watchers_set_flow_log_configuration",
    "Configures flow log on a specified resource.",
    "NetworkWatchers_SetFlowLogConfiguration",
    flowLogInformationSchema,
  ],
  [
    "network_watchers_check_connectivity",
    "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
    "NetworkWatchers_CheckConnectivity",
    connectivityParametersSchema,
  ],
  [
    "network_watchers_verify_ip_flow",
    "Verifies IP flow from the specified VM to a location given the currently configured NSG rules.",
    "NetworkWatchers_VerifyIPFlow",
    verificationIpFlowParametersSchema,
  ],
  [
    "network_watchers_get_next_hop",
    "Gets the next hop from the specified VM.",
    "NetworkWatchers_GetNextHop",
    nextHopParametersSchema,
  ],
  [
    "packet_captures_list",
    "Lists all packet capture sessions within the specified resource group.",
    "PacketCaptures_List",
    null,
  ],
  ["packet_captures_delete", "Deletes the specified packet capture session.", "PacketCaptures_Delete", null],
  ["packet_captures_get", "Gets a packet capture session by name.", "PacketCaptures_Get", null],
  [
    "packet_captures_create",
    "Creates and starts a packet capture on the specified VM.",
    "PacketCaptures_Create",
    packetCaptureSchema,
  ],
  [
    "packet_captures_get_status",
    "Queries the status of a running packet capture session.",
    "PacketCaptures_GetStatus",
    null,
  ],
  ["packet_captures_stop", "Stops a specified packet capture session.", "PacketCaptures_Stop", null],
  [
    "network_watchers_get_flow_log_status",
    "Queries status of flow log on a specified resource.",
    "NetworkWatchers_GetFlowLogStatus",
    targetResourceIdSchema,
  ],
  [
    "network_watchers_get_troubleshooting_result",
    "Get the last completed troubleshooting result on a specified resource.",
    "NetworkWatchers_GetTroubleshootingResult",
    targetResourceIdSchema,
  ],
  [
    "network_watchers_get_vm_security_rules",
    "Gets the configured and effective security group rules on the specified VM.",
    "NetworkWatchers_GetVMSecurityRules",
    targetResourceIdSchema,
  ],
  [
    "network_watchers_get_topology",
    "Gets the current network topology by resource group.",
    "NetworkWatchers_GetTopology",
    topologyParametersSchema,
  ],
  [
    "network_watchers_get_troubleshooting",
    "Initiate troubleshooting on a specified resource.",
    "NetworkWatchers_GetTroubleshooting",
    troubleshootingParametersSchema,
  ],
];

const ENDPOINT_BY_OPERATION_ID = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

/** Bind one table row to a client: schema from the path, handler to the SDK. */
function buildTool(client: NetworkWatcherClient, row: ToolRow): McpTool {
  const [name, description, operationId, body] = row;
  const endpoint = ENDPOINT_BY_OPERATION_ID.get(operationId);
  const path = endpoint?.path ?? "";
  const method = endpoint?.method ?? "GET";
  const names = Array.from(path.matchAll(/\{(\w+)\}/g), (match) => match[1] ?? "");
  const schema = inputSchemaFor(path, body);
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (params: Record<string, unknown>) => {
        const args = names.map((key) => params[key]);
        return client.invoke(method, expandPath(path, args), body === null ? undefined : params["body"]);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkWatcherClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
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
