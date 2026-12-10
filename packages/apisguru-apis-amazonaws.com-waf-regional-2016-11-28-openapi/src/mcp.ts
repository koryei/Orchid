/**
 * Semantic MCP server for the AWS WAF Regional Classic API (2016-11-28).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  WafRegionalClient,
  createClient,
  type CallOptions,
  type OperationId,
  type WafRegionalClientConfig,
} from "./client.js";

/** Strict schema shared by all AWS WAF Regional actions. */
export const toolInputSchema = z
  .object({
    body: z
      .record(z.unknown())
      .describe("JSON request payload for the action, matching its AWS WAF request shape")
      .optional(),
    headers: z.record(z.string()).describe("Additional HTTP headers to send").optional(),
    timeoutMs: z.number().int().positive().describe("Per-call timeout in milliseconds").optional(),
  })
  .strict();

export type ToolInput = z.infer<typeof toolInputSchema>;

export interface McpTool {
  name: OperationId;
  description: string;
  method: string;
  path: string;
  inputSchema: typeof toolInputSchema;
  handler: (input: ToolInput) => Promise<unknown>;
}

export type McpToolHandlers = { readonly [K in OperationId]: McpTool["handler"] };

export interface McpServer {
  tools: McpTool[];
  handlers: McpToolHandlers;
  callTool: (name: OperationId, input?: ToolInput) => Promise<unknown>;
  listTools: () => { name: OperationId; description: string; inputSchema: typeof toolInputSchema }[];
}

function toCallOptions(input: ToolInput): CallOptions {
  const options: CallOptions = {};
  if (input.body !== undefined) options.body = input.body;
  if (input.headers !== undefined) options.headers = input.headers;
  if (input.timeoutMs !== undefined) options.timeoutMs = input.timeoutMs;
  return options;
}

export function createMcpTool(client: WafRegionalClient, operationId: OperationId, method: string, path: string): McpTool {
  return {
    name: operationId,
    description: `AWS WAF Regional ${operationId} (${method} ${path})`,
    method,
    path,
    inputSchema: toolInputSchema,
    handler: (input: ToolInput) => client.call(operationId, toCallOptions(input)),
  };
}

/** Every OpenAPI operation as an MCP tool, in document order. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) =>
  createMcpTool(new WafRegionalClient(), endpoint.operationId, endpoint.method, endpoint.path),
);

export function createMcpServer(config: WafRegionalClientConfig = {}): McpServer {
  const client = createClient(config);
  const tools = SDK_ENDPOINTS.map((endpoint) =>
    createMcpTool(client, endpoint.operationId, endpoint.method, endpoint.path),
  );
  const handlers = Object.fromEntries(tools.map((tool) => [tool.name, tool.handler])) as McpToolHandlers;
  return {
    tools,
    handlers,
    callTool: (name: OperationId, input: ToolInput = {}) => {
      const parsed = toolInputSchema.parse(input);
      return handlers[name](parsed);
    },
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
  };
}
