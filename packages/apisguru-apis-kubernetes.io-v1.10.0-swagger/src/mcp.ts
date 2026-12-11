import { z } from "zod";
import { SDK_ENDPOINTS, pathParamNames } from "./client";
import type { ApiResponse, CallOptions, OperationMethod, OrchidOperations } from "./client";
import { createClient } from "./client";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<unknown>;
  handler: (args: unknown) => Promise<ApiResponse>;
}

export interface McpServer {
  tools: McpTool[];
  byName: Record<string, McpTool>;
  runtime: OrchidOperations;
  invoke: (name: string, args: unknown) => Promise<ApiResponse>;
}

function schemaForPath(pathTemplate: string): z.ZodType<unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(pathTemplate)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape["query"] = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters");
  shape["body"] = z.unknown().optional().describe("JSON request body");
  return z.object(shape);
}

export function createMcpServer(config: Parameters<typeof createClient>[0] = {}): McpServer {
  const runtime = createClient(config);
  const tools: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
    const operation: OperationMethod | undefined = runtime.operations[endpoint.operationId];
    const schema = schemaForPath(endpoint.path);
    return {
      name: endpoint.operationId,
      description: `${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      inputSchema: schema,
      handler: async (args: unknown): Promise<ApiResponse> => {
        const parsed = schema.parse(args ?? {}) as Record<string, unknown>;
        const params: Record<string, string> = {};
        for (const name of pathParamNames(endpoint.path)) {
          params[name] = String(parsed[name]);
        }
        const query = parsed["query"] as Record<string, string | number | boolean> | undefined;
        const options: CallOptions = { params, query: query ?? undefined };
        if (parsed["body"] !== undefined) options.body = parsed["body"];
        if (!operation) return runtime.call(endpoint.method, endpoint.path, options);
        return operation(options);
      },
    };
  });
  const byName: Record<string, McpTool> = {};
  for (const tool of tools) byName[tool.name] = tool;
  return {
    tools,
    byName,
    runtime,
    invoke: async (name: string, args: unknown): Promise<ApiResponse> => {
      const tool = byName[name];
      if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
      return tool.handler(args);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = createMcpServer().tools;
