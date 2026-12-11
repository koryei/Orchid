import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  assertNoPrototypePollution,
  redactSecrets,
  type ClientOptions,
  type ConnectivityInformation,
  type ConnectivityParameters,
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

/** Semantic MCP server exposing every operation of the Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Hard limits that keep hostile MCP inputs from exhausting memory or the stack. */
export const MCP_LIMITS = {
  text: 2048,
  id: 512,
  segment: 128,
  tags: 32,
  tagValue: 256,
  filters: 16,
  inputBytes: 65_536,
  inputDepth: 32,
  inputNodes: 2_000,
  errorText: 500,
} as const;

const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\r\n]/;

const WATCHERS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers";
const WATCHER = `${WATCHERS}/{networkWatcherName}`;
const CAPTURES = `${WATCHER}/packetCaptures`;
const CAPTURE = `${CAPTURES}/{packetCaptureName}`;

/** Reject control characters (CRLF injection) and anything longer than `max`. */
function text(max: number = MCP_LIMITS.text) {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed");
}

/** A single URL path segment: no separators, no traversal, no control characters. */
function pathSegment(max: number) {
  return text(max).refine(
    (value) => !value.includes("..") && !/[/\\]/.test(value),
    "Unsafe path segment"
  );
}

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const networkWatcherNameSchema = pathSegment(80).describe("The name of the network watcher.");

const packetCaptureNameSchema = pathSegment(80).describe("The name of the packet capture session.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2017-08-01).");

const resourceIdSchema = text(MCP_LIMITS.id).describe("The Azure resource identifier.");

const tagsSchema = z
  .record(z.string().max(MCP_LIMITS.tagValue))
  .refine(
    (tags) =>
      Object.keys(tags).length <= MCP_LIMITS.tags && !Object.keys(tags).some((key) => POLLUTION_KEYS.has(key)),
    "Unsafe or too many tags"
  )
  .optional()
  .describe("Resource tags.");

