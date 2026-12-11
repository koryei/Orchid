import { z } from "zod";
import {
  createClient,
  pathParameters,
  type CallOptions,
  type ParamValue,
  type ServiceFabricClient,
} from "./client";
import { SDK_ENDPOINTS } from "./client";

export type McpToolResult = {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
};

export type McpTool = {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<CallOptions>;
  handler: (args: unknown) => Promise<McpToolResult>;
};

const paramValue = z.union([z.string(), z.number(), z.boolean()]);

function shapeFromPath(path: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameters(path)) {
    shape[name] = paramValue.describe(`Path parameter "${name}"`);
  }
  return shape;
}

const baseShape = {
  query: z.record(paramValue).optional().describe("Query string parameters"),
  headers: z.record(z.string()).optional().describe("Extra HTTP headers"),
  body: z.unknown().optional().describe("JSON request body"),
  timeoutMs: z.number().int().positive().optional().describe("Request timeout in milliseconds"),
};

export function buildInputSchema(path: string): z.ZodType<CallOptions> {
  return z
    .object({ params: z.object(shapeFromPath(path)).optional(), ...baseShape })
    .strict() as unknown as z.ZodType<CallOptions>;
}

function toText(result: { status: number; text: string }): McpToolResult {
  const body = result.text.length > 0 ? result.text : JSON.stringify({ status: result.status });
  return { content: [{ type: "text", text: body }] };
}

let defaultClient: ServiceFabricClient | undefined;

export function setClient(client: ServiceFabricClient): void {
  defaultClient = client;
}

function resolveClient(): ServiceFabricClient {
  if (defaultClient === undefined) {
    throw new Error("MCP client not configured: call setClient or createMcpTools first");
  }
  return defaultClient;
}

function makeTool(client: ServiceFabricClient, method: string, path: string, operationId: string, name: string): McpTool {
  return {
    name,
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: buildInputSchema(path),
    handler: async (args: unknown): Promise<McpToolResult> => {
      const parsed = buildInputSchema(path).safeParse(args ?? {});
      if (!parsed.success) {
        return {
          isError: true,
          content: [{ type: "text", text: `invalid arguments: ${parsed.error.message}` }],
        };
      }
      const options = parsed.data;
      const params: Record<string, ParamValue> = options.params ?? {};
      const query: Record<string, ParamValue | undefined> = {};
      for (const [key, value] of Object.entries(options.query ?? {})) query[key] = value;
      const result = await client.call(method, path, { ...options, params, query });
      return toText(result);
    },
  };
}

export function createMcpTools(client: ServiceFabricClient): McpTool[] {
  const seen = new Map<string, number>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    const count = (seen.get(endpoint.operationId) ?? 0) + 1;
    seen.set(endpoint.operationId, count);
    const name = count === 1 ? endpoint.operationId : `${endpoint.operationId}_${count}`;
    tools.push(makeTool(client, endpoint.method, endpoint.path, endpoint.operationId, name));
  }
  return tools;
}

function bootstrapClient(): ServiceFabricClient {
  return createClient({ baseUrl: process.env.SERVICE_FABRIC_URL ?? "http://localhost:19080" });
}

defaultClient = bootstrapClient();

export const MCP_TOOLS: McpTool[] = createMcpTools(defaultClient);

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, args: unknown): Promise<McpToolResult> {
  const tool = findTool(name);
  if (tool === undefined) {
    return { isError: true, content: [{ type: "text", text: `unknown tool "${name}"` }] };
  }
  try {
    return await tool.handler(args);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { isError: true, content: [{ type: "text", text: message }] };
  }
}

export { resolveClient };
