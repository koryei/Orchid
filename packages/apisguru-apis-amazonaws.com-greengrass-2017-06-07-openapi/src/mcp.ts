import { z } from "zod";
import { ENDPOINTS, type EndpointDef } from "./endpoints/index.js";
import { createClient, type OrchidClient, type RequestOptions } from "./client.js";

export interface McpToolContext {
  client: OrchidClient;
}

export interface McpToolResult {
  operationId: string;
  status: number;
  data: unknown;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<RequestOptions>;
  handler: (input: unknown, context?: McpToolContext) => Promise<McpToolResult>;
}

function toLowerCamel(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9]+(.)?/g, (_match, chr: string | undefined) =>
    chr ? chr.toUpperCase() : ""
  );
  return cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
}

function buildSchema(endpoint: EndpointDef): z.ZodType<RequestOptions> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of endpoint.pathParams) {
    shape[param] = z.union([z.string(), z.number()]).describe(`Path parameter ${param}`);
  }
  for (const param of endpoint.queryParams) {
    shape[param] = z.union([z.string(), z.number(), z.boolean()]).optional().describe(`Query parameter ${param}`);
  }
  if (endpoint.method !== "GET" && endpoint.method !== "DELETE" && endpoint.method !== "HEAD") {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  shape.headers = z.record(z.string()).optional().describe("Extra request headers");
  return z.object(shape) as unknown as z.ZodType<RequestOptions>;
}

function buildHandler(endpoint: EndpointDef): McpTool["handler"] {
  return async (input, context) => {
    const parsed = buildSchema(endpoint).parse(input) as RequestOptions & Record<string, unknown>;
    if (!context) {
      throw new Error(`Tool ${endpoint.operationId} requires a client context`);
    }
    const pathParams: Record<string, string | number> = {};
    for (const param of endpoint.pathParams) {
      const value = parsed[param];
      if (typeof value === "string" || typeof value === "number") pathParams[param] = value;
    }
    const query: Record<string, string | number | boolean | undefined> = {};
    for (const param of endpoint.queryParams) {
      const value = parsed[param];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[param] = value;
      }
    }
    const result = await context.client.requestWithStatus(endpoint.operationId, {
      pathParams,
      query,
      body: parsed.body,
      headers: parsed.headers,
    });
    return { operationId: endpoint.operationId, status: result.status, data: result.data };
  };
}

function buildTool(endpoint: EndpointDef): McpTool {
  return {
    name: toLowerCamel(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: buildSchema(endpoint),
    handler: buildHandler(endpoint),
  };
}

export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map(buildTool);

export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<McpToolResult> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, context);
}

export function createMcpServer(baseUrl: string): {
  tools: readonly McpTool[];
  call: (name: string, input: unknown) => Promise<McpToolResult>;
} {
  const client = createClient({ baseUrl });
  return {
    tools: MCP_TOOLS,
    call: (name, input) => callTool(name, input, { client }),
  };
}

export const MCP_MANIFEST = {
  name: "apisguru-apis-amazonaws.com-greengrass-2017-06-07-openapi",
  version: "1.0.0",
  toolCount: MCP_TOOLS.length,
} as const;
