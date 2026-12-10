import { z } from "zod";
import {
  OrchidClient,
  SDK_ENDPOINTS,
  pathParamNames,
  type ApiResponse,
  type ClientConfig,
  type EndpointEntry,
  type RequestOptions,
} from "./client";

export const PathValueSchema = z.union([z.string(), z.number()]);

export const ToolInputSchema = z
  .object({
    params: z.record(PathValueSchema).optional(),
    query: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
    body: z.unknown().optional(),
    headers: z.record(z.string()).optional(),
  })
  .strict();

export type ToolInput = z.infer<typeof ToolInputSchema>;

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: typeof ToolInputSchema;
  handler: (input: ToolInput) => Promise<ApiResponse<unknown>>;
}

export function toolName(operationId: string): string {
  return operationId.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

function toRequestOptions(input: ToolInput): RequestOptions {
  const options: RequestOptions = {};
  if (input.params) options.params = input.params;
  if (input.query) options.query = input.query;
  if (input.body !== undefined) options.body = input.body;
  if (input.headers) options.headers = input.headers;
  return options;
}

function buildTool(endpoint: EndpointEntry, client: OrchidClient): McpTool {
  const names = pathParamNames(endpoint.path);
  const pathHint = names.length > 0 ? ` Path parameters: ${names.join(", ")}.` : "";
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).${pathHint}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: ToolInputSchema,
    handler: (input: ToolInput) => client.request(endpoint, toRequestOptions(input)),
  };
}

export function createMcpTools(config: ClientConfig = {}): McpTool[] {
  const client = new OrchidClient(config);
  return SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
}

export const MCP_TOOLS: McpTool[] = createMcpTools();

export function findTool(name: string, tools: McpTool[] = MCP_TOOLS): McpTool | undefined {
  return tools.find((tool) => tool.name === name);
}

export async function callTool(
  name: string,
  rawInput: unknown,
  tools: McpTool[] = MCP_TOOLS,
): Promise<ApiResponse<unknown>> {
  const tool = findTool(name, tools);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.parse(rawInput ?? {});
  return tool.handler(parsed);
}

export function listTools(tools: McpTool[] = MCP_TOOLS): Array<{
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}> {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: { type: "object", additionalProperties: false },
  }));
}
