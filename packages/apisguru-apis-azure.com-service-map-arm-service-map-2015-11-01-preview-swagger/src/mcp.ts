/**
 * Semantic MCP server for the Azure Service Map ARM API.
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema generated from the endpoint table and an executable handler wired to
 * the SDK client.
 */
import { z } from "zod";
import {
  SDK_ENDPOINTS,
  ServiceMapClient,
  createClient,
  pathParameters,
  type EndpointDescriptor,
  type ParamValue,
  type RequestOptions,
} from "./client.js";

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  tags: string[];
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/** Builds the strict Zod object schema for one endpoint row. */
function buildInputSchema(endpoint: EndpointDescriptor): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameters(endpoint.path)) {
    shape[name] = name.endsWith("Id")
      ? z.string().min(1).describe(`Path parameter ${name} (ARM resource identifier).`)
      : z.string().min(1).describe(`Path parameter ${name}.`);
  }
  shape["api-version"] = z
    .string()
    .optional()
    .describe("ARM api-version query value; defaults to 2015-11-01-preview.");
  shape.query = z
    .record(queryValue)
    .optional()
    .describe("Optional query string parameters such as startTime, endTime, $top or timestamp.");
  if (endpoint.method !== "GET" && endpoint.method !== "DELETE" && endpoint.method !== "HEAD") {
    shape.body = z.unknown().optional().describe("JSON request body for this operation.");
  }
  return z.object(shape);
}

function splitArgs(args: Record<string, unknown>): { options: RequestOptions } {
  const params: Record<string, ParamValue> = {};
  const query = args.query;
  if (query && typeof query === "object" && !Array.isArray(query)) {
    for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        params[key] = value;
      }
    }
  }
  const apiVersion = args["api-version"];
  const options: RequestOptions = {
    params,
    body: args.body,
    headers: { "content-type": "application/json" },
  };
  if (typeof apiVersion === "string" && apiVersion.length > 0) options.apiVersion = apiVersion;
  return { options };
}

function toolName(endpoint: EndpointDescriptor): string {
  return endpoint.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function buildTool(endpoint: EndpointDescriptor, client: ServiceMapClient): McpTool {
  const pathParams = pathParameters(endpoint.path);
  const parts = [
    `${endpoint.method} ${endpoint.path}`,
    `(${endpoint.operationId})`,
    endpoint.tags.length > 0 ? `tags: ${endpoint.tags.join(", ")}.` : "",
    pathParams.length > 0 ? `Path parameters: ${pathParams.join(", ")}.` : "",
  ];
  return {
    name: toolName(endpoint),
    description: parts.filter(Boolean).join(" "),
    method: endpoint.method,
    path: endpoint.path,
    tags: endpoint.tags,
    inputSchema: buildInputSchema(endpoint) as z.ZodType<Record<string, unknown>>,
    handler: async (args: Record<string, unknown>) => {
      const { options } = splitArgs(args);
      const params: Record<string, ParamValue> = { ...(options.params ?? {}) };
      for (const name of pathParams) {
        const value = args[name];
        if (typeof value === "string" || typeof value === "number") params[name] = value;
      }
      const requestOptions: RequestOptions = { ...options, params };
      return client.requestJson(endpoint.method, endpoint.path, requestOptions);
    },
  };
}

export interface McpServer {
  client: ServiceMapClient;
  tools: McpTool[];
  listTools: () => { name: string; description: string; inputSchema: McpTool["inputSchema"] }[];
  callTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
}

/** Marker carrying the @factory/core-compatible MCP contract version. */
export const MCP_PROTOCOL_VERSION = "2025-06-18";

export function createMcpServer(client: ServiceMapClient = createClient()): McpServer {
  const tools = SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    client,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, args: Record<string, unknown>) => {
      const tool = byName.get(name);
      if (!tool) throw new Error(`unknown MCP tool: ${name}`);
      const parsed = tool.inputSchema.safeParse(args);
      if (!parsed.success) {
        throw new Error(`invalid arguments for ${name}: ${parsed.error.message}`);
      }
      return tool.handler(parsed.data);
    },
  };
}

/** Prebuilt tool table bound to a lazily created default client. */
let defaultClient: ServiceMapClient | undefined;
function sharedClient(): ServiceMapClient {
  if (!defaultClient) defaultClient = createClient();
  return defaultClient;
}

export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const tool = buildTool(endpoint, sharedClient());
  return {
    ...tool,
    handler: (args: Record<string, unknown>) => buildTool(endpoint, sharedClient()).handler(args),
  };
});
