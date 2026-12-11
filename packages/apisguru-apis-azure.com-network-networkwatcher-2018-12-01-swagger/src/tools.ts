import { z } from "zod";
import { SDK_ENDPOINTS, methodName, type NetworkWatcherClient, type RequestOptions } from "./client";
import { MAX_BODY_DEPTH, safeText, sanitizeJson } from "./security";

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

/** Maximum string length accepted by any MCP input field. */
const MAX_STRING = 512;

const pathValueSchema = z
  .string()
  .min(1)
  .max(MAX_STRING)
  .refine((value) => !/[\u0000-\u001f\u007f\\]/.test(value), { message: "Illegal control character" })
  .refine((value) => !value.includes(".."), { message: "Path traversal rejected" });

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-12-01");

const subscriptionIdSchema = pathValueSchema.describe(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = pathValueSchema.describe("The name of the resource group");

const networkWatcherNameSchema = pathValueSchema.describe("The name of the network watcher");

const connectionMonitorNameSchema = pathValueSchema.describe("The name of the connection monitor");

const packetCaptureNameSchema = pathValueSchema.describe("The name of the packet capture session");

const tagsSchema = z
  .record(z.string().max(128), z.string().max(MAX_STRING))
  .refine((record) => Object.keys(record).length <= 64, { message: "Too many tags" })
  .describe("Resource tags");

/**
 * Bounded JSON object: rejects prototype-polluting keys and caps depth, keys
 * and leaves so a hostile payload cannot exhaust memory or the call stack.
 */
const jsonObjectSchema = z
  .record(z.string().max(128), z.unknown())
  .superRefine((record, ctx) => {
    let leaves = 0;
    const walk = (value: unknown, depth: number): void => {
      if (depth > MAX_BODY_DEPTH) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Nesting too deep" });
        return;
      }
      leaves += 1;
      if (leaves > 5_000) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload too large" });
        return;
      }
      if (Array.isArray(value)) {
        for (const entry of value) {
          walk(entry, depth + 1);
        }
        return;
      }
      if (typeof value === "object" && value !== null) {
        for (const key of Object.keys(value)) {
          if (key === "__proto__" || key === "constructor" || key === "prototype") {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Forbidden key" });
            return;
          }
          walk((value as Record<string, unknown>)[key], depth + 1);
        }
      }
    };
    if (Object.keys(record).length > 128) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many keys" });
      return;
    }
    walk(record, 0);
  });

/** Base parameter schema for a route, derived from the path parameters it declares. */
function baseSchema(path: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
  if (path.includes("{resourceGroupName}")) {
    shape.resourceGroupName = resourceGroupNameSchema;
  }
  if (path.includes("{networkWatcherName}")) {
    shape.networkWatcherName = networkWatcherNameSchema;
  }
  if (path.includes("{connectionMonitorName}")) {
    shape.connectionMonitorName = connectionMonitorNameSchema;
  }
  if (path.includes("{packetCaptureName}")) {
    shape.packetCaptureName = packetCaptureNameSchema;
  }
  return z.object(shape).strict();
}

const subResourceSchema = z
  .object({ id: z.string().max(MAX_STRING).optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const watcherResourceSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional().describe("Resource ID"),
    location: z.string().max(MAX_STRING).optional().describe("Resource location"),
    tags: tagsSchema.optional(),
  })
  .strict();

const networkWatcherBodySchema = watcherResourceSchema
  .extend({
    etag: z
      .string()
      .max(MAX_STRING)
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated"),
    properties: z
      .object({ provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional() })
      .strict()
      .optional(),
  })
  .describe("Parameters that define the network watcher resource");

const tagsBodySchema = z.object({ tags: tagsSchema.optional() }).strict().describe("Tags object for patch operations");

const connectionMonitorBodySchema = z
  .object({
    location: z.string().max(MAX_STRING).optional().describe("Connection monitor location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        autoStart: z.boolean().optional(),
        source: z
          .object({ port: z.number().int().optional(), resourceId: z.string().min(1).max(MAX_STRING) })
          .strict()
          .describe("Describes the source of the connection monitor"),
        destination: z
          .object({
            address: z.string().max(MAX_STRING).optional(),
            port: z.number().int().optional(),
            resourceId: z.string().max(MAX_STRING).optional(),
          })
          .strict()
          .describe("Describes the destination of the connection monitor"),
        monitoringIntervalInSeconds: z.number().int().optional(),
      })
      .strict()
      .describe("Parameters that define the operation to create a connection monitor"),
  })
  .describe("Parameters that define the operation to create a connection monitor");

