/**
 * Semantic MCP server for the Increase API (v0.0.1).
 *
 * Every operation of the route table becomes one MCP tool whose strict Zod
 * input schema is generated from the row's path parameters and whose handler is
 * wired to {@link IncreaseClient}.
 */
import { z } from "zod";
import { IncreaseClient, type ClientConfig, type Json, type PathParams, type QueryParams } from "./client.js";
import { TABLE, paramKeys, type HttpMethod } from "./endpoints/index.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonSchema), z.record(jsonSchema)])
);

const idSchema = z.string().min(1).max(200);
const queryValue = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(z.union([queryValue, z.array(queryValue)]));
const bodySchema = z.record(jsonSchema);

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: IncreaseClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

/** `retrieve_an_account` -> `Retrieve an account`. */
function summaryOf(operationId: string): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Build the strict Zod object schema for one row: path parameters plus body/query. */
function schemaFor(method: HttpMethod, path: string): z.ZodTypeAny {
  const shape: { [key: string]: z.ZodTypeAny } = {};
  for (const key of paramKeys(path)) shape[key] = idSchema;
  if (method === "GET") shape.query = querySchema.optional();
  else shape.body = bodySchema.optional();
  return z.object(shape).strict();
}

function pathParamsOf(input: unknown, keys: readonly string[]): PathParams {
  const record = input as { readonly [field: string]: unknown };
  const params: { [key: string]: string } = {};
  for (const key of keys) {
    const value = record[key];
    if (typeof value !== "string") throw new Error(`Missing path parameter ${key}`);
    params[key] = value;
  }
  return params;
}

function toolFor(method: HttpMethod, path: string, operationId: string): McpTool {
  const keys = paramKeys(path);
  const inputSchema = schemaFor(method, path);
  return {
    name: `increase_${operationId}`,
    description: summaryOf(operationId),
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input, context) => {
      const parsed = inputSchema.parse(input) as { readonly query?: unknown; readonly body?: unknown };
      const pathParams = pathParamsOf(parsed, keys);
      const query = parsed.query as QueryParams | undefined;
      return method === "GET"
        ? context.client.request(method, path, pathParams, { query })
        : context.client.request(method, path, pathParams, { body: parsed.body });
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = TABLE.map(({ method, path, operationId }) =>
  toolFor(method, path, operationId)
);

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new IncreaseClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
}
