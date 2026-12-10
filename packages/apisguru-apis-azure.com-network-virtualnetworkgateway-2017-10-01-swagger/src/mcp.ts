import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  type ClientOptions,
  type Json,
  type OperationDef,
} from "./client";
import { missingParams } from "./params";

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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ])
);

const operationSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client's)"),
    resourceGroupName: z.string().min(1).optional().describe("Resource group name"),
    apiVersion: z.string().min(1).optional().describe("Azure api-version, defaults to 2017-10-01"),
    virtualNetworkGatewayConnectionName: z.string().min(1).optional().describe("Connection resource name"),
    localNetworkGatewayName: z.string().min(1).optional().describe("Local network gateway resource name"),
    virtualNetworkGatewayName: z.string().min(1).optional().describe("Virtual network gateway resource name"),
    peer: z.string().min(1).optional().describe("Peer IP address"),
    gatewayVip: z.string().min(1).optional().describe("Gateway VIP address for the reset operation"),
    body: jsonSchema.optional().describe("JSON request body for write operations"),
  })
  .strict();

type OperationInputShape = z.infer<typeof operationSchema>;

const RESOURCE_NOUNS: readonly { param: string; noun: string }[] = [
  { param: "virtualNetworkGatewayConnectionName", noun: "virtual network gateway connection" },
  { param: "localNetworkGatewayName", noun: "local network gateway" },
  { param: "virtualNetworkGatewayName", noun: "virtual network gateway" },
];

function toolName(operation: OperationDef): string {
  return operation.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function describeOperation(operation: OperationDef): string {
  const match = RESOURCE_NOUNS.find((entry) => operation.pathParams.includes(entry.param as never));
  const scope = match ? match.noun : "resource group";
  const body = operation.hasBody ? " Accepts a JSON request body." : "";
  return `Azure Network ${operation.method} ${operation.path} (${operation.operationId}) scoped to a ${scope}.${body}`;
}

function textResult(data: Json): McpToolResult {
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
    const name = toolName(operation);
    return {
      name,
      description: describeOperation(operation),
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema: operationSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = operationSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(`Invalid input for ${name}: ${parsed.error.message}`));
        }
        const value: OperationInputShape = parsed.data;
        const missing = missingParams(operation, value, client.subscriptionId);
        if (missing.length > 0) {
          return errorResult(new Error(`Missing required parameters for ${name}: ${missing.join(", ")}`));
        }
        try {
          return textResult(await client.invoke(operation.operationId, value));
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

export type { ClientOptions };
