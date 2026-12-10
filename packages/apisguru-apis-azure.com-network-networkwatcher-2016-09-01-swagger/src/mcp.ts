import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FlowLogInformation,
  type FlowLogStatusParameters,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type NextHopParameters,
  type NextHopResult,
  type PacketCapture,
  type PacketCaptureListResult,
  type PacketCaptureQueryStatusResult,
  type PacketCaptureResult,
  type QueryTroubleshootingParameters,
  type SecurityGroupViewParameters,
  type SecurityGroupViewResult,
  type Topology,
  type TopologyParameters,
  type TroubleshootingParameters,
  type TroubleshootingResult,
  type VerificationIPFlowParameters,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2016-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Azure subscription credentials (path: subscriptionId)");
const resourceGroupName = z.string().min(1).describe("The name of the resource group (path: resourceGroupName)");
const networkWatcherName = z.string().min(1).describe("The name of the network watcher (path: networkWatcherName)");
const packetCaptureName = z.string().min(1).describe("The name of the packet capture session (path: packetCaptureName)");

const networkWatcherBody = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z.object({}).strict().optional().describe("The network watcher properties"),
  })
  .strict()
  .describe("Parameters that define the network watcher resource");

const flowLogInformationBody = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow logging"),
    properties: z
      .object({
        storageId: z.string().min(1).describe("ID of the storage account which is used to store the flow log"),
        enabled: z.boolean().describe("Flag to enable/disable flow logging"),
        retentionPolicy: z
          .object({
            days: z.number().int().optional().describe("Number of days to retain flow log records"),
            enabled: z.boolean().optional().describe("Flag to enable/disable retention"),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const flowLogStatusBody = z
  .object({ targetResourceId: z.string().min(1).describe("The target resource where getting the flow logging status") })
  .strict();

const verifyIpFlowBody = z
  .object({
    targetResourceId: z.string().min(1),
    direction: z.enum(["Inbound", "Outbound"]),
    protocol: z.enum(["TCP", "UDP"]),
    localPort: z.string().min(1),
    remotePort: z.string().min(1),
    localIPAddress: z.string().min(1),
    remoteIPAddress: z.string().min(1),
    targetNicResourceId: z.string().optional(),
  })
  .strict();

const nextHopBody = z
  .object({
    targetResourceId: z.string().min(1),
    sourceIPAddress: z.string().min(1),
    destinationIPAddress: z.string().min(1),
    targetNicResourceId: z.string().optional(),
  })
  .strict();

const packetCaptureBody = z
  .object({
    properties: z
      .object({
        target: z.string().min(1).describe("The ID of the targeted resource, only VM is currently supported"),
        storageLocation: z
          .object({
            filePath: z.string().optional(),
            storageId: z.string().optional(),
            storagePath: z.string().optional(),
          })
          .strict(),
        filters: z
          .array(
            z
              .object({
                localIPAddress: z.string().optional(),
                localPort: z.string().optional(),
                protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
                remoteIPAddress: z.string().optional(),
                remotePort: z.string().optional(),
              })
              .strict()
          )
          .optional(),
        bytesToCapturePerPacket: z.number().int().optional(),
        timeLimitInSeconds: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
      })
      .strict(),
  })
  .strict();

const queryTroubleshootingBody = z
  .object({ targetResourceId: z.string().min(1).describe("The target resource ID to query the troubleshooting result") })
  .strict();

const securityGroupViewBody = z
  .object({ targetResourceId: z.string().min(1).describe("ID of the target VM") })
  .strict();

const topologyBody = z
  .object({ targetResourceGroupName: z.string().min(1).describe("The name of the target resource group") })
  .strict();

const troubleshootingBody = z
  .object({
    targetResourceId: z.string().min(1).describe("The target resource to troubleshoot"),
    properties: z
      .object({
        storageId: z.string().min(1).describe("The ID for the storage account to save the troubleshoot result"),
        storagePath: z.string().min(1).describe("The path to the blob to save the troubleshoot result in"),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: z.object({ subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId }).strict(),
          input,
          (parsed): Promise<NetworkWatcherListResult> => client.networkWatchersListAll(parsed.subscriptionId)
        ),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: z.object({ resourceGroupName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, subscriptionId }).strict(),
          input,
          (parsed): Promise<NetworkWatcherListResult> =>
            client.networkWatchersList(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource (long-running operation) from DELETE .../networkWatchers/{networkWatcherName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      operationId: "NetworkWatchers_Delete",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId }).strict(),
          input,
          (parsed): Promise<void> =>
            client.networkWatchersDelete(parsed.resourceGroupName, parsed.networkWatcherName, parsed.subscriptionId)
        ),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group from GET .../networkWatchers/{networkWatcherName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      operationId: "NetworkWatchers_Get",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId }).strict(),
          input,
          (parsed): Promise<NetworkWatcher> =>
            client.networkWatchersGet(parsed.resourceGroupName, parsed.networkWatcherName, parsed.subscriptionId)
        ),
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group from PUT .../networkWatchers/{networkWatcherName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}",
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: networkWatcherBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: networkWatcherBody }).strict(),
          input,
          (parsed): Promise<NetworkWatcher> =>
            client.networkWatchersCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body
            )
        ),
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log on a specified resource from POST .../networkWatchers/{networkWatcherName}/configureFlowLog.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog",
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: flowLogInformationBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: flowLogInformationBody }).strict(),
          input,
          (parsed): Promise<FlowLogInformation> =>
            client.networkWatchersSetFlowLogConfiguration(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body
            )
        ),
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules from POST .../networkWatchers/{networkWatcherName}/ipFlowVerify.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify",
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: verifyIpFlowBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: verifyIpFlowBody }).strict(),
          input,
          (parsed): Promise<VerificationIPFlowResult> =>
            client.networkWatchersVerifyIPFlow(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body as VerificationIPFlowParameters
            )
        ),
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM from POST .../networkWatchers/{networkWatcherName}/nextHop.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop",
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: nextHopBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: nextHopBody }).strict(),
          input,
          (parsed): Promise<NextHopResult> =>
            client.networkWatchersGetNextHop(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body as NextHopParameters
            )
        ),
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group from GET .../networkWatchers/{networkWatcherName}/packetCaptures.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures",
      operationId: "PacketCaptures_List",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId }).strict(),
          input,
          (parsed): Promise<PacketCaptureListResult> =>
            client.packetCapturesList(parsed.resourceGroupName, parsed.networkWatcherName, parsed.subscriptionId)
        ),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session from DELETE .../packetCaptures/{packetCaptureName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      operationId: "PacketCaptures_Delete",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
          input,
          (parsed): Promise<void> =>
            client.packetCapturesDelete(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name from GET .../packetCaptures/{packetCaptureName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      operationId: "PacketCaptures_Get",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
          input,
          (parsed): Promise<PacketCaptureResult> =>
            client.packetCapturesGet(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM from PUT .../packetCaptures/{packetCaptureName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}",
      operationId: "PacketCaptures_Create",
      inputSchema: z
        .object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId, body: packetCaptureBody })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId, body: packetCaptureBody })
            .strict(),
          input,
          (parsed): Promise<PacketCaptureResult> =>
            client.packetCapturesCreate(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName,
              parsed.subscriptionId,
              parsed.body as PacketCapture
            )
        ),
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session from POST .../packetCaptures/{packetCaptureName}/queryStatus.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus",
      operationId: "PacketCaptures_GetStatus",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
          input,
          (parsed): Promise<PacketCaptureQueryStatusResult> =>
            client.packetCapturesGetStatus(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session from POST .../packetCaptures/{packetCaptureName}/stop.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop",
      operationId: "PacketCaptures_Stop",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, packetCaptureName, subscriptionId }).strict(),
          input,
          (parsed): Promise<void> =>
            client.packetCapturesStop(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log on a specified resource from POST .../networkWatchers/{networkWatcherName}/queryFlowLogStatus.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus",
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: flowLogStatusBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: flowLogStatusBody }).strict(),
          input,
          (parsed): Promise<FlowLogInformation> =>
            client.networkWatchersGetFlowLogStatus(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body as FlowLogStatusParameters
            )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource from POST .../networkWatchers/{networkWatcherName}/queryTroubleshootResult.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult",
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: queryTroubleshootingBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: queryTroubleshootingBody }).strict(),
          input,
          (parsed): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshootingResult(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body as QueryTroubleshootingParameters
            )
        ),
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM from POST .../networkWatchers/{networkWatcherName}/securityGroupView.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView",
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: securityGroupViewBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: securityGroupViewBody }).strict(),
          input,
          (parsed): Promise<SecurityGroupViewResult> =>
            client.networkWatchersGetVMSecurityRules(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body as SecurityGroupViewParameters
            )
        ),
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group from POST .../networkWatchers/{networkWatcherName}/topology.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology",
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: topologyBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: topologyBody }).strict(),
          input,
          (parsed): Promise<Topology> =>
            client.networkWatchersGetTopology(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body as TopologyParameters
            )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource from POST .../networkWatchers/{networkWatcherName}/troubleshoot.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot",
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: troubleshootingBody }).strict(),
      handler: (input) =>
        run(
          z.object({ resourceGroupName, networkWatcherName, subscriptionId, body: troubleshootingBody }).strict(),
          input,
          (parsed): Promise<TroubleshootingResult> =>
            client.networkWatchersGetTroubleshooting(
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.subscriptionId,
              parsed.body as TroubleshootingParameters
            )
        ),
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
