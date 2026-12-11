import { z } from "zod";
import { SDK_ENDPOINTS, request } from "./client";
import { pathParams } from "./endpoints/types";
import type { RequestOptions, SDKResponse } from "./client";

export interface MCPTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>) => Promise<SDKResponse>;
}

function schemaFor(path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters");
  shape.body = z.unknown().optional().describe("JSON request body");
  shape.token = z.string().optional().describe("OAuth access token");
  shape.baseUrl = z.string().optional().describe("Override the API base url");
  return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
}

function handlerFor(method: string, path: string): MCPTool["handler"] {
  return async (input) => {
    const pathValues: Record<string, string | number> = {};
    for (const name of pathParams(path)) {
      const value = input[name];
      if (typeof value === "string" || typeof value === "number") pathValues[name] = value;
    }
    const options: RequestOptions = {};
    const query = input.query;
    if (query && typeof query === "object") {
      options.query = query as Record<string, string | number | boolean>;
    }
    if (input.body !== undefined) options.body = input.body;
    if (typeof input.token === "string") options.token = input.token;
    if (typeof input.baseUrl === "string") options.baseUrl = input.baseUrl;
    return request(method, path, pathValues, options);
  };
}

export const MCP_TOOLS: MCPTool[] = SDK_ENDPOINTS.map((endpoint) => ({
  name: endpoint.operationId,
  description: `${endpoint.method} ${endpoint.path}`,
  method: endpoint.method,
  path: endpoint.path,
  inputSchema: schemaFor(endpoint.path),
  handler: handlerFor(endpoint.method, endpoint.path),
}));

export const MCP_TOOL_MAP: Record<string, MCPTool> = Object.fromEntries(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

export async function callTool(name: string, input: Record<string, unknown>): Promise<SDKResponse> {
  const tool = MCP_TOOL_MAP[name];
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) throw new Error(`invalid input for MCP tool ${name}: ${parsed.error.message}`);
  return tool.handler(parsed.data);
}
