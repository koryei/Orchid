import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "./client";
import { assertSafePayload, encodeSegment, redactSecret } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Upper bound on a serialized MCP tool input (denial-of-service guard). */
export const MAX_MCP_INPUT_CHARS = 256 * 1024;

/** Upper bound on an individual MCP string field. */
export const MAX_MCP_STRING_LENGTH = 8192;

/** Upper bound on an MCP array field. */
export const MAX_MCP_ARRAY_LENGTH = 256;

// ---------------------------------------------------------------------------
// Bounded primitive schemas (no backtracking regexes, so no ReDoS surface)
// ---------------------------------------------------------------------------

function pathSegment(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(512)
    .refine(
      (value) => {
        try {
          encodeSegment(value, label);
          return true;
        } catch {
          return false;
        }
      },
      { message: `${label} must be a single path segment without traversal sequences` }
    );
}

function boundedString(max = MAX_MCP_STRING_LENGTH): z.ZodString {
  return z.string().max(max);
}

const apiVersionSchema = boundedString(64)
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

// ---------------------------------------------------------------------------
// Request body schemas (mirroring the OpenAPI definitions)
// ---------------------------------------------------------------------------

const directionSchema = z.enum(["Inbound", "Outbound"]).describe("The direction of the traffic");

const tagsBodySchema = z
  .object({ tags: z.record(boundedString(1024)).optional().describe("Resource tags") })
  .strict()
  .describe("Tags object for patch operations");

