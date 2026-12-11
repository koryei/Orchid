/**
 * Semantic MCP server for Amazon QuickSight: one strictly-typed tool per OpenAPI operation,
 * each backed by an executable handler that drives the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  QuickSightClient,
  SDK_ENDPOINTS,
  pathParamNames,
  subresources,
  type Endpoint,
  type QuickSightResponse,
} from "./client";

const stringMap = z.record(z.string(), z.string());

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (input: Record<string, unknown>) => Promise<QuickSightResponse>;
}

export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema: unknown;
}

export interface McpServer {
  tools: McpTool[];
  listTools: () => McpToolDescriptor[];
  callTool: (name: string, input: Record<string, unknown>) => Promise<QuickSightResponse>;
}

export interface McpServerOptions {
  client?: QuickSightClient;
}

export function camel(name: string): string {
  const parts = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  return parts
    .map((part, index) => {
      if (index === 0) return part.charAt(0).toLowerCase() + part.slice(1);
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join("");
}

export function buildSchema(endpoint: Endpoint): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[camel(name)] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const member of subresources(endpoint.path)) {
    shape[camel(member.name)] = z.string().optional().describe(`Query parameter ${member.name}`);
  }
  shape.query = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Additional query string parameters");
  shape.headers = stringMap.optional().describe("Extra request headers");
  shape.body = z.union([z.string(), z.record(z.string(), z.unknown())]).optional().describe("Raw JSON request body");
  return z.object(shape);
}

export interface ToolRequest {
  pathParams: Record<string, string>;
  query: Record<string, string | number | boolean>;
  headers: Record<string, string>;
  body?: string;
}

function collect(target: Record<string, string>, source: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string") target[key] = value;
  }
}

export function toRequest(endpoint: Endpoint, input: Record<string, unknown>): ToolRequest {
  const pathParams: Record<string, string> = {};
  const query: Record<string, string | number | boolean> = {};
  const headers: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    const value = input[camel(name)];
    if (typeof value === "string") pathParams[name] = value;
  }
  for (const member of subresources(endpoint.path)) {
    const value = input[camel(member.name)];
    if (typeof value === "string") query[member.name] = value;
  }
  const extraQuery = input.query;
  if (extraQuery && typeof extraQuery === "object") {
    for (const [key, value] of Object.entries(extraQuery as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") query[key] = value;
    }
  }
  const extraHeaders = input.headers;
  if (extraHeaders && typeof extraHeaders === "object") collect(headers, extraHeaders as Record<string, unknown>);
  const rawBody = input.body;
  const body =
    typeof rawBody === "string"
      ? rawBody
      : rawBody && typeof rawBody === "object"
        ? JSON.stringify(rawBody)
        : undefined;
  return { pathParams, query, headers, body };
}

export function createTool(client: QuickSightClient, endpoint: Endpoint): McpTool {
  const schema = buildSchema(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: async (input: Record<string, unknown>) => {
      const parsed = schema.parse(input);
      const request = toRequest(endpoint, parsed);
      const headers: Record<string, string> = { ...request.headers };
      if (request.body !== undefined && headers["content-type"] === undefined) {
        headers["content-type"] = "application/json";
      }
      return client.callEndpoint(endpoint, {
        pathParams: request.pathParams,
        query: request.query,
        headers,
        body: request.body,
      });
    },
  };
}

export function createTools(client: QuickSightClient): McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
}

export function createMcpServer(options: McpServerOptions = {}): McpServer {
  const client = options.client ?? new QuickSightClient();
  const tools = createTools(client);
  return {
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name: string, input: Record<string, unknown>) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
      return tool.handler(input);
    },
  };
}

const defaultServer = createMcpServer();

export const MCP_TOOLS: McpTool[] = defaultServer.tools;

export function listTools(): McpToolDescriptor[] {
  return defaultServer.listTools();
}

export function callTool(name: string, input: Record<string, unknown>): Promise<QuickSightResponse> {
  return defaultServer.callTool(name, input);
}
