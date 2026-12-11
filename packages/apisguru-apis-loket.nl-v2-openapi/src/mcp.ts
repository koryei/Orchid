/**
 * Semantic MCP server for the Loket.nl API v2.
 * One tool per OpenAPI operation: the input schema is derived from the
 * operation's path placeholders plus optional query/body/header fields and
 * every handler is wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { LoketClient, type RequestOptions, type SdkEndpoint } from "./client.js";
import { ENDPOINTS, pathParams } from "./endpoints/index.js";

/** A tool exposed by the MCP server. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<RequestOptions>;
  handler: (input: RequestOptions, client?: LoketClient) => Promise<unknown>;
}

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

const requestOptionsShape = {
  query: z
    .record(queryValue)
    .optional()
    .describe("Query string parameters, for example filter, orderBy, pageNumber or pageSize."),
  body: z.unknown().optional().describe("JSON request body for POST, PUT and PATCH operations."),
  accept: z
    .string()
    .optional()
    .describe("Value for the Accept header, for example application/json;version=2018-01-01."),
  headers: z.record(z.string()).optional().describe("Extra HTTP headers merged over the client defaults."),
};

function toolName(operationId: string): string {
  const normalized = operationId.replace(/[^A-Za-z0-9_]/g, "_");
  return normalized.length > 0 ? normalized : "loket_operation";
}

function buildSchema(path: string): z.ZodType<RequestOptions> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}.`);
  }
  Object.assign(shape, requestOptionsShape);
  return z.object(shape).strict() as unknown as z.ZodType<RequestOptions>;
}

function splitInput(input: RequestOptions, path: string): RequestOptions {
  const pathValues: Record<string, string | number> = {};
  const record = input as unknown as Record<string, unknown>;
  for (const name of pathParams(path)) {
    const value = record[name];
    if (typeof value === "string" || typeof value === "number") pathValues[name] = value;
  }
  return {
    pathParams: pathValues,
    query: input.query,
    body: input.body,
    accept: input.accept,
    headers: input.headers,
  };
}

function buildTool(endpoint: SdkEndpoint): McpTool {
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: buildSchema(endpoint.path),
    handler: async (input: RequestOptions, client: LoketClient = new LoketClient()): Promise<unknown> =>
      client.request(endpoint.method, endpoint.path, splitInput(input, endpoint.path)),
  };
}

/** All tools exposed by the Loket MCP server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ENDPOINTS.map(buildTool);

/** Looks up a tool by its MCP name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name after validating its input against the strict schema. */
export async function callTool(name: string, rawInput: unknown, client?: LoketClient): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
  }
  return tool.handler(parsed.data, client);
}
