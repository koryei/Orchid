import { z } from "zod";
import type { ZodTypeAny } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  endpointByOperationId,
  requiredPathParams,
  type ApiResponse,
  type ClientConfig,
  type ProbelyClient,
  type RequestOptions,
} from "./client.ts";
import { queryParamsOf } from "./endpoints/types.ts";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: ZodTypeAny;
  handler: (input: Record<string, unknown>, client?: ProbelyClient) => Promise<ApiResponse<unknown>>;
}

const QUERY_SCHEMA = z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]);

const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);

function schemaFor(operationId: string, method: string): ZodTypeAny {
  const shape: Record<string, ZodTypeAny> = {};
  for (const name of requiredPathParams(operationId)) {
    shape[name] = z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
  }
  if (BODY_METHODS.has(method)) {
    shape.body = z.unknown().describe("JSON request body");
  }
  shape.query = z
    .record(z.string(), QUERY_SCHEMA)
    .optional()
    .describe("Query string parameters");
  return z.object(shape);
}

function splitInput(
  operationId: string,
  method: string,
  input: Record<string, unknown>
): RequestOptions {
  const pathParams: Record<string, string | number> = {};
  for (const name of requiredPathParams(operationId)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
  }
  const rawQuery = input.query;
  const query: RequestOptions["query"] = {};
  if (rawQuery && typeof rawQuery === "object") {
    for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean" ||
        Array.isArray(value)
      ) {
        query[key] = value as string | number | boolean | (string | number)[];
      }
    }
  }
  const options: RequestOptions = { pathParams, query };
  if (BODY_METHODS.has(method) && input.body !== undefined) options.body = input.body;
  return options;
}

function makeTool(endpoint: { method: string; path: string; operationId: string }): McpTool {
  const queryNames = queryParamsOf(endpoint.method, endpoint.path).map((param) => param.name);
  const hint = queryNames.length > 0 ? ` Query params: ${queryNames.join(", ")}.` : "";
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path}${hint}`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schemaFor(endpoint.operationId, endpoint.method),
    handler: async (input, client = createClient()) => {
      const parsed = schemaFor(endpoint.operationId, endpoint.method).safeParse(input ?? {});
      if (!parsed.success) {
        throw new ApiError(0, parsed.error.issues);
      }
      return client.request(endpoint.method, endpoint.path, splitInput(endpoint.operationId, endpoint.method, parsed.data as Record<string, unknown>));
    },
  };
}

export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => makeTool(endpoint));

const TOOL_BY_NAME = new Map<string, McpTool>(MCP_TOOLS.map((tool) => [tool.name, tool]));

export function getTool(name: string): McpTool | undefined {
  return TOOL_BY_NAME.get(name);
}

export function listTools(): McpTool[] {
  return [...MCP_TOOLS];
}

export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: ProbelyClient
): Promise<ApiResponse<unknown>> {
  const tool = TOOL_BY_NAME.get(name);
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  const endpoint = endpointByOperationId(name);
  if (!endpoint) throw new Error(`unknown MCP tool: ${name}`);
  return tool.handler(input, client);
}

export function createMcpServer(config: ClientConfig = {}): {
  client: ProbelyClient;
  tools: McpTool[];
  call: (name: string, input: Record<string, unknown>) => Promise<ApiResponse<unknown>>;
} {
  const client = createClient(config);
  return {
    client,
    tools: MCP_TOOLS,
    call: (name, input) => callTool(name, input, client),
  };
}

export const MCP_SERVER_INFO = {
  name: "probely-mcp",
  version: "1.2.0",
  transport: "stdio",
  toolCount: MCP_TOOLS.length,
};