const networkWatcherBodySchema = z
  .object({
    id: boundedString(2048).optional(),
    location: boundedString(256).optional(),
    name: boundedString(256).optional(),
    tags: z.record(boundedString(1024)).optional(),
    type: boundedString(256).optional(),
    etag: boundedString(256).optional(),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Network watcher resource");

const availableProvidersListBodySchema = z
  .object({
    azureLocations: z
      .array(boundedString(256))
      .max(MAX_MCP_ARRAY_LENGTH)
      .optional()
      .describe("A list of Azure regions"),
    country: boundedString(256).optional().describe("The country for available providers list"),
    state: boundedString(256).optional().describe("The state for available providers list"),
    city: boundedString(256).optional().describe("The city or town for available providers list"),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const azureReachabilityReportBodySchema = z
  .object({
    providerLocation: z
      .object({
        country: boundedString(256).min(1),
        state: boundedString(256).optional(),
        city: boundedString(256).optional(),
      })
      .strict(),
    startTime: boundedString(128).min(1).describe("The start time for the Azure reachability report"),
    endTime: boundedString(128).min(1).describe("The end time for the Azure reachability report"),
    azureLocations: z.array(boundedString(256)).max(MAX_MCP_ARRAY_LENGTH).optional(),
    providers: z.array(boundedString(256)).max(MAX_MCP_ARRAY_LENGTH).optional(),
  })
  .strict()
  .describe("Geographic and time constraints for Azure reachability report");

const flowLogInformationBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    properties: z
      .object({
        storageId: boundedString(2048).min(1),
        enabled: z.boolean(),
        retentionPolicy: z
          .object({ days: z.number().int().optional(), enabled: z.boolean().optional() })
          .strict()
          .optional(),
        format: z
          .object({ type: z.enum(["JSON"]).optional(), version: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict(),
    flowAnalyticsConfiguration: z
      .object({
        networkWatcherFlowAnalyticsConfiguration: z
          .object({
            enabled: z.boolean(),
            workspaceId: boundedString(2048).optional(),
            workspaceRegion: boundedString(256).optional(),
            workspaceResourceId: boundedString(2048).optional(),
            trafficAnalyticsInterval: z.number().int().optional(),
          })
          .strict(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Information on the configuration of flow log and traffic analytics");

const connectivityBodySchema = z
  .object({
    source: z.object({ resourceId: boundedString(2048).min(1), port: z.number().int().optional() }).strict(),
    destination: z
      .object({
        address: boundedString(256).optional(),
        port: z.number().int().optional(),
        resourceId: boundedString(2048).optional(),
      })
      .strict(),
    protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional(),
    protocolConfiguration: z
      .object({
        HTTPConfiguration: z
          .object({
            method: z.enum(["Get"]).optional(),
            headers: z
              .array(
                z
                  .object({ name: boundedString(256).optional(), value: boundedString(1024).optional() })
                  .strict()
              )
              .max(MAX_MCP_ARRAY_LENGTH)
              .optional(),
            validStatusCodes: z.array(z.number().int()).max(MAX_MCP_ARRAY_LENGTH).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const ipFlowVerifyBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    direction: directionSchema,
    protocol: z.enum(["TCP", "UDP"]),
    localPort: boundedString(64).min(1),
    remotePort: boundedString(64).min(1),
    localIPAddress: boundedString(64).min(1),
    remoteIPAddress: boundedString(64).min(1),
    targetNicResourceId: boundedString(2048).optional(),
  })
  .strict()
  .describe("Parameters that define the IP flow to be verified");

const networkConfigurationDiagnosticBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    profiles: z
      .array(
        z
          .object({
            direction: directionSchema,
            protocol: boundedString(64).min(1),
            source: boundedString(256).min(1),
            destination: boundedString(256).min(1),
            destinationPort: boundedString(64).min(1),
          })
          .strict()
      )
      .min(1)
      .max(MAX_MCP_ARRAY_LENGTH),
    verbosityLevel: z.enum(["Normal", "Minimum", "Full"]).optional(),
  })
  .strict()
  .describe("Parameters to get network configuration diagnostic");

const nextHopBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    sourceIPAddress: boundedString(64).min(1),
    destinationIPAddress: boundedString(64).min(1),
    targetNicResourceId: boundedString(2048).optional(),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const packetCaptureBodySchema = z
  .object({
    properties: z
      .object({
        target: boundedString(2048)
          .min(1)
          .describe("The ID of the targeted resource, only VM is currently supported"),
        storageLocation: z
          .object({
            storageId: boundedString(2048).optional(),
            storagePath: boundedString(2048).optional(),
            filePath: boundedString(2048).optional(),
          })
          .strict(),
        bytesToCapturePerPacket: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
        timeLimitInSeconds: z.number().int().optional(),
        filters: z
          .array(
            z
              .object({
                protocol: z.enum(["TCP", "UDP", "Any"]).optional(),
                localIPAddress: boundedString(64).optional(),
                localPort: boundedString(64).optional(),
                remoteIPAddress: boundedString(64).optional(),
                remotePort: boundedString(64).optional(),
              })
              .strict()
          )
          .max(MAX_MCP_ARRAY_LENGTH)
          .optional(),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the create packet capture operation");

const targetResourceIdBodySchema = z
  .object({ targetResourceId: boundedString(2048).min(1) })
  .strict()
  .describe("Parameters that reference a target resource by id");

const troubleshootingBodySchema = z
  .object({
    targetResourceId: boundedString(2048).min(1),
    properties: z
      .object({
        storageId: boundedString(2048)
          .min(1)
          .describe("The ID for the storage account to save the troubleshoot result"),
        storagePath: boundedString(2048)
          .min(1)
          .describe("The path to the blob to save the troubleshoot result in"),
      })
      .strict(),
  })
  .strict()
  .describe("Parameters that define the resource to troubleshoot");

const topologyBodySchema = z
  .object({
    targetResourceGroupName: boundedString(256).optional(),
    targetVirtualNetwork: z.object({ id: boundedString(2048).optional() }).strict().optional(),
    targetSubnet: z.object({ id: boundedString(2048).optional() }).strict().optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

// ---------------------------------------------------------------------------
// Tool table: one compact row per operation, schemas derived from the path
// ---------------------------------------------------------------------------

/** `body` value: a Zod schema, or `null` when the operation takes no body. */
type ToolRow = readonly [string, string, string, z.ZodTypeAny | null];

const TOOL_ROWS: readonly ToolRow[] = [
  ["network_watchers_list_all", "NetworkWatchers_ListAll", "Gets all network watchers by subscription", null],
  ["network_watchers_list", "NetworkWatchers_List", "Gets all network watchers by resource group", null],
  ["network_watchers_delete", "NetworkWatchers_Delete", "Deletes the specified network watcher resource", null],
  ["network_watchers_get", "NetworkWatchers_Get", "Gets the specified network watcher by resource group", null],
  ["network_watchers_update_tags", "NetworkWatchers_UpdateTags", "Updates network watcher tags", tagsBodySchema],
  [
    "network_watchers_create_or_update",
    "NetworkWatchers_CreateOrUpdate",
    "Creates or updates a network watcher in the resource group",
    networkWatcherBodySchema,
  ],
  [
    "network_watchers_list_available_providers",
    "NetworkWatchers_ListAvailableProviders",
    "Lists all available internet service providers for a specified Azure region",
    availableProvidersListBodySchema,
  ],
  [
    "network_watchers_get_azure_reachability_report",
    "NetworkWatchers_GetAzureReachabilityReport",
    "Gets the relative latency score for internet service providers from a location to Azure regions",
    azureReachabilityReportBodySchema,
  ],
  [
    "network_watchers_set_flow_log_configuration",
    "NetworkWatchers_SetFlowLogConfiguration",
    "Configures flow log and traffic analytics on a specified resource",
    flowLogInformationBodySchema,
  ],
  [
    "network_watchers_check_connectivity",
    "NetworkWatchers_CheckConnectivity",
    "Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint",
    connectivityBodySchema,
  ],
  [
    "network_watchers_verify_ip_flow",
    "NetworkWatchers_VerifyIPFlow",
    "Verifies the IP flow from the specified VM to a location given the currently configured NSG rules",
    ipFlowVerifyBodySchema,
  ],
  [
    "network_watchers_get_network_configuration_diagnostic",
    "NetworkWatchers_GetNetworkConfigurationDiagnostic",
    "Gets network configuration diagnostic data to understand and debug network behavior",
    networkConfigurationDiagnosticBodySchema,
  ],
  [
    "network_watchers_get_next_hop",
    "NetworkWatchers_GetNextHop",
    "Gets the next hop from the specified VM",
    nextHopBodySchema,
  ],
  ["packet_captures_list", "PacketCaptures_List", "Lists all packet capture sessions within the resource group", null],
  ["packet_captures_delete", "PacketCaptures_Delete", "Deletes the specified packet capture session", null],
  ["packet_captures_get", "PacketCaptures_Get", "Gets a packet capture session by name", null],
  ["packet_captures_create", "PacketCaptures_Create", "Creates and starts a packet capture on the specified VM", packetCaptureBodySchema],
  ["packet_captures_get_status", "PacketCaptures_GetStatus", "Queries the status of a running packet capture session", null],
  ["packet_captures_stop", "PacketCaptures_Stop", "Stops a specified packet capture session", null],
  [
    "network_watchers_get_flow_log_status",
    "NetworkWatchers_GetFlowLogStatus",
    "Queries status of flow log and traffic analytics on a specified resource",
    targetResourceIdBodySchema,
  ],
  [
    "network_watchers_get_troubleshooting_result",
    "NetworkWatchers_GetTroubleshootingResult",
    "Gets the last completed troubleshooting result on a specified resource",
    targetResourceIdBodySchema,
  ],
  [
    "network_watchers_get_vm_security_rules",
    "NetworkWatchers_GetVMSecurityRules",
    "Gets the configured and effective security group rules on the specified VM",
    targetResourceIdBodySchema,
  ],
  ["network_watchers_get_topology", "NetworkWatchers_GetTopology", "Gets the current network topology by resource group", topologyBodySchema],
  [
    "network_watchers_get_troubleshooting",
    "NetworkWatchers_GetTroubleshooting",
    "Initiates troubleshooting on a specified resource",
    troubleshootingBodySchema,
  ],
];

const ENDPOINT_BY_OPERATION_ID = new Map(SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint]));

/** Parameter descriptions per path placeholder. */
const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Subscription credentials that uniquely identify the Microsoft Azure subscription",
  resourceGroupName: "The name of the resource group",
  networkWatcherName: "The name of the network watcher",
  packetCaptureName: "The name of the packet capture session",
};

/** Build the strict input schema for a path template (+ optional body). */
function inputSchemaFor(path: string, body: z.ZodTypeAny | null): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = pathSegment(name).describe(PARAM_DESCRIPTIONS[name] ?? name);
  }
  shape["apiVersion"] = apiVersionSchema;
  if (body !== null) {
    shape["body"] = body;
  }
  return z.object(shape).strict();
}

// ---------------------------------------------------------------------------
// Result plumbing
// ---------------------------------------------------------------------------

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

function errorResult(error: unknown, secret?: string): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    const text = redactSecret(`Invalid input: ${detail.join("; ")}`, secret);
    return { content: [{ type: "text", text: text.slice(0, 2048) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecret(message, secret).slice(0, 2048);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

function guardInput(input: unknown): string | null {
  if (typeof input === "string") {
    return input.length > MAX_MCP_INPUT_CHARS ? "MCP input too large" : null;
  }
  if (input === null || typeof input !== "object") {
    return null;
  }
  try {
    assertSafePayload(input, "mcp input");
  } catch (error) {
    return error instanceof Error ? error.message : "MCP input rejected";
  }
  return null;
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const rejected = guardInput(input);
  if (rejected !== null) {
    return { content: [{ type: "text", text: rejected }], isError: true };
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: OrchidClient, row: ToolRow): McpTool {
  const [name, operationId, summary, body] = row;
  const endpoint = ENDPOINT_BY_OPERATION_ID.get(operationId);
  const path = endpoint?.path ?? "";
  const schema = inputSchemaFor(path, body);
  return {
    name,
    description: `${summary} from ${endpoint?.method ?? "GET"} ${path}.`,
    method: endpoint?.method ?? "GET",
    path,
    operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (params) => {
        const { apiVersion, body: payload, ...rest } = params;
        const call: Record<string, unknown> = { ...rest };
        if (apiVersion !== undefined) {
          call["apiVersion"] = apiVersion;
        }
        if (payload !== undefined) {
          call["body"] = payload;
        }
        return client.invoke(operationId, call);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map<string, McpTool>();
  for (const tool of tools) {
    byName.set(tool.name, tool);
  }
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
        return { content: [{ type: "text", text: `Unknown tool: ${name.slice(0, 128)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
