import { z } from "zod";
import { DataCatalogClient } from "./client";
import { ENDPOINTS } from "./endpoints";
import type { EndpointRow } from "./endpoints";
import type { MCPResult, MCPTool, RequestOptions } from "./types";

export interface MCPServerConfig {
  client?: DataCatalogClient;
  baseUrl?: string;
  accessToken?: string | (() => string | Promise<string>);
  apiKey?: string;
}

const PATH_PARAM = /\{([^}]+)\}/g;

const pathParamsOf = (path: string): string[] => {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    if (match[1] && !names.includes(match[1])) names.push(match[1]);
  }
  return names;
};

const schemaFor = (endpoint: EndpointRow): z.ZodType<Record<string, unknown>> => {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const name of endpoint.params) {
    if (name in shape) continue;
    shape[name] = z
      .union([z.string(), z.number(), z.boolean(), z.array(z.string())])
      .optional()
      .describe(`Query parameter ${name}`);
  }
  if (endpoint.body) {
    shape.body = z.record(z.unknown()).optional().describe("JSON request body");
  }
  return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
};

const toOptions = (endpoint: EndpointRow, args: Record<string, unknown>): RequestOptions => {
  const pathParams: Record<string, string | number> = {};
  const query: RequestOptions["query"] = {};
  for (const name of pathParamsOf(endpoint.path)) {
    const value = args[name];
    if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
  }
  for (const name of endpoint.params) {
    if (name in pathParams) continue;
    const value = args[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    } else if (Array.isArray(value) && value.every((v) => typeof v === "string")) {
      query[name] = value;
    }
  }
  const options: RequestOptions = { pathParams, query };
  if (endpoint.body && args.body !== undefined) options.body = args.body;
  return options;
};

const toolName = (endpoint: EndpointRow): string =>
  `${endpoint.operationId.replace(/\./g, "_")}_${endpoint.method.toLowerCase()}`;

const describe = (endpoint: EndpointRow): string =>
  `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`;

const result = (endpoint: EndpointRow, data: unknown): MCPResult => ({
  content: [{ type: "text", text: JSON.stringify(data ?? null) }],
  structuredContent: { operationId: endpoint.operationId, data: data ?? null },
});

export const createMCPTools = (config: MCPServerConfig = {}): MCPTool[] => {
  const client =
    config.client ??
    new DataCatalogClient({
      baseUrl: config.baseUrl,
      accessToken: config.accessToken,
      apiKey: config.apiKey,
    });
  return ENDPOINTS.map((endpoint) => ({
    name: toolName(endpoint),
    description: describe(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schemaFor(endpoint),
    handler: async (raw: unknown): Promise<MCPResult> => {
      const parsed = schemaFor(endpoint).safeParse(raw ?? {});
      if (!parsed.success) {
        return {
          content: [{ type: "text", text: `invalid arguments: ${parsed.error.message}` }],
          isError: true,
        };
      }
      try {
        const data = await client.request(
          endpoint.method,
          endpoint.path,
          toOptions(endpoint, parsed.data)
        );
        return result(endpoint, data);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { content: [{ type: "text", text: message }], isError: true };
      }
    },
  }));
};

export const MCP_TOOLS: MCPTool[] = createMCPTools();

export const findTool = (operationId: string, method: string): MCPTool | undefined =>
  MCP_TOOLS.find((t) => t.operationId === operationId && t.method === method);

export const handleToolCall = async (
  name: string,
  args: unknown,
  tools: MCPTool[] = MCP_TOOLS
): Promise<MCPResult> => {
  const tool = tools.find((t) => t.name === name);
  if (!tool) return { content: [{ type: "text", text: `unknown tool: ${name}` }], isError: true };
  return tool.handler(args);
};
