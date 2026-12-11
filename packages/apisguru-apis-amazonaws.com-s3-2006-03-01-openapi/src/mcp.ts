/**
 * Semantic MCP server for Amazon S3: one strictly-typed tool per OpenAPI operation,
 * each backed by an executable handler that drives the zero-dependency SDK client.
 */
import { z } from "zod";
import { S3Client, SDK_ENDPOINTS, pathParamNames, subresources, type Endpoint, type S3Response } from "./client";

const stringMap = z.record(z.string(), z.string());

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (input: Record<string, unknown>) => Promise<S3Response>;
}

export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema: unknown;
}

export interface McpServer {
  tools: McpTool[];
  listTools: () => McpToolDescriptor[];
  callTool: (name: string, input: Record<string, unknown>) => Promise<S3Response>;
}

export interface McpServerOptions {
  client?: S3Client;
}

export function camel(name: string): string {
  const parts = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  return parts
    .map((part, index) =>
      index === 0 ? part.toLowerCase() : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
    )
    .join("");
}

export function buildSchema(endpoint: Endpoint): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[camel(name)] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const member of subresources(endpoint.path)) {
    const field = camel(member.name);
    shape[field] = z
      .string()
      .optional()
      .describe(`${member.header ? "Header" : "Subresource"} ${member.name}`);
  }
  shape.query = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Additional query string parameters");
  shape.headers = stringMap.optional().describe("Extra request headers");
  shape.body = z.string().optional().describe("Raw request body (XML or JSON payload)");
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
    if (typeof value !== "string") continue;
    if (member.header) headers[member.name] = value;
    else query[member.name] = value;
  }
  const extraQuery = input.query;
  if (extraQuery && typeof extraQuery === "object") {
    for (const [key, value] of Object.entries(extraQuery as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") query[key] = value;
    }
  }
  const extraHeaders = input.headers;
  if (extraHeaders && typeof extraHeaders === "object") collect(headers, extraHeaders as Record<string, unknown>);
  const body = typeof input.body === "string" ? input.body : undefined;
  return { pathParams, query, headers, body };
}

export function createTool(client: S3Client, endpoint: Endpoint): McpTool {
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
      return client.callEndpoint(endpoint, {
        pathParams: request.pathParams,
        query: request.query,
        headers: request.headers,
        body: request.body,
      });
    },
  };
}

export function createTools(client: S3Client): McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
}

export function createMcpServer(options: McpServerOptions = {}): McpServer {
  const client = options.client ?? new S3Client();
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

export function callTool(name: string, input: Record<string, unknown>): Promise<S3Response> {
  return defaultServer.callTool(name, input);
}
