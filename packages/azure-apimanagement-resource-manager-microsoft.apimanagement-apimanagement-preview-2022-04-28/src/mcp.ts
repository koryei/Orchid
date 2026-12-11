import { z } from "zod";
import { ApiManagementClient, SDK_ENDPOINTS, pathParameters } from "./client";
import type { ApiResponse, ClientOptions, RequestOptions } from "./client";

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
  data?: unknown;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (input: Record<string, unknown>) => Promise<McpToolResult>;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function schemaFor(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParameters(path)) {
    shape[name] = z.string().min(1);
  }
  shape.query = z.record(z.union([z.string(), z.number(), z.boolean()])).optional();
  shape.body = z.unknown().optional();
  shape.headers = z.record(z.string()).optional();
  shape.baseUrl = z.string().min(1).optional();
  shape.token = z.string().min(1).optional();
  return z.object(shape);
}

function splitKnown(input: Record<string, unknown>, path: string): RequestOptions {
  const pathParams: Record<string, string> = {};
  const rest: Record<string, unknown> = { ...input };
  for (const name of pathParameters(path)) {
    const value = rest[name];
    if (value !== undefined) {
      pathParams[name] = String(value);
      delete rest[name];
    }
  }
  const options: RequestOptions = { pathParams };
  if (rest.query && typeof rest.query === "object") {
    options.query = rest.query as Record<string, string | number | boolean | undefined>;
  }
  if (rest.body !== undefined) options.body = rest.body;
  if (rest.headers && typeof rest.headers === "object") {
    options.headers = rest.headers as Record<string, string>;
  }
  return options;
}

function serialize(response: ApiResponse<unknown>): McpToolResult {
  const text = JSON.stringify({
    status: response.status,
    ok: response.ok,
    etag: response.etag,
    data: response.data,
  });
  const result: McpToolResult = { content: [{ type: "text", text }], data: response.data };
  if (!response.ok) result.isError = true;
  return result;
}

export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => ({
  name: toolName(endpoint.operationId),
  description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
  inputSchema: schemaFor(endpoint.path),
  handler: async (input: Record<string, unknown>) => {
    const options = splitKnown(input, endpoint.path);
    options.pathParams = {
      subscriptionId: String(input.subscriptionId ?? ""),
      resourceGroupName: String(input.resourceGroupName ?? ""),
      serviceName: String(input.serviceName ?? ""),
      ...(options.pathParams ?? {}),
    };
    const client = new ApiManagementClient({
      subscriptionId: String(input.subscriptionId ?? ""),
      resourceGroupName: String(input.resourceGroupName ?? ""),
      serviceName: String(input.serviceName ?? ""),
      baseUrl: typeof input.baseUrl === "string" ? input.baseUrl : undefined,
      token: typeof input.token === "string" ? input.token : undefined,
    });
    return serialize(await client.send(endpoint.method, endpoint.path, options));
  },
}));

export const MCP_TOOL_INDEX: Map<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

export function createMcpServer(client: ApiManagementClient): {
  listTools: () => McpTool[];
  callTool: (name: string, input: Record<string, unknown>) => Promise<McpToolResult>;
} {
  const bound = new Map(
    MCP_TOOLS.map((tool) => [
      tool.name,
      {
        ...tool,
        handler: async (input: Record<string, unknown>) =>
          serialize(await client.send(tool.method, tool.path, splitKnown(input, tool.path))),
      } satisfies McpTool,
    ])
  );
  return {
    listTools: () => [...bound.values()],
    callTool: async (name, input) => {
      const tool = bound.get(name);
      if (!tool) throw new Error(`Unknown tool "${name}"`);
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        return {
          content: [{ type: "text", text: parsed.error.message }],
          isError: true,
        };
      }
      return tool.handler(parsed.data as Record<string, unknown>);
    },
  };
}

export function defaultClientOptions(overrides: Partial<ClientOptions> = {}): ClientOptions {
  return {
    subscriptionId: "",
    resourceGroupName: "",
    serviceName: "",
    ...overrides,
  };
}
