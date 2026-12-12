/**
 * Semantic MCP server for the Meraki Dashboard API.
 *
 * One tool per OpenAPI operation, with a strict Zod schema generated from the
 * row's path parameters, plus a handler that executes through the SDK client.
 */
import { z } from "zod";
import { MerakiClient } from "./client";
import type { MerakiClientOptions, MerakiResponse } from "./client";
import { ENDPOINTS } from "./endpoints/index";
import { pathParamNames } from "./endpoints/types";
import type { Endpoint } from "./endpoints/types";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: Record<string, unknown>) => Promise<MerakiResponse<unknown>>;
}

export interface McpServerOptions extends MerakiClientOptions {}

function schemaFor(endpoint: Endpoint): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.union([z.string().min(1), z.number()]);
  }
  shape.query = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional();
  if (endpoint.method !== "GET" && endpoint.method !== "DELETE") {
    shape.body = z.unknown().optional();
  }
  return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
}

export function buildTool(endpoint: Endpoint, client: MerakiClient): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: Record<string, unknown>) => {
      const parsed = inputSchema.parse(input);
      const pathParams: Record<string, string | number> = {};
      for (const name of pathParamNames(endpoint.path)) {
        const value = parsed[name];
        pathParams[name] = value as string | number;
      }
      const query = parsed.query as Record<string, string | number | boolean> | undefined;
      return client.request(endpoint.method, endpoint.path, {
        pathParams,
        query,
        body: parsed.body,
      });
    },
  };
}

export function createMcpServer(options: McpServerOptions = {}): {
  tools: McpTool[];
  client: MerakiClient;
  call: (toolName: string, input: Record<string, unknown>) => Promise<MerakiResponse<unknown>>;
} {
  const client = new MerakiClient(options);
  const tools = ENDPOINTS.map((endpoint: Endpoint) => buildTool(endpoint, client));
  return {
    tools,
    client,
    call: async (toolName: string, input: Record<string, unknown>) => {
      const tool = tools.find((candidate: McpTool) => candidate.name === toolName);
      if (!tool) throw new Error(`Unknown MCP tool "${toolName}"`);
      return tool.handler(input);
    },
  };
}

const defaultServer = createMcpServer();

export const MCP_TOOLS: McpTool[] = defaultServer.tools;
