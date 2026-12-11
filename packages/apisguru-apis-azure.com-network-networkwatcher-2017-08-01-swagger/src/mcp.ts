import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  assertNoPrototypePollution,
  redactSecrets,
  type ClientOptions,
  type EndpointSpec,
  type PathValue,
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
  return text(max).refine((value) => !value.includes("..") && !/[/\\]/.test(value), "Unsafe path segment");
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

/** Schema of a templated path parameter, keyed by the placeholder name. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  networkWatcherName: networkWatcherNameSchema,
  packetCaptureName: packetCaptureNameSchema,
};

const resourceIdSchema = text(MCP_LIMITS.id).describe("The Azure resource identifier.");

const tagsSchema = z
  .record(z.string().max(MCP_LIMITS.tagValue))
  .refine(
    (tags) => Object.keys(tags).length <= MCP_LIMITS.tags && !Object.keys(tags).some((key) => POLLUTION_KEYS.has(key)),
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

/** Request body schema of every operation that accepts one, keyed by operationId. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  NetworkWatchers_CreateOrUpdate: networkWatcherBodySchema,
  NetworkWatchers_SetFlowLogConfiguration: flowLogInformationSchema,
  NetworkWatchers_CheckConnectivity: connectivityParametersSchema,
  NetworkWatchers_VerifyIPFlow: verificationIPFlowSchema,
  NetworkWatchers_GetNextHop: nextHopSchema,
  PacketCaptures_Create: packetCaptureBodySchema,
  NetworkWatchers_GetFlowLogStatus: flowLogStatusSchema,
  NetworkWatchers_GetTroubleshootingResult: queryTroubleshootingSchema,
  NetworkWatchers_GetVMSecurityRules: securityGroupViewSchema,
  NetworkWatchers_GetTopology: topologySchema,
  NetworkWatchers_GetTroubleshooting: troubleshootingSchema,
};

/** One-line summary of every operation, keyed by operationId. */
const SUMMARIES: Readonly<Record<string, string>> = {
  NetworkWatchers_ListAll: "Gets all network watchers by subscription.",
  NetworkWatchers_List: "Gets all network watchers by resource group.",
  NetworkWatchers_Delete: "Deletes the specified network watcher resource (long running operation).",
  NetworkWatchers_Get: "Gets the specified network watcher by resource group.",
  NetworkWatchers_CreateOrUpdate: "Creates or updates a network watcher in the specified resource group.",
  NetworkWatchers_SetFlowLogConfiguration: "Configures flow log on a specified resource (long running operation).",
  NetworkWatchers_CheckConnectivity: "Verifies whether a direct TCP connection to a given endpoint is possible.",
  NetworkWatchers_VerifyIPFlow: "Verifies IP flow from the specified VM given the currently configured NSG rules.",
  NetworkWatchers_GetNextHop: "Gets the next hop from the specified VM.",
  PacketCaptures_List: "Lists all packet capture sessions within the specified resource group.",
  PacketCaptures_Delete: "Deletes the specified packet capture session (long running operation).",
  PacketCaptures_Get: "Gets a packet capture session by name.",
  PacketCaptures_Create: "Creates and starts a packet capture on the specified VM (long running operation).",
  PacketCaptures_GetStatus: "Queries the status of a running packet capture session (long running operation).",
  PacketCaptures_Stop: "Stops a specified packet capture session (long running operation).",
  NetworkWatchers_GetFlowLogStatus: "Queries the status of flow log on a specified resource.",
  NetworkWatchers_GetTroubleshootingResult: "Gets the last completed troubleshooting result on a specified resource.",
  NetworkWatchers_GetVMSecurityRules: "Gets the configured and effective security group rules on the specified VM.",
  NetworkWatchers_GetTopology: "Gets the current network topology by resource group.",
  NetworkWatchers_GetTroubleshooting: "Initiates troubleshooting on a specified resource (long running operation).",
};

/** Parsed MCP tool input: path parameters, optional `apiVersion` and optional `body`. */
type ParsedInput = Record<string, unknown>;

/**
 * Bound the shape of hostile input before Zod ever walks it: rejects
 * pathological nesting or oversized payloads, then prototype-pollution keys.
 */
export function guardInput(input: unknown): void {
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
  assertNoPrototypePollution(input);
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

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: ParsedInput) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: ParsedInput;
  try {
    guardInput(input);
    parsed = (await schema.parseAsync(input)) as ParsedInput;
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** `NetworkWatchers_GetVMSecurityRules` -> `network_watchers_get_vm_security_rules`. */
function toolName(operationId: string): string {
  return operationId
    .split("_")
    .flatMap((part) => part.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g) ?? [])
    .map((word) => word.toLowerCase())
    .join("_");
}

/** Placeholder names of a templated path, in order. */
function placeholders(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Strict input schema generated from the path parameters a route declares. */
function paramsSchema(path: string, body?: z.ZodTypeAny): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = { apiVersion: apiVersionSchema };
  for (const key of placeholders(path)) {
    shape[key] = PARAM_SCHEMAS[key] ?? text();
  }
  if (body) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec: EndpointSpec): McpTool => {
    const keys = placeholders(spec.path);
    const schema = paramsSchema(spec.path, BODY_SCHEMAS[spec.operationId]);
    return {
      name: toolName(spec.operationId),
      description:
        SUMMARIES[spec.operationId] ?? `${spec.method} ${spec.path}`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed) => {
          const params: Record<string, PathValue> = {};
          for (const key of keys) {
            params[key] = parsed[key] as PathValue;
          }
          return client.request(
            spec.method,
            spec.path,
            params,
            { apiVersion: parsed.apiVersion as string | undefined },
            parsed.body
          );
        }),
    };
  });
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