const networkWatcherBodySchema = z
  .object({
    location: z.string().max(64).optional().describe("Resource location."),
    tags: tagsSchema,
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const retentionPolicySchema = z
  .object({
    days: z.number().int().min(0).max(365).optional(),
    enabled: z.boolean().optional(),
  })
  .strict();

const flowLogPropertiesSchema = z
  .object({
    storageId: resourceIdSchema.describe("ID of the storage account used to store the flow log."),
    enabled: z.boolean().describe("Flag to enable/disable flow logging."),
    retentionPolicy: retentionPolicySchema.optional(),
  })
  .strict();

const flowLogInformationSchema = z
  .object({
    targetResourceId: resourceIdSchema.describe("The ID of the resource to configure for flow logging."),
    properties: flowLogPropertiesSchema,
  })
  .strict();

const flowLogStatusSchema = z
  .object({
    targetResourceId: resourceIdSchema.describe("The target resource where the flow logging status is read."),
  })
  .strict();

const portSchema = z.number().int().min(0).max(65535);

const connectivitySourceSchema = z
  .object({
    resourceId: resourceIdSchema.describe("The ID of the resource from which connectivity is initiated."),
    port: portSchema.optional(),
  })
  .strict();

const connectivityDestinationSchema = z
  .object({
    address: text(MCP_LIMITS.segment).optional().describe("The IP address or URI of the connection target."),
    port: portSchema.optional(),
    resourceId: text(MCP_LIMITS.id).optional().describe("The ID of the resource to connect to."),
  })
  .strict();

const connectivityParametersSchema = z
  .object({
    source: connectivitySourceSchema,
    destination: connectivityDestinationSchema,
  })
  .strict();

const verificationIPFlowSchema = z
  .object({
    targetResourceId: resourceIdSchema,
    direction: z.enum(["Inbound", "Outbound"]),
    protocol: z.enum(["TCP", "UDP"]),
    localPort: text(16),
    remotePort: text(16),
    localIPAddress: text(64),
    remoteIPAddress: text(64),
    targetNicResourceId: text(MCP_LIMITS.id).optional(),
  })
  .strict();

const nextHopSchema = z
  .object({
    targetResourceId: resourceIdSchema,
    sourceIPAddress: text(64),
    destinationIPAddress: text(64),
    targetNicResourceId: text(MCP_LIMITS.id).optional(),
  })
  .strict();

const packetCaptureFilterSchema = z
  .object({
    protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
    localIPAddress: text(64).optional(),
    localPort: text(16).optional(),
    remoteIPAddress: text(64).optional(),
    remotePort: text(16).optional(),
  })
  .strict();

const storageLocationSchema = z
  .object({
    storageId: text(MCP_LIMITS.id).optional(),
    storagePath: text(MCP_LIMITS.text).optional(),
    filePath: text(MCP_LIMITS.text).optional(),
  })
  .strict();

const packetCaptureParametersSchema = z
  .object({
    target: resourceIdSchema.describe("The ID of the targeted resource, only VM is currently supported."),
    bytesToCapturePerPacket: z.number().int().min(0).optional(),
    totalBytesPerSession: z.number().int().min(0).optional(),
    timeLimitInSeconds: z.number().int().min(0).optional(),
    storageLocation: storageLocationSchema,
    filters: z.array(packetCaptureFilterSchema).max(MCP_LIMITS.filters).optional(),
  })
  .strict();

const packetCaptureBodySchema = z
  .object({
    properties: packetCaptureParametersSchema,
  })
  .strict();

const queryTroubleshootingSchema = z
  .object({
    targetResourceId: resourceIdSchema,
  })
  .strict();

const securityGroupViewSchema = z
  .object({
    targetResourceId: resourceIdSchema.describe("ID of the target VM."),
  })
  .strict();

const topologySchema = z
  .object({
    targetResourceGroupName: pathSegment(90).describe("Resource group to perform topology on."),
  })
  .strict();

const troubleshootingSchema = z
  .object({
    targetResourceId: resourceIdSchema,
    properties: z
      .object({
        storageId: resourceIdSchema,
        storagePath: text(MCP_LIMITS.text),
      })
      .strict(),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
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

const captureSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkWatcherName: networkWatcherNameSchema,
    packetCaptureName: packetCaptureNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function withBody<Schema extends z.ZodTypeAny>(base: z.ZodObject<z.ZodRawShape>, body: Schema): z.ZodObject<z.ZodRawShape> {
  return base.extend({ body });
}

/**
 * Bound the shape of hostile input before Zod ever walks it: rejects
 * prototype-pollution keys, pathological nesting and oversized payloads.
 */
export function guardInput(input: unknown): void {
  assertNoPrototypePollution(input);
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 1 }];
  let visited = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    visited += 1;
    if (visited > MCP_LIMITS.inputNodes || entry.depth > MCP_LIMITS.inputDepth) {
      throw new Error("Input rejected: too large or too deeply nested");
    }
    if (entry.node !== null && typeof entry.node === "object") {
      for (const child of Object.values(entry.node)) {
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
  const serialized = JSON.stringify(input);
  if (typeof serialized === "string" && serialized.length > MCP_LIMITS.inputBytes) {
    throw new Error("Input rejected: payload too large");
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, MCP_LIMITS.errorText);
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
    guardInput(input);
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
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers",
      operationId: "NetworkWatchers_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<NetworkWatcherListResult> =>
          client.networkWatchersListAll(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_watchers_list",
      description: "Gets all network watchers by resource group.",
      method: "GET",
      path: WATCHERS,
      operationId: "NetworkWatchers_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<NetworkWatcherListResult> =>
          client.networkWatchersList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_delete",
      description: "Deletes the specified network watcher resource (long running operation).",
      method: "DELETE",
      path: WATCHER,
      operationId: "NetworkWatchers_Delete",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, async (parsed): Promise<void> =>
          client.networkWatchersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_get",
      description: "Gets the specified network watcher by resource group.",
      method: "GET",
      path: WATCHER,
      operationId: "NetworkWatchers_Get",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, async (parsed): Promise<NetworkWatcher> =>
          client.networkWatchersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_create_or_update",
      description: "Creates or updates a network watcher in the specified resource group.",
      method: "PUT",
      path: WATCHER,
      operationId: "NetworkWatchers_CreateOrUpdate",
      inputSchema: withBody(watcherSchema, networkWatcherBodySchema),
      handler: (input) =>
        run(withBody(watcherSchema, networkWatcherBodySchema), input, async (parsed): Promise<NetworkWatcher> =>
          client.networkWatchersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as NetworkWatcher,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_set_flow_log_configuration",
      description: "Configures flow log on a specified resource (long running operation).",
      method: "POST",
      path: `${WATCHER}/configureFlowLog`,
      operationId: "NetworkWatchers_SetFlowLogConfiguration",
      inputSchema: withBody(watcherSchema, flowLogInformationSchema),
      handler: (input) =>
        run(withBody(watcherSchema, flowLogInformationSchema), input, async (parsed): Promise<FlowLogInformation> =>
          client.networkWatchersSetFlowLogConfiguration(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as FlowLogInformation,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_check_connectivity",
      description: "Verifies the possibility of establishing a direct TCP connection to a given endpoint.",
      method: "POST",
      path: `${WATCHER}/connectivityCheck`,
      operationId: "NetworkWatchers_CheckConnectivity",
      inputSchema: withBody(watcherSchema, connectivityParametersSchema),
      handler: (input) =>
        run(withBody(watcherSchema, connectivityParametersSchema), input, async (parsed): Promise<ConnectivityInformation> =>
          client.networkWatchersCheckConnectivity(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as ConnectivityParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_verify_ip_flow",
      description: "Verify IP flow from the specified VM to a location given the currently configured NSG rules.",
      method: "POST",
      path: `${WATCHER}/ipFlowVerify`,
      operationId: "NetworkWatchers_VerifyIPFlow",
      inputSchema: withBody(watcherSchema, verificationIPFlowSchema),
      handler: (input) =>
        run(withBody(watcherSchema, verificationIPFlowSchema), input, async (parsed): Promise<VerificationIPFlowResult> =>
          client.networkWatchersVerifyIPFlow(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as VerificationIPFlowParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_get_next_hop",
      description: "Gets the next hop from the specified VM.",
      method: "POST",
      path: `${WATCHER}/nextHop`,
      operationId: "NetworkWatchers_GetNextHop",
      inputSchema: withBody(watcherSchema, nextHopSchema),
      handler: (input) =>
        run(withBody(watcherSchema, nextHopSchema), input, async (parsed): Promise<NextHopResult> =>
          client.networkWatchersGetNextHop(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as NextHopParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "packet_captures_list",
      description: "Lists all packet capture sessions within the specified resource group.",
      method: "GET",
      path: CAPTURES,
      operationId: "PacketCaptures_List",
      inputSchema: watcherSchema,
      handler: (input) =>
        run(watcherSchema, input, async (parsed): Promise<PacketCaptureListResult> =>
          client.packetCapturesList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "packet_captures_delete",
      description: "Deletes the specified packet capture session (long running operation).",
      method: "DELETE",
      path: CAPTURE,
      operationId: "PacketCaptures_Delete",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (parsed): Promise<void> =>
          client.packetCapturesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              packetCaptureName: parsed.packetCaptureName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "packet_captures_get",
      description: "Gets a packet capture session by name.",
      method: "GET",
      path: CAPTURE,
      operationId: "PacketCaptures_Get",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (parsed): Promise<PacketCaptureResult> =>
          client.packetCapturesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              packetCaptureName: parsed.packetCaptureName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "packet_captures_create",
      description: "Create and start a packet capture on the specified VM (long running operation).",
      method: "PUT",
      path: CAPTURE,
      operationId: "PacketCaptures_Create",
      inputSchema: withBody(captureSchema, packetCaptureBodySchema),
      handler: (input) =>
        run(withBody(captureSchema, packetCaptureBodySchema), input, async (parsed): Promise<PacketCaptureResult> =>
          client.packetCapturesCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              packetCaptureName: parsed.packetCaptureName,
            },
            parsed.body as PacketCapture,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "packet_captures_get_status",
      description: "Query the status of a running packet capture session (long running operation).",
      method: "POST",
      path: `${CAPTURE}/queryStatus`,
      operationId: "PacketCaptures_GetStatus",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (parsed): Promise<PacketCaptureQueryStatusResult> =>
          client.packetCapturesGetStatus(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              packetCaptureName: parsed.packetCaptureName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "packet_captures_stop",
      description: "Stops a specified packet capture session (long running operation).",
      method: "POST",
      path: `${CAPTURE}/stop`,
      operationId: "PacketCaptures_Stop",
      inputSchema: captureSchema,
      handler: (input) =>
        run(captureSchema, input, async (parsed): Promise<void> =>
          client.packetCapturesStop(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
              packetCaptureName: parsed.packetCaptureName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_get_flow_log_status",
      description: "Queries status of flow log on a specified resource (long running operation).",
      method: "POST",
      path: `${WATCHER}/queryFlowLogStatus`,
      operationId: "NetworkWatchers_GetFlowLogStatus",
      inputSchema: withBody(watcherSchema, flowLogStatusSchema),
      handler: (input) =>
        run(withBody(watcherSchema, flowLogStatusSchema), input, async (parsed): Promise<FlowLogInformation> =>
          client.networkWatchersGetFlowLogStatus(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as FlowLogStatusParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting_result",
      description: "Get the last completed troubleshooting result on a specified resource.",
      method: "POST",
      path: `${WATCHER}/queryTroubleshootResult`,
      operationId: "NetworkWatchers_GetTroubleshootingResult",
      inputSchema: withBody(watcherSchema, queryTroubleshootingSchema),
      handler: (input) =>
        run(withBody(watcherSchema, queryTroubleshootingSchema), input, async (parsed): Promise<TroubleshootingResult> =>
          client.networkWatchersGetTroubleshootingResult(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as QueryTroubleshootingParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_get_vm_security_rules",
      description: "Gets the configured and effective security group rules on the specified VM.",
      method: "POST",
      path: `${WATCHER}/securityGroupView`,
      operationId: "NetworkWatchers_GetVMSecurityRules",
      inputSchema: withBody(watcherSchema, securityGroupViewSchema),
      handler: (input) =>
        run(withBody(watcherSchema, securityGroupViewSchema), input, async (parsed): Promise<SecurityGroupViewResult> =>
          client.networkWatchersGetVMSecurityRules(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as SecurityGroupViewParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_get_topology",
      description: "Gets the current network topology by resource group.",
      method: "POST",
      path: `${WATCHER}/topology`,
      operationId: "NetworkWatchers_GetTopology",
      inputSchema: withBody(watcherSchema, topologySchema),
      handler: (input) =>
        run(withBody(watcherSchema, topologySchema), input, async (parsed): Promise<Topology> =>
          client.networkWatchersGetTopology(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as TopologyParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_watchers_get_troubleshooting",
      description: "Initiate troubleshooting on a specified resource (long running operation).",
      method: "POST",
      path: `${WATCHER}/troubleshoot`,
      operationId: "NetworkWatchers_GetTroubleshooting",
      inputSchema: withBody(watcherSchema, troubleshootingSchema),
      handler: (input) =>
        run(withBody(watcherSchema, troubleshootingSchema), input, async (parsed): Promise<TroubleshootingResult> =>
          client.networkWatchersGetTroubleshooting(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              networkWatcherName: parsed.networkWatcherName,
            },
            parsed.body as TroubleshootingParameters,
            { apiVersion: parsed.apiVersion }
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name).slice(0, 64)}` }], isError: true };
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
