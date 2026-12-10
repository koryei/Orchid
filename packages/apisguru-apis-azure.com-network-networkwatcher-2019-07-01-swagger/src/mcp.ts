import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type Json,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Resolve the OpenAPI metadata (method, path) of a known operation. */
function ep(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return found;
}

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher");

const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const watcherSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("JSON request body as defined by the OpenAPI operation");

const watcherBodySchema = watcherSchema.extend({ body: bodySchema }).strict();

const captureSchema = watcherSchema.extend({ packetCaptureName: packetCaptureNameSchema }).strict();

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Json>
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

function tool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Json>
): McpTool<Schema> {
  const endpoint = ep(operationId);
  return {
    name,
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      "network_watchers_list_all",
      "Gets all network watchers by subscription.",
      "NetworkWatchers_ListAll",
      subscriptionSchema,
      (p) => client.networkWatchersListAll(p)
    ),
    tool(
      "network_watchers_list",
      "Gets all network watchers by resource group.",
      "NetworkWatchers_List",
      groupSchema,
      (p) => client.networkWatchersList(p)
    ),
    tool(
      "network_watchers_get",
      "Gets the specified network watcher by resource group.",
      "NetworkWatchers_Get",
      watcherSchema,
      (p) => client.networkWatchersGet(p)
    ),
    tool(
      "network_watchers_create_or_update",
      "Creates or updates a network watcher in the specified resource group.",
      "NetworkWatchers_CreateOrUpdate",
      watcherBodySchema,
      (p) => client.networkWatchersCreateOrUpdate(p, p.body)
    ),
    tool(
      "network_watchers_update_tags",
      "Updates network watcher tags.",
      "NetworkWatchers_UpdateTags",
      watcherBodySchema,
      (p) => client.networkWatchersUpdateTags(p, p.body)
    ),
    tool(
      "network_watchers_delete",
      "Deletes the specified network watcher resource.",
      "NetworkWatchers_Delete",
      watcherSchema,
      (p) => client.networkWatchersDelete(p)
    ),
    tool(
      "network_watchers_list_available_providers",
      "Lists all available internet service providers for a specified Azure region.",
      "NetworkWatchers_ListAvailableProviders",
      watcherBodySchema,
      (p) => client.networkWatchersListAvailableProviders(p, p.body)
    ),
    tool(
      "network_watchers_get_azure_reachability_report",
      "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      "NetworkWatchers_GetAzureReachabilityReport",
      watcherBodySchema,
      (p) => client.networkWatchersGetAzureReachabilityReport(p, p.body)
    ),
    tool(
      "network_watchers_set_flow_log_configuration",
      "Configures flow log and traffic analytics (optional) on a specified resource.",
      "NetworkWatchers_SetFlowLogConfiguration",
      watcherBodySchema,
      (p) => client.networkWatchersSetFlowLogConfiguration(p, p.body)
    ),
    tool(
      "network_watchers_check_connectivity",
      "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      "NetworkWatchers_CheckConnectivity",
      watcherBodySchema,
      (p) => client.networkWatchersCheckConnectivity(p, p.body)
    ),
    tool(
      "network_watchers_verify_ip_flow",
      "Verifies the IP flow from the specified VM to a location given the currently configured NSG rules.",
      "NetworkWatchers_VerifyIPFlow",
      watcherBodySchema,
      (p) => client.networkWatchersVerifyIpFlow(p, p.body)
    ),
    tool(
      "network_watchers_get_network_configuration_diagnostic",
      "Gets network configuration diagnostic data to understand and debug network behavior.",
      "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      watcherBodySchema,
      (p) => client.networkWatchersGetNetworkConfigurationDiagnostic(p, p.body)
    ),
    tool(
      "network_watchers_get_next_hop",
      "Gets the next hop from the specified VM.",
      "NetworkWatchers_GetNextHop",
      watcherBodySchema,
      (p) => client.networkWatchersGetNextHop(p, p.body)
    ),
    tool(
      "network_watchers_get_flow_log_status",
      "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      "NetworkWatchers_GetFlowLogStatus",
      watcherBodySchema,
      (p) => client.networkWatchersGetFlowLogStatus(p, p.body)
    ),
    tool(
      "network_watchers_get_troubleshooting_result",
      "Gets the last completed troubleshooting result on a specified resource.",
      "NetworkWatchers_GetTroubleshootingResult",
      watcherBodySchema,
      (p) => client.networkWatchersGetTroubleshootingResult(p, p.body)
    ),
    tool(
      "network_watchers_get_vm_security_rules",
      "Gets the configured and effective security group rules on the specified VM.",
      "NetworkWatchers_GetVMSecurityRules",
      watcherBodySchema,
      (p) => client.networkWatchersGetVmSecurityRules(p, p.body)
    ),
    tool(
      "network_watchers_get_topology",
      "Gets the current network topology by resource group.",
      "NetworkWatchers_GetTopology",
      watcherBodySchema,
      (p) => client.networkWatchersGetTopology(p, p.body)
    ),
    tool(
      "network_watchers_get_troubleshooting",
      "Initiates troubleshooting on a specified resource.",
      "NetworkWatchers_GetTroubleshooting",
      watcherBodySchema,
      (p) => client.networkWatchersGetTroubleshooting(p, p.body)
    ),
    tool(
      "packet_captures_list",
      "Lists all packet capture sessions within the specified resource group.",
      "PacketCaptures_List",
      watcherSchema,
      (p) => client.packetCapturesList(p)
    ),
    tool(
      "packet_captures_get",
      "Gets a packet capture session by name.",
      "PacketCaptures_Get",
      captureSchema,
      (p) => client.packetCapturesGet(p)
    ),
    tool(
      "packet_captures_create",
      "Creates and starts a packet capture on the specified VM.",
      "PacketCaptures_Create",
      captureSchema.extend({ body: bodySchema }).strict(),
      (p) => client.packetCapturesCreate(p, p.body)
    ),
    tool(
      "packet_captures_delete",
      "Deletes the specified packet capture session.",
      "PacketCaptures_Delete",
      captureSchema,
      (p) => client.packetCapturesDelete(p)
    ),
    tool(
      "packet_captures_get_status",
      "Queries the status of a running packet capture session.",
      "PacketCaptures_GetStatus",
      captureSchema,
      (p) => client.packetCapturesGetStatus(p)
    ),
    tool(
      "packet_captures_stop",
      "Stops a specified packet capture session.",
      "PacketCaptures_Stop",
      captureSchema,
      (p) => client.packetCapturesStop(p)
    ),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
