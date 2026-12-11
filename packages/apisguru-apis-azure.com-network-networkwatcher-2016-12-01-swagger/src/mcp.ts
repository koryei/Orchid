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

/** Longest text value any MCP schema accepts (oversized payload guard). */
const MAX_TEXT = 1_024;
/** Longest array any MCP schema accepts (oversized payload guard). */
const MAX_ITEMS = 64;
/** Deepest input the dispatcher accepts before Zod ever sees it (deep-nesting guard). */
const MAX_INPUT_DEPTH = 16;
/** Largest input node count the dispatcher accepts (oversized payload guard). */
const MAX_INPUT_NODES = 4_096;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** A path/query segment must stay inside its URL position, even when percent-encoded. */
export function isSafeSegment(value: string): boolean {
  if (value === "." || value === "..") {
    return false;
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return false;
  }
  if (/[\\/]/.test(value)) {
    return false;
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return false;
  }
  if (decoded === "." || decoded === "..") {
    return false;
  }
  return !/[\\/\u0000-\u001f\u007f]/.test(decoded);
}

function segmentSchema(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_TEXT)
    .refine(isSafeSegment, { message: `Unsafe path segment for ${label}` });
}

const textSchema = z.string().max(MAX_TEXT);
const countSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

const subscriptionIdSchema = segmentSchema("subscriptionId").describe(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription."
);
const resourceGroupNameSchema = segmentSchema("resourceGroupName").describe("The name of the resource group.");
const networkWatcherNameSchema = segmentSchema("networkWatcherName").describe(
  "The name of the network watcher resource."
);
const packetCaptureNameSchema = segmentSchema("packetCaptureName").describe("The name of the packet capture session.");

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

const tagsSchema = z
  .record(textSchema)
  .refine((tags) => Object.keys(tags).length <= MAX_ITEMS, { message: "Too many tags" })
  .refine((tags) => Object.keys(tags).every((key) => !UNSAFE_KEYS.has(key)), {
    message: "Unsafe tag key",
  });

const networkWatcherSchema: z.ZodType<NetworkWatcher> = z
  .object({
    id: textSchema.optional().describe("Resource ID."),
    location: textSchema.optional().describe("Resource location."),
    name: textSchema.optional().describe("Resource name."),
    tags: tagsSchema.optional().describe("Resource tags."),
    type: textSchema.optional().describe("Resource type."),
    etag: textSchema.optional().describe("A unique read-only string that changes whenever the resource is updated."),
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
    days: countSchema.optional().describe("Number of days to retain flow log records."),
    enabled: z.boolean().optional().describe("Flag to enable/disable retention."),
  })
  .strict();

const flowLogPropertiesSchema = z
  .object({
    storageId: textSchema.min(1).describe("ID of the storage account used to store the flow log."),
    enabled: z.boolean().describe("Flag to enable/disable flow logging."),
    retentionPolicy: retentionPolicySchema.optional(),
  })
  .strict();

const flowLogInformationSchema: z.ZodType<FlowLogInformation> = z
  .object({
    targetResourceId: textSchema.min(1).describe("The ID of the resource to configure for flow logging."),
    properties: flowLogPropertiesSchema,
  })
  .strict();

const flowLogInformationBodySchema = z.object({ body: flowLogInformationSchema }).strict();

const flowLogStatusParametersSchema = z
  .object({ body: z.object({ targetResourceId: textSchema.min(1) }).strict() })
  .strict();

const ipAddressSchema = z.string().min(1).max(64);
const portSchema = z.string().min(1).max(16);

const verificationIpFlowSchema = z
  .object({
    body: z
      .object({
        targetResourceId: textSchema.min(1),
        direction: z.enum(["Inbound", "Outbound"]),
        protocol: z.enum(["TCP", "UDP"]),
        localPort: portSchema,
        remotePort: portSchema,
        localIPAddress: ipAddressSchema,
        remoteIPAddress: ipAddressSchema,
        targetNicResourceId: textSchema.optional(),
      })
      .strict(),
  })
  .strict();

const nextHopSchema = z
  .object({
    body: z
      .object({
        targetResourceId: textSchema.min(1),
        sourceIPAddress: ipAddressSchema,
        destinationIPAddress: ipAddressSchema,
        targetNicResourceId: textSchema.optional(),
      })
      .strict(),
  })
  .strict();

const packetCaptureFilterSchema = z
  .object({
    localIPAddress: ipAddressSchema.optional(),
    localPort: portSchema.optional(),
    protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
    remoteIPAddress: ipAddressSchema.optional(),
    remotePort: portSchema.optional(),
  })
  .strict();

