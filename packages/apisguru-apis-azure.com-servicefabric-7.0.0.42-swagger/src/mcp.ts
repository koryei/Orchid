import { z } from "zod";
import { SDK_ENDPOINTS, ServiceFabricClient, type RequestOptions, type SDKResponse } from "./client";

/** One semantic MCP tool generated from an OpenAPI operation. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>, client: ServiceFabricClient) => Promise<SDKResponse>;
}

const PATH_PARAM_RE = /\{([^{}]+)\}/g;

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name && !names.includes(name.trim())) names.push(name.trim());
  }
  return names;
}

function buildInputSchema(path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1);
  }
  shape.query = z.record(z.union([z.string(), z.number(), z.boolean()])).optional();
  shape.body = z.unknown().optional();
  shape.headers = z.record(z.string()).optional();
  return z.object(shape) as z.ZodType<Record<string, unknown>>;
}

function toRequestOptions(input: Record<string, unknown>, path: string): RequestOptions {
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(path)) {
    pathParams[name] = String(input[name]);
  }
  const options: RequestOptions = { pathParams };
  const query = input.query;
  if (query && typeof query === "object") options.query = query as Record<string, string | number | boolean>;
  if (input.body !== undefined) options.body = input.body;
  const headers = input.headers;
  if (headers && typeof headers === "object") options.headers = headers as Record<string, string>;
  return options;
}

/** 100% of the specification's operations as MCP tools with strict Zod schemas. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => ({
  name: endpoint.operationId,
  description: `${endpoint.method} ${endpoint.path}`,
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
  inputSchema: buildInputSchema(endpoint.path),
  handler: (input: Record<string, unknown>, client: ServiceFabricClient) =>
    client.request(endpoint, toRequestOptions(input, endpoint.path)),
}));

export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export interface McpServer {
  tools: McpTool[];
  listTools: () => Array<{ name: string; description: string; inputSchema: z.ZodType<Record<string, unknown>> }>;
  callTool: (name: string, input: Record<string, unknown>) => Promise<SDKResponse>;
}

/** Create an MCP server bound to a client instance. */
export function createMcpServer(client: ServiceFabricClient): McpServer {
  return {
    tools: MCP_TOOLS,
    listTools: () =>
      MCP_TOOLS.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, input: Record<string, unknown>) => {
      const tool = getTool(name);
      if (!tool) throw new Error(`unknown tool "${name}"`);
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) throw new Error(`invalid input for tool "${name}"`);
      return tool.handler(parsed.data, client);
    },
  };
}
