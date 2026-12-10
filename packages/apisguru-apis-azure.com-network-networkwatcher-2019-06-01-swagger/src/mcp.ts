import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID that forms part of every request URI.");
const resourceGroupName = z.string().min(1).describe("The name of the Azure resource group.");
const networkWatcherName = z.string().min(1).describe("The name of the network watcher resource.");
const packetCaptureName = z.string().min(1).describe("The name of the packet capture session.");
const body = z.record(z.unknown()).describe("JSON request body matching the OpenAPI request schema of the operation.");

const subscriptionInput = z.object({ subscriptionId }).strict();
const groupInput = z.object({ subscriptionId, resourceGroupName }).strict();
const watcherInput = z.object({ subscriptionId, resourceGroupName, networkWatcherName }).strict();
const captureInput = z.object({ subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName }).strict();
const watcherBodyInput = z
  .object({ subscriptionId, resourceGroupName, networkWatcherName, body })
  .strict();
const watcherOptionalBodyInput = z
  .object({ subscriptionId, resourceGroupName, networkWatcherName, body: body.optional() })
  .strict();
const captureBodyInput = z
  .object({ subscriptionId, resourceGroupName, networkWatcherName, packetCaptureName, body })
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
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

function asJson(value: unknown): JsonObject {
  return value as JsonObject;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionInput,
      handler: (input) => run(subscriptionInput, input, async (p) => client.listAllNetworkWatchers(p)),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: groupInput,
      handler: (input) => run(groupInput, input, async (p) => client.listNetworkWatchers(p)),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherInput,
      handler: (input) => run(watcherInput, input, async (p) => client.getNetworkWatcher(p)),
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherBodyInput,
      handler: (input) =>
        run(watcherBodyInput, input, async (p) => client.createOrUpdateNetworkWatcher(p, asJson(p.body))),
    },
    {
      name: "network_watchers_update_tags",
      description: "Updates a network watcher tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      operationId: "NetworkWatchers_UpdateTags",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.updateNetworkWatcherTags(p, asJson(p.body))),
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherInput,
      handler: (input) =>
        run(watcherInput, input, async (p) => {
          await client.deleteNetworkWatcher(p);
          return null;
        }),
    },
    {
      name: "network_watchers_list_available_providers",
      description: "Lists all available internet service providers for a specified Azure region.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList",
      operationId: "NetworkWatchers_ListAvailableProviders",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.listAvailableProviders(p, asJson(p.body))),
    },
    {
      name: "network_watchers_get_azure_reachability_report",
      description:
        "Gets the relative latency score for internet service providers from a specified location to Azure regions.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport",
      operationId: "NetworkWatchers_GetAzureReachabilityReport",
      inputSchema: watcherBodyInput,
      handler: (input) =>
        run(watcherBodyInput, input, async (p) => client.getAzureReachabilityReport(p, asJson(p.body))),
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog",
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherBodyInput,
      handler: (input) =>
        run(watcherBodyInput, input, async (p) => client.setFlowLogConfiguration(p, asJson(p.body))),
    },
    {
      name: "network_watchers_check_connectivity",
      description:
        "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck",
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.checkConnectivity(p, asJson(p.body))),
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify",
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.verifyIpFlow(p, asJson(p.body))),
    },
    {
      name: "network_watchers_get_network_configuration_diagnostic",
      description: "Get network configuration diagnostic.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic",
      operationId: "NetworkWatchers_GetNetworkConfigurationDiagnostic",
      inputSchema: watcherBodyInput,
      handler: (input) =>
        run(watcherBodyInput, input, async (p) => client.getNetworkConfigurationDiagnostic(p, asJson(p.body))),
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop",
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.getNextHop(p, asJson(p.body))),
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
      operationId: "PacketCaptures_List",
      inputSchema: watcherInput,
      handler: (input) => run(watcherInput, input, async (p) => client.listPacketCaptures(p)),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      operationId: "PacketCaptures_Get",
      inputSchema: captureInput,
      handler: (input) => run(captureInput, input, async (p) => client.getPacketCapture(p)),
    },
    {
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      operationId: "PacketCaptures_Create",
      inputSchema: captureBodyInput,
      handler: (input) => run(captureBodyInput, input, async (p) => client.createPacketCapture(p, asJson(p.body))),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      operationId: "PacketCaptures_Delete",
      inputSchema: captureInput,
      handler: (input) =>
        run(captureInput, input, async (p) => {
          await client.deletePacketCapture(p);
          return null;
        }),
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus",
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureInput,
      handler: (input) => run(captureInput, input, async (p) => client.getPacketCaptureStatus(p)),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop",
      operationId: "PacketCaptures_Stop",
      inputSchema: captureInput,
      handler: (input) =>
        run(captureInput, input, async (p) => {
          await client.stopPacketCapture(p);
          return null;
        }),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log and traffic analytics (optional) on a specified resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus",
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.getFlowLogStatus(p, asJson(p.body))),
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult",
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherBodyInput,
      handler: (input) =>
        run(watcherBodyInput, input, async (p) => client.getTroubleshootingResult(p, asJson(p.body))),
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView",
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.getVmSecurityRules(p, asJson(p.body))),
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology",
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherOptionalBodyInput,
      handler: (input) =>
        run(watcherOptionalBodyInput, input, async (p) => client.getTopology(p, p.body === undefined ? {} : asJson(p.body))),
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot",
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherBodyInput,
      handler: (input) => run(watcherBodyInput, input, async (p) => client.getTroubleshooting(p, asJson(p.body))),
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
