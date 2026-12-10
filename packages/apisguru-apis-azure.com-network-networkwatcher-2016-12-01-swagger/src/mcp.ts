import { z } from "zod";
import {
  ApiError,
  NetworkWatcherClient,
  type FlowLogInformation,
  type NetworkWatcher,
  type NetworkWatcherListResult,
  type NextHopResult,
  type PacketCapture,
  type PacketCaptureListResult,
  type PacketCaptureQueryStatusResult,
  type PacketCaptureResult,
  type SecurityGroupViewResult,
  type Topology,
  type TroubleshootingResult,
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

/** Semantic MCP server exposing every operation of the Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}";
const CAPTURES = `${WATCHERS}/packetCaptures/{packetCaptureName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const networkWatcherNameSchema = z.string().min(1).describe("The name of the network watcher resource.");
const packetCaptureNameSchema = z.string().min(1).describe("The name of the packet capture session.");

const watcherScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
  })
  .strict();

const captureScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const provisioningStateSchema = z.enum(["Succeeded", "Updating", "Deleting", "Failed"]);

const networkWatcherSchema: z.ZodType<NetworkWatcher> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z
      .object({ provisioningState: provisioningStateSchema.optional() })
      .strict()
      .optional()
      .describe("The network watcher properties."),
  })
  .strict();

const networkWatcherBodySchema = z.object({ body: networkWatcherSchema }).strict();

const retentionPolicySchema = z
  .object({
    days: z.number().int().optional().describe("Number of days to retain flow log records."),
    enabled: z.boolean().optional().describe("Flag to enable/disable retention."),
  })
  .strict();

const flowLogPropertiesSchema = z
  .object({
    storageId: z.string().min(1).describe("ID of the storage account used to store the flow log."),
    enabled: z.boolean().describe("Flag to enable/disable flow logging."),
    retentionPolicy: retentionPolicySchema.optional(),
  })
  .strict();

const flowLogInformationSchema: z.ZodType<FlowLogInformation> = z
  .object({
    targetResourceId: z.string().min(1).describe("The ID of the resource to configure for flow logging."),
    properties: flowLogPropertiesSchema,
  })
  .strict();

const flowLogInformationBodySchema = z.object({ body: flowLogInformationSchema }).strict();

const flowLogStatusParametersSchema = z
  .object({ body: z.object({ targetResourceId: z.string().min(1) }).strict() })
  .strict();

const verificationIpFlowSchema = z
  .object({
    body: z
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
      .strict(),
  })
  .strict();

const nextHopSchema = z
  .object({
    body: z
      .object({
        targetResourceId: z.string().min(1),
        sourceIPAddress: z.string().min(1),
        destinationIPAddress: z.string().min(1),
        targetNicResourceId: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const packetCaptureFilterSchema = z
  .object({
    localIPAddress: z.string().optional(),
    localPort: z.string().optional(),
    protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
    remoteIPAddress: z.string().optional(),
    remotePort: z.string().optional(),
  })
  .strict();

const packetCaptureStorageLocationSchema = z
  .object({
    filePath: z.string().optional(),
    storageId: z.string().optional(),
    storagePath: z.string().optional(),
  })
  .strict();

const packetCaptureSchema: z.ZodType<PacketCapture> = z
  .object({
    properties: z
      .object({
        target: z.string().min(1).describe("The ID of the targeted resource."),
        storageLocation: packetCaptureStorageLocationSchema,
        bytesToCapturePerPacket: z.number().int().optional(),
        filters: z.array(packetCaptureFilterSchema).optional(),
        timeLimitInSeconds: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
      })
      .strict(),
  })
  .strict();

const packetCaptureBodySchema = z.object({ body: packetCaptureSchema }).strict();

const securityGroupViewSchema = z
  .object({ body: z.object({ targetResourceId: z.string().min(1) }).strict() })
  .strict();

const topologySchema = z
  .object({ body: z.object({ targetResourceGroupName: z.string().min(1) }).strict() })
  .strict();

const troubleshootingSchema = z
  .object({
    body: z
      .object({
        targetResourceId: z.string().min(1),
        properties: z
          .object({ storageId: z.string().min(1), storagePath: z.string().min(1) })
          .strict(),
      })
      .strict(),
  })
  .strict();

const queryTroubleshootingSchema = z
  .object({ body: z.object({ targetResourceId: z.string().min(1) }).strict() })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient): readonly McpTool[] {
  return [
    {
      name: "network_watchers_list_all",
      description: "Gets all network watchers by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<NetworkWatcherListResult> =>
            client.listAllNetworkWatchers(parsed.subscriptionId)
        ),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<NetworkWatcherListResult> =>
            client.listNetworkWatchers(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource.",
      method: "DELETE",
      path: WATCHERS,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherScopeSchema,
      handler: (input) =>
        run(watcherScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkWatcher(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName
          );
          return null;
        }),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHERS,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherScopeSchema,
      handler: (input) =>
        run(
          watcherScopeSchema,
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.getNetworkWatcher(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName)
        ),
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHERS,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: watcherScopeSchema.merge(networkWatcherBodySchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(networkWatcherBodySchema);
        return run(schema, input, async (parsed): Promise<NetworkWatcher> =>
          client.createOrUpdateNetworkWatcher(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.body
          )
        );
      },
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: watcherScopeSchema.merge(flowLogInformationBodySchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(flowLogInformationBodySchema);
        return run(schema, input, async (parsed): Promise<FlowLogInformation> =>
          client.setFlowLogConfiguration(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.body
          )
        );
      },
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHERS}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: watcherScopeSchema.merge(verificationIpFlowSchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(verificationIpFlowSchema);
        return run(schema, input, async (parsed): Promise<VerificationIPFlowResult> =>
          client.verifyIpFlow(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.body
          )
        );
      },
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHERS}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: watcherScopeSchema.merge(nextHopSchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(nextHopSchema);
        return run(schema, input, async (parsed): Promise<NextHopResult> =>
          client.getNextHop(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName, parsed.body)
        );
      },
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: `${WATCHERS}/packetCaptures`,
      operationId: "PacketCaptures_List",
      inputSchema: watcherScopeSchema,
      handler: (input) =>
        run(
          watcherScopeSchema,
          input,
          async (parsed): Promise<PacketCaptureListResult> =>
            client.listPacketCaptures(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName)
        ),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session.",
      method: "DELETE",
      path: CAPTURES,
      operationId: "PacketCaptures_Delete",
      inputSchema: captureScopeSchema,
      handler: (input) =>
        run(captureScopeSchema, input, async (parsed): Promise<null> => {
          await client.deletePacketCapture(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.packetCaptureName
          );
          return null;
        }),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: CAPTURES,
      operationId: "PacketCaptures_Get",
      inputSchema: captureScopeSchema,
      handler: (input) =>
        run(
          captureScopeSchema,
          input,
          async (parsed): Promise<PacketCaptureResult> =>
            client.getPacketCapture(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            )
        ),
    },
    {
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM.",
      method: "PUT",
      path: CAPTURES,
      operationId: "PacketCaptures_Create",
      inputSchema: captureScopeSchema.merge(packetCaptureBodySchema),
      handler: (input) => {
        const schema = captureScopeSchema.merge(packetCaptureBodySchema);
        return run(schema, input, async (parsed): Promise<PacketCaptureResult> =>
          client.createPacketCapture(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.packetCaptureName,
            parsed.body
          )
        );
      },
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session.",
      method: "POST",
      path: `${CAPTURES}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureScopeSchema,
      handler: (input) =>
        run(
          captureScopeSchema,
          input,
          async (parsed): Promise<PacketCaptureQueryStatusResult> =>
            client.getPacketCaptureStatus(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            )
        ),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session.",
      method: "POST",
      path: `${CAPTURES}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: captureScopeSchema,
      handler: (input) =>
        run(captureScopeSchema, input, async (parsed): Promise<null> => {
          await client.stopPacketCapture(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.packetCaptureName
          );
          return null;
        }),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: watcherScopeSchema.merge(flowLogStatusParametersSchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(flowLogStatusParametersSchema);
        return run(schema, input, async (parsed): Promise<FlowLogInformation> =>
          client.getFlowLogStatus(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.body
          )
        );
      },
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: watcherScopeSchema.merge(queryTroubleshootingSchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(queryTroubleshootingSchema);
        return run(schema, input, async (parsed): Promise<TroubleshootingResult> =>
          client.getTroubleshootingResult(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.body
          )
        );
      },
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHERS}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: watcherScopeSchema.merge(securityGroupViewSchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(securityGroupViewSchema);
        return run(schema, input, async (parsed): Promise<SecurityGroupViewResult> =>
          client.getVmSecurityRules(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.body
          )
        );
      },
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHERS}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: watcherScopeSchema.merge(topologySchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(topologySchema);
        return run(schema, input, async (parsed): Promise<Topology> =>
          client.getTopology(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName, parsed.body)
        );
      },
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource.",
      method: "POST",
      path: `${WATCHERS}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: watcherScopeSchema.merge(troubleshootingSchema),
      handler: (input) => {
        const schema = watcherScopeSchema.merge(troubleshootingSchema);
        return run(schema, input, async (parsed): Promise<TroubleshootingResult> =>
          client.getTroubleshooting(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkWatcherName,
            parsed.body
          )
        );
      },
    },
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
