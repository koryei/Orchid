import { z } from "zod";
import { ConsumptionClient, SDK_ENDPOINTS, expandPath, type RequestOptions } from "./client.js";
import { ENDPOINTS, pathParamNames } from "./table.js";

/** Zod schema built from a path template: every `{param}` becomes a required string. */
export function schemaForPath(path: string) {
  const shape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}".`);
  }
  return z
    .object({
      ...shape,
      query: z
        .record(z.union([z.string(), z.number(), z.boolean()]))
        .optional()
        .describe("Query string parameters, for example { \"$filter\": \"usageStart ge '2018-04-01'\" }."),
      body: z.unknown().optional().describe("JSON request body, used by PUT operations."),
      headers: z.record(z.string()).optional().describe("Extra request headers."),
    })
    .strict();
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: ReturnType<typeof schemaForPath>;
  handler: (input: unknown, client?: ConsumptionClient) => Promise<unknown>;
}

function buildTool(method: string, path: string, operationId: string): McpTool {
  const inputSchema = schemaForPath(path);
  const params = pathParamNames(path);
  return {
    name: operationId,
    description: `${method} ${path}${params.length > 0 ? ` (path parameters: ${params.join(", ")})` : ""}`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown, client?: ConsumptionClient) => {
      const parsed = inputSchema.parse(input);
      const extra = parsed as { query?: Record<string, string | number | boolean>; body?: unknown; headers?: Record<string, string> };
      const pathParams: Record<string, string | number> = {};
      for (const name of params) {
        const value = (parsed as Record<string, unknown>)[name];
        if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
      }
      const options: RequestOptions = { pathParams };
      if (extra.query !== undefined) options.query = extra.query;
      if (extra.body !== undefined) options.body = extra.body;
      if (extra.headers !== undefined) options.headers = extra.headers;
      const activeClient = client ?? new ConsumptionClient();
      return activeClient.request(method, path, options);
    },
  };
}

/** Semantic MCP tools covering 100% of the OpenAPI operations. */
export const MCP_TOOLS: McpTool[] = ENDPOINTS.map((row) => buildTool(row[0], row[1], row[2]));

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Dispatches a tool call by name; validates input with the tool's Zod schema. */
export async function callTool(name: string, input: unknown, client?: ConsumptionClient): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`unknown MCP tool "${name}"`);
  return tool.handler(input, client);
}

export const MCP_ENDPOINTS = SDK_ENDPOINTS.map((endpoint) => ({
  ...endpoint,
  expandedPath: expandPath(endpoint.path, Object.fromEntries(pathParamNames(endpoint.path).map((name) => [name, name]))),
}));
