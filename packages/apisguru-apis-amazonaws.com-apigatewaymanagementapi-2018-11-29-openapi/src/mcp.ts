/**
 * Semantic MCP server for the Amazon API Gateway Management API (2018-11-29).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApiGatewayManagementClient,
  type GetConnectionResponse,
  type JsonObject,
  type PostToConnectionRequest,
} from "./client";

const connectionIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("The identifier of the connection that a specific client is using.");

const dataSchema = z
  .string()
  .max(131072)
  .describe("The data to be sent to the client specified by its connection id.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiGatewayManagementClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApiGatewayManagementClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: ApiGatewayManagementClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: ApiGatewayManagementClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApiGatewayManagementClient {
  if (sharedClient === null) {
    sharedClient = new ApiGatewayManagementClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ApiGatewayManagementClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteConnection",
    description: "Delete the websocket connection with the provided connection id.",
    method: "DELETE",
    path: "/@connections/{connectionId}",
    inputSchema: z.object({ connectionId: connectionIdSchema }),
    handler: (input, client) => client.deleteConnection(input.connectionId),
  }),
  defineTool({
    name: "GetConnection",
    description:
      "Get information about the websocket connection with the provided connection id.",
    method: "GET",
    path: "/@connections/{connectionId}",
    inputSchema: z.object({ connectionId: connectionIdSchema }),
    handler: (input, client): Promise<GetConnectionResponse> =>
      client.getConnection(input.connectionId),
  }),
  defineTool({
    name: "PostToConnection",
    description: "Sends the provided data to the specified websocket connection.",
    method: "POST",
    path: "/@connections/{connectionId}",
    inputSchema: z.object({ connectionId: connectionIdSchema, Data: dataSchema }),
    handler: (input, client) => {
      const body: PostToConnectionRequest = { Data: input.Data };
      return client.postToConnection(input.connectionId, body);
    },
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ApiGatewayManagementClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