const packetCaptureBodySchema = z
  .object({
    properties: z
      .object({
        target: z
          .string()
          .min(1)
          .max(MAX_STRING)
          .describe("The ID of the targeted resource, only VM is currently supported"),
        storageLocation: z
          .object({
            filePath: z.string().max(MAX_STRING).optional(),
            storageId: z.string().max(MAX_STRING).optional(),
            storagePath: z.string().max(MAX_STRING).optional(),
          })
          .strict()
          .describe("Describes the storage location for a packet capture session"),
        bytesToCapturePerPacket: z.number().int().optional(),
        timeLimitInSeconds: z.number().int().optional(),
        totalBytesPerSession: z.number().int().optional(),
        filters: z.array(jsonObjectSchema).max(32).optional(),
      })
      .describe("Parameters that define the create packet capture operation"),
  })
  .describe("Parameters that define the create packet capture operation");

const availableProvidersBodySchema = z
  .object({
    azureLocations: z.array(z.string().max(MAX_STRING)).max(64).optional(),
    country: z.string().max(MAX_STRING).optional(),
    state: z.string().max(MAX_STRING).optional(),
    city: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Constraints that determine the list of available Internet service providers");

const azureReachabilityBodySchema = z
  .object({
    providerLocation: z
      .object({
        country: z.string().min(1).max(MAX_STRING),
        state: z.string().max(MAX_STRING).optional(),
        city: z.string().max(MAX_STRING).optional(),
      })
      .strict()
      .describe("Parameters that define a geographic location"),
    startTime: z.string().min(1).max(MAX_STRING).describe("The start time for the Azure reachability report"),
    endTime: z.string().min(1).max(MAX_STRING).describe("The end time for the Azure reachability report"),
    azureLocations: z.array(z.string().max(MAX_STRING)).max(64).optional(),
    providers: z.array(z.string().max(MAX_STRING)).max(64).optional(),
  })
  .strict()
  .describe("Geographic and time constraints for Azure reachability report");

const flowLogBodySchema = z
  .object({
    targetResourceId: z.string().min(1).max(MAX_STRING),
    properties: z
      .object({
        storageId: z.string().min(1).max(MAX_STRING),
        enabled: z.boolean(),
        retentionPolicy: jsonObjectSchema.optional(),
        format: jsonObjectSchema.optional(),
      })
      .describe("Parameters that define the configuration of flow log"),
    flowAnalyticsConfiguration: jsonObjectSchema.optional(),
  })
  .describe("Information on the configuration of flow log and traffic analytics");

const flowLogStatusBodySchema = z
  .object({ targetResourceId: z.string().min(1).max(MAX_STRING) })
  .strict()
  .describe("Parameters that define a resource to query flow log status");

const connectivityBodySchema = z
  .object({
    source: z
      .object({ resourceId: z.string().min(1).max(MAX_STRING), port: z.number().int().optional() })
      .strict()
      .describe("Parameters that define the source of the connection"),
    destination: z
      .object({
        address: z.string().max(MAX_STRING).optional(),
        port: z.number().int().optional(),
        resourceId: z.string().max(MAX_STRING).optional(),
      })
      .strict()
      .describe("Parameters that define destination of connection"),
    protocol: z.enum(["Tcp", "Http", "Https", "Icmp"]).optional(),
    protocolConfiguration: jsonObjectSchema.optional(),
  })
  .strict()
  .describe("Parameters that determine how the connectivity check will be performed");

const ipFlowBodySchema = z
  .object({
    targetResourceId: z.string().min(1).max(MAX_STRING),
    direction: z.enum(["Inbound", "Outbound"]),
    protocol: z.enum(["TCP", "UDP"]),
    localPort: z.string().min(1).max(16),
    remotePort: z.string().min(1).max(16),
    localIPAddress: z.string().min(1).max(64),
    remoteIPAddress: z.string().min(1).max(64),
    targetNicResourceId: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Parameters that define the IP flow to be verified");

const diagnosticBodySchema = z
  .object({
    targetResourceId: z.string().min(1).max(MAX_STRING),
    verbosityLevel: z.enum(["Normal", "Minimum", "Full"]).optional(),
    profiles: z
      .array(
        z
          .object({
            direction: z.enum(["Inbound", "Outbound"]),
            protocol: z.string().min(1).max(16),
            source: z.string().min(1).max(64),
            destination: z.string().min(1).max(64),
            destinationPort: z.string().min(1).max(16),
          })
          .strict()
      )
      .min(1)
      .max(64),
  })
  .strict()
  .describe("Parameters to get network configuration diagnostic");

const nextHopBodySchema = z
  .object({
    targetResourceId: z.string().min(1).max(MAX_STRING),
    sourceIPAddress: z.string().min(1).max(64),
    destinationIPAddress: z.string().min(1).max(64),
    targetNicResourceId: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Parameters that define the source and destination endpoint");

const troubleshootBodySchema = z
  .object({
    targetResourceId: z.string().min(1).max(MAX_STRING),
    properties: z
      .object({ storageId: z.string().min(1).max(MAX_STRING), storagePath: z.string().min(1).max(MAX_STRING) })
      .strict()
      .describe("Storage location provided for troubleshoot"),
  })
  .strict()
  .describe("Parameters that define the resource to troubleshoot");

const troubleshootQueryBodySchema = z
  .object({ targetResourceId: z.string().min(1).max(MAX_STRING) })
  .strict()
  .describe("Parameters that define the resource to query the troubleshooting result");

const securityGroupViewBodySchema = z
  .object({ targetResourceId: z.string().min(1).max(MAX_STRING) })
  .strict()
  .describe("Parameters that define the VM to check security groups for");

const topologyBodySchema = z
  .object({
    targetResourceGroupName: z.string().max(MAX_STRING).optional(),
    targetVirtualNetwork: subResourceSchema.optional(),
    targetSubnet: subResourceSchema.optional(),
  })
  .strict()
  .describe("Parameters that define the representation of topology");

/** Request body schema per operation that accepts one. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  NetworkWatchers_CreateOrUpdate: networkWatcherBodySchema,
  NetworkWatchers_UpdateTags: tagsBodySchema,
  NetworkWatchers_ListAvailableProviders: availableProvidersBodySchema,
  NetworkWatchers_GetAzureReachabilityReport: azureReachabilityBodySchema,
  NetworkWatchers_SetFlowLogConfiguration: flowLogBodySchema,
  NetworkWatchers_GetFlowLogStatus: flowLogStatusBodySchema,
  NetworkWatchers_CheckConnectivity: connectivityBodySchema,
  NetworkWatchers_VerifyIPFlow: ipFlowBodySchema,
  NetworkWatchers_GetNetworkConfigurationDiagnostic: diagnosticBodySchema,
  NetworkWatchers_GetNextHop: nextHopBodySchema,
  NetworkWatchers_GetVMSecurityRules: securityGroupViewBodySchema,
  NetworkWatchers_GetTopology: topologyBodySchema,
  NetworkWatchers_GetTroubleshooting: troubleshootBodySchema,
  NetworkWatchers_GetTroubleshootingResult: troubleshootQueryBodySchema,
  ConnectionMonitors_CreateOrUpdate: connectionMonitorBodySchema,
  PacketCaptures_Create: packetCaptureBodySchema,
};

/** `NetworkWatchers_GetNextHop` becomes `network_watchers_get_next_hop`. */
function toolName(operationId: string): string {
  const method = methodName(operationId);
  const snake = method.replace(/([A-Z])/g, (char) => `_${char.toLowerCase()}`);
  return snake.replace(/^_/, "");
}

/** Narrow an unknown thrown value to something carrying an HTTP status. */
function readStatus(value: unknown): number {
  if (typeof value === "object" && value !== null) {
    const status = (value as Record<string, unknown>).status;
    if (typeof status === "number") {
      return status;
    }
  }
  return 0;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = safeText(data);
  } else {
    text = safeText(JSON.stringify(data));
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${safeText(detail.join("; "))}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Request failed";
  const status = readStatus(error);
  const safe = safeText(message);
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(sanitizeJson(input === undefined ? {} : input));
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  const { execute, ...rest } = definition;
  return {
    ...rest,
    handler: (input) => run(definition.inputSchema, input, execute),
  };
}

/** Operation method table of a client, used to wire tool handlers. */
type OperationTable = Record<string, (params: unknown, options?: RequestOptions) => Promise<unknown>>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkWatcherClient): readonly McpTool[] {
  const table = client as unknown as OperationTable;
  return SDK_ENDPOINTS.map((endpoint) => {
    const body = BODY_SCHEMAS[endpoint.operationId];
    const inputSchema = body === undefined ? baseSchema(endpoint.path) : baseSchema(endpoint.path).extend({ body });
    const operation = table[methodName(endpoint.operationId)];
    return makeTool({
      name: toolName(endpoint.operationId),
      description: `${endpoint.operationId.replace(/_/g, " ")} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      execute: (parsed): Promise<unknown> => {
        if (operation === undefined) {
          return Promise.reject(new Error("Unknown operation"));
        }
        return operation(parsed);
      },
    });
  });
}
