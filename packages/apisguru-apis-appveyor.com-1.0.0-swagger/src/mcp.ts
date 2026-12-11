import { z } from "zod";
import { client } from "./client";
import type { OperationOptions } from "./client";
import { ENDPOINTS, pathParameterNames } from "./endpoints/index";
import type { EndpointDescriptor } from "./endpoints/index";
import type { ApiResult, HeaderMap, QueryValue } from "./types";

const RESERVED = new Set(["query", "body", "headers", "signal"]);

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: unknown) => Promise<ApiResult<unknown>>;
}

function parameterKey(name: string): string {
  return RESERVED.has(name) ? `path_${name}` : name;
}

function buildSchema(row: EndpointDescriptor): z.ZodType<Record<string, unknown>> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParameterNames(row.path)) {
    shape[parameterKey(name)] = z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
  }
  shape["query"] = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters");
  shape["headers"] = z.record(z.string()).optional().describe("Extra request headers");
  if (row.method !== "GET" && row.method !== "DELETE" && row.method !== "HEAD") {
    shape["body"] = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape) as unknown as z.ZodType<Record<string, unknown>>;
}

function asQuery(value: unknown): Record<string, QueryValue> | undefined {
  if (!value || typeof value !== "object") return undefined;
  return value as Record<string, QueryValue>;
}

function asHeaders(value: unknown): HeaderMap | undefined {
  if (!value || typeof value !== "object") return undefined;
  return value as HeaderMap;
}

function buildHandler(row: EndpointDescriptor, schema: z.ZodType<Record<string, unknown>>) {
  const pathNames = pathParameterNames(row.path);
  return async (input: unknown): Promise<ApiResult<unknown>> => {
    const parsed = schema.parse(input ?? {});
    const pathParams: Record<string, string | number> = {};
    for (const name of pathNames) {
      const value = parsed[parameterKey(name)];
      if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
    }
    const options: OperationOptions = {
      pathParams,
      query: asQuery(parsed["query"]),
      headers: asHeaders(parsed["headers"]),
      body: parsed["body"],
    };
    return client.request(row.method, row.path, options);
  };
}

function buildTool(row: EndpointDescriptor): McpTool {
  const schema = buildSchema(row);
  return {
    name: row.operationId,
    description: `${row.method} ${row.path}`,
    method: row.method,
    path: row.path,
    inputSchema: schema,
    handler: buildHandler(row, schema),
  };
}

export const MCP_TOOLS: McpTool[] = ENDPOINTS.map(buildTool);

export const MCP_TOOL_MAP: Record<string, McpTool> = Object.fromEntries(MCP_TOOLS.map((tool) => [tool.name, tool]));

export async function callTool(name: string, input: unknown): Promise<ApiResult<unknown>> {
  const tool = MCP_TOOL_MAP[name];
  if (!tool) throw new Error(`unknown MCP tool: ${name}`);
  const parsed = tool.inputSchema.safeParse(input ?? {});
  if (!parsed.success) throw new Error(`invalid input for MCP tool ${name}: ${parsed.error.message}`);
  return tool.handler(parsed.data);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: unknown }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
}
