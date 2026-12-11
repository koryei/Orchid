import { z } from "zod";
import { ApiError, OPERATIONS, OrchidClient, operationFor, pathParamNames, type MethodName } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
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

const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Per-placeholder constraints, derived from the Azure resource identifier rules. */
const SEGMENT_LIMITS: Readonly<Record<string, number>> = {
  subscriptionId: 256,
  resourceGroupName: 90,
  networkWatcherName: 80,
  connectionMonitorName: 80,
  packetCaptureName: 80,
};

const SEGMENT = /^[0-9a-zA-Z._() -]+$/;

const apiVersionSchema = z
  .string()
  .min(1)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-01-01)");

const resourceIdSchema = z.string().min(1).describe("Azure resource identifier");
const ipAddressSchema = z.string().ip({ version: "v4" }).describe("IPv4 address");
const portSchema = z.string().min(1).describe("Port or port wildcard");

/** Body schemas for operations that validate their payload; others accept any object. */
const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  NetworkWatchers_VerifyIPFlow: z
    .object({
      targetResourceId: resourceIdSchema,
      direction: z.enum(["Inbound", "Outbound"]),
      protocol: z.enum(["TCP", "UDP"]),
      localPort: portSchema,
      remotePort: portSchema,
      localIPAddress: ipAddressSchema,
      remoteIPAddress: ipAddressSchema,
      targetNicResourceId: resourceIdSchema.optional(),
    })
    .strict(),
  NetworkWatchers_GetNextHop: z
    .object({
      targetResourceId: resourceIdSchema,
      sourceIPAddress: ipAddressSchema,
      destinationIPAddress: ipAddressSchema,
      targetNicResourceId: resourceIdSchema.optional(),
    })
    .strict(),
  NetworkWatchers_CheckConnectivity: z
    .object({
      source: z.object({ resourceId: resourceIdSchema, port: z.number().int().min(0).optional() }).strict(),
      destination: z
        .object({
          address: z.string().optional(),
          port: z.number().int().min(0).optional(),
          resourceId: resourceIdSchema.optional(),
        })
        .strict(),
    })
    .strict(),
  NetworkWatchers_GetTopology: z
    .object({
      targetResourceGroupName: z.string().min(1).optional(),
      targetVirtualNetwork: z.object({ id: resourceIdSchema.optional() }).strict().optional(),
      targetSubnet: z.object({ id: resourceIdSchema.optional() }).strict().optional(),
    })
    .strict(),
  PacketCaptures_Create: z
    .object({
      properties: z
        .object({
          target: resourceIdSchema,
          storageLocation: z
            .object({
              storageId: resourceIdSchema.optional(),
              storagePath: z.string().optional(),
              filePath: z.string().optional(),
            })
            .strict(),
          bytesToCapturePerPacket: z.number().int().min(0).optional(),
          totalBytesPerSession: z.number().int().min(0).optional(),
          timeLimitInSeconds: z.number().int().min(0).optional(),
        })
        .strict(),
    })
    .strict(),
  ConnectionMonitors_CreateOrUpdate: z
    .object({
      location: z.string().optional(),
      tags: z.record(z.string()).optional(),
      properties: z
        .object({
          source: z.object({ resourceId: resourceIdSchema, port: z.number().int().min(0).optional() }).strict(),
          destination: z
            .object({
              address: z.string().optional(),
              port: z.number().int().min(0).optional(),
              resourceId: resourceIdSchema.optional(),
            })
            .strict(),
          autoStart: z.boolean().optional(),
          monitoringIntervalInSeconds: z.number().int().min(30).max(1800).optional(),
        })
        .strict(),
    })
    .strict(),
};

const ANY_BODY = z.record(z.unknown());

/** Build the strict input schema for one operation from its path placeholders. */
function inputSchemaFor(operationId: string, template: string, hasBody: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    const limit = SEGMENT_LIMITS[name] ?? 256;
    shape[name] = z
      .string()
      .min(1)
      .max(limit)
      .regex(SEGMENT)
      .describe(`Path parameter ${name}`);
  }
  shape.apiVersion = apiVersionSchema;
  if (hasBody) {
    shape.body = (BODY_SCHEMAS[operationId] ?? ANY_BODY).optional();
  }
  return z.object(shape).strict();
}

/** `NetworkWatchers_GetFlowLogStatus` -> `network_watchers_get_flow_log_status`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/_/g, "_")
    .toLowerCase();
}

/** `NetworkWatchers_Get` -> `networkWatchersGet`. */
function methodFor(operationId: string): MethodName {
  const [group, action] = operationId.split("_") as [string, string];
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action}` as MethodName;
}

/** Marker object returned for operations whose response body is empty. */
function voidMarker(method: string, path: string): Record<string, boolean> {
  if (method === "DELETE") return { deleted: true };
  if (path.endsWith("/start")) return { started: true };
  if (path.endsWith("/stop")) return { stopped: true };
  return { done: true };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => {
    const name = toolName(operation.operationId);
    const method = methodFor(operation.operationId);
    const inputSchema = inputSchemaFor(operation.operationId, operation.path, operation.hasBody);
    return {
      name,
      description: `${operation.operationId}: ${operation.method} ${operation.path}`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const key of pathParamNames(operation.path)) {
          pathParams[key] = String(values[key]);
        }
        const apiVersion = typeof values.apiVersion === "string" ? values.apiVersion : undefined;
        try {
          const data = await client.call(
            method,
            { ...pathParams, body: values.body },
            apiVersion === undefined ? {} : { apiVersion }
          );
          return textResult(data === undefined ? voidMarker(operation.method, operation.path) : data);
        } catch (error) {
          return errorResult(error);
        }
      },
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

export { operationFor };