const packetCaptureStorageLocationSchema = z
  .object({
    filePath: textSchema.optional(),
    storageId: textSchema.optional(),
    storagePath: textSchema.optional(),
  })
  .strict();

const packetCaptureSchema: z.ZodType<PacketCapture> = z
  .object({
    properties: z
      .object({
        target: textSchema.min(1).describe("The ID of the targeted resource."),
        storageLocation: packetCaptureStorageLocationSchema,
        bytesToCapturePerPacket: countSchema.optional(),
        filters: z.array(packetCaptureFilterSchema).max(MAX_ITEMS).optional(),
        timeLimitInSeconds: countSchema.optional(),
        totalBytesPerSession: countSchema.optional(),
      })
      .strict(),
  })
  .strict();

const packetCaptureBodySchema = z.object({ body: packetCaptureSchema }).strict();

const securityGroupViewSchema = z
  .object({ body: z.object({ targetResourceId: textSchema.min(1) }).strict() })
  .strict();

const topologySchema = z
  .object({ body: z.object({ targetResourceGroupName: textSchema.min(1) }).strict() })
  .strict();

const troubleshootingSchema = z
  .object({
    body: z
      .object({
        targetResourceId: textSchema.min(1),
        properties: z.object({ storageId: textSchema.min(1), storagePath: textSchema.min(1) }).strict(),
      })
      .strict(),
  })
  .strict();

const queryTroubleshootingSchema = z
  .object({ body: z.object({ targetResourceId: textSchema.min(1) }).strict() })
  .strict();

/**
 * Reject deeply nested or oversized input and refuse prototype-polluting keys
 * before any Zod schema inspects it.
 */
export function sanitizeInput(input: unknown): unknown {
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input payload too large");
    }
    if (current.depth > MAX_INPUT_DEPTH) {
      throw new Error("Input payload nested too deeply");
    }
    if (Array.isArray(current.node)) {
      for (const entry of current.node) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    } else if (typeof current.node === "object" && current.node !== null) {
      for (const [key, entry] of Object.entries(current.node)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Unsafe input key: ${key}`);
        }
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    }
  }
  return input;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, token?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = token !== undefined && token.length > 0 ? raw.split(token).join("[REDACTED]") : raw;
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>,
  token?: string
): Promise<McpToolResult> {
  let candidate: unknown;
  try {
    candidate = sanitizeInput(input);
  } catch (error) {
    return errorResult(error, token);
  }
  const parsed = schema.safeParse(candidate);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => issue.message).join("; ")),
      token
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error, token);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient, token?: string): readonly McpTool[] {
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
            client.listAllNetworkWatchers(parsed.subscriptionId),
          token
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
            client.listNetworkWatchers(parsed.subscriptionId, parsed.resourceGroupName),
          token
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
        run(
          watcherScopeSchema,
          input,
          async (parsed): Promise<null> => {
            await client.deleteNetworkWatcher(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName
            );
            return null;
          },
          token
        ),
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
            client.getNetworkWatcher(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<NetworkWatcher> =>
            client.createOrUpdateNetworkWatcher(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            ),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<FlowLogInformation> =>
            client.setFlowLogConfiguration(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            ),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<VerificationIPFlowResult> =>
            client.verifyIpFlow(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            ),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<NextHopResult> =>
            client.getNextHop(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName, parsed.body),
          token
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
            client.listPacketCaptures(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName),
          token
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
        run(
          captureScopeSchema,
          input,
          async (parsed): Promise<null> => {
            await client.deletePacketCapture(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            );
            return null;
          },
          token
        ),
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
            ),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<PacketCaptureResult> =>
            client.createPacketCapture(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName,
              parsed.body
            ),
          token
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
            ),
          token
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
        run(
          captureScopeSchema,
          input,
          async (parsed): Promise<null> => {
            await client.stopPacketCapture(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.packetCaptureName
            );
            return null;
          },
          token
        ),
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
        return run(
          schema,
          input,
          async (parsed): Promise<FlowLogInformation> =>
            client.getFlowLogStatus(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            ),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<TroubleshootingResult> =>
            client.getTroubleshootingResult(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            ),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<SecurityGroupViewResult> =>
            client.getVmSecurityRules(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            ),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<Topology> =>
            client.getTopology(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkWatcherName, parsed.body),
          token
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
        return run(
          schema,
          input,
          async (parsed): Promise<TroubleshootingResult> =>
            client.getTroubleshooting(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkWatcherName,
              parsed.body
            ),
          token
        );
      },
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkWatcherClient, token?: string): McpServer {
  const tools = createMcpTools(client, token);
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkWatcherClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkWatcherClient());
