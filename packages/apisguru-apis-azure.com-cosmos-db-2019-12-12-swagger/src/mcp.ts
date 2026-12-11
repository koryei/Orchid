import { z } from "zod";
import {
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  CosmosDbClient,
  pathParameterNames,
  type ClientOptions,
  type Endpoint,
  type FetchLike,
  type HttpMethod,
  type RequestOptions,
} from "./client";

export type ToolArgs = Record<string, unknown>;

export interface McpTool {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<ToolArgs>;
  handler: (args: unknown) => Promise<Response>;
}

export interface McpServer {
  tools: McpTool[];
  byName: Map<string, McpTool>;
  list(): McpTool[];
  call(name: string, args?: unknown): Promise<Response>;
}

const BODY_METHODS = new Set<HttpMethod>(["POST", "PUT", "PATCH"]);

function describe(endpoint: Endpoint): string {
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`;
}

function schemaFor(endpoint: Endpoint): z.ZodType<ToolArgs> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameterNames(endpoint.path)) {
    shape[name] = z.string().min(1);
  }
  shape.query = z.record(z.string()).optional();
  if (BODY_METHODS.has(endpoint.method)) shape.body = z.unknown().optional();
  return z.object(shape) as z.ZodType<ToolArgs>;
}

function argsToRequest(endpoint: Endpoint, args: ToolArgs): RequestOptions {
  const pathParams: Record<string, string> = {};
  for (const name of pathParameterNames(endpoint.path)) {
    const value = args[name];
    if (value !== undefined) pathParams[name] = String(value);
  }
  const options: RequestOptions = { pathParams };
  const query = args.query;
  if (query && typeof query === "object") {
    options.query = query as Record<string, string>;
  }
  if (args.body !== undefined) options.body = args.body;
  return options;
}

function buildTool(client: CosmosDbClient, endpoint: Endpoint): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name: endpoint.operationId,
    description: `Azure Cosmos DB: ${describe(endpoint)}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (args: unknown) => {
      const parsed = inputSchema.parse(args ?? {});
      return client.request(endpoint.method, endpoint.path, argsToRequest(endpoint, parsed));
    },
  };
}

function makeServer(options: ClientOptions = {}): McpServer {
  const client = new CosmosDbClient(options);
  const tools = SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
  const byName = new Map<string, McpTool>();
  for (const tool of tools) byName.set(tool.name, tool);
  return {
    tools,
    byName,
    list: () => tools,
    call: async (name: string, args?: unknown) => {
      const tool = byName.get(name);
      if (!tool) throw new Error(`unknown tool: ${name}`);
      return tool.handler(args ?? {});
    },
  };
}

export function createMcpServer(options: ClientOptions = {}): McpServer {
  return makeServer(options);
}

const defaultServer = makeServer();

export const MCP_TOOLS: McpTool[] = defaultServer.tools;

export { DEFAULT_API_VERSION, DEFAULT_BASE_URL };
export type { ClientOptions, FetchLike, HttpMethod };
