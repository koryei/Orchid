/**
 * Semantic MCP server for the Campaign Manager 360 API (dfareporting v3.4).
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DfaReportingClient,
  SDK_ENDPOINTS,
  type ApiResponse,
  type ClientConfig,
  type Endpoint,
  type QueryValue,
  type RequestOptions,
} from "./client";

export type McpToolInput = Record<string, unknown>;

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<McpToolInput>;
  handler: (input: McpToolInput) => Promise<ApiResponse<unknown>>;
}

/**
 * Mutable client configuration used by every MCP tool handler. Tests inject a
 * mock fetch implementation here; production callers set credentials.
 */
export const mcpClientConfig: ClientConfig = {};

const queryScalar = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z
  .record(z.string(), z.union([queryScalar, z.array(queryScalar)]))
  .optional();

function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

function sanitize(value: string): string {
  return value.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function toolNameFor(endpoint: Endpoint): string {
  const base = endpoint.operationId.replace(/^dfareporting\./, "");
  return `dfareporting_${sanitize(base)}`;
}

function buildInputSchema(pathTemplate: string): z.ZodType<McpToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(pathTemplate)) {
    shape[name] = z.string().min(1);
  }
  shape.query = querySchema;
  shape.body = z.unknown().optional();
  return z.object(shape).strict() as z.ZodType<McpToolInput>;
}

function buildTool(endpoint: Endpoint): McpTool {
  const pathParams = pathParamNames(endpoint.path);
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toolNameFor(endpoint),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: McpToolInput) => {
      const parsed = inputSchema.parse(input);
      const pathValues: Record<string, string | number> = {};
      for (const name of pathParams) {
        pathValues[name] = String(parsed[name]);
      }
      const options: RequestOptions = { pathParams: pathValues };
      if (parsed.query !== undefined) {
        options.query = parsed.query as Record<string, QueryValue>;
      }
      if (parsed.body !== undefined) {
        options.body = parsed.body;
      }
      const client = new DfaReportingClient(mcpClientConfig);
      return client.request(endpoint.method, endpoint.path, options);
    },
  };
}

export const MCP_TOOLS: ReadonlyArray<McpTool> = SDK_ENDPOINTS.map(buildTool);

export const MCP_TOOL_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

export function getMcpTool(name: string): McpTool {
  const tool = MCP_TOOL_BY_NAME.get(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool;
}

export async function callMcpTool(name: string, input: McpToolInput): Promise<ApiResponse<unknown>> {
  return getMcpTool(name).handler(input);
}
