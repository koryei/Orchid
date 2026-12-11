/**
 * Semantic MCP server for the They Said So Quotes API.
 *
 * Every OpenAPI operation becomes one MCP tool whose strict Zod input schema
 * is generated from the row's parameter spec, backed by a real handler that
 * calls the SDK client.
 */
import { z } from "zod";
import { QuotesClient } from "./client";
import type { QueryParams } from "./client";
import { ENDPOINTS } from "./endpoints/index";
import { parseParams } from "./endpoints/rows";

/** Shape of one MCP tool exposed by this server. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: Record<string, unknown>) => Promise<unknown>;
}

/** Options for building the tool table. */
export interface McpOptions {
  readonly client?: QuotesClient;
}

function toZodParam(name: string, required: boolean): z.ZodTypeAny {
  const base = z.string().describe(`Query parameter \`${name}\``);
  return required ? base : base.optional();
}

function buildInputSchema(spec: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of parseParams(spec)) {
    shape[param.name] = toZodParam(param.name, param.required);
  }
  return z.object(shape).strict();
}

function describe(method: string, path: string, operationId: string): string {
  return `${method} ${path} (${operationId}) on the They Said So Quotes API`;
}

/** Build one MCP tool per OpenAPI operation. */
export function createMcpTools(options: McpOptions = {}): McpTool[] {
  const client = options.client ?? new QuotesClient();
  return ENDPOINTS.map((row) => {
    const [method, path, operationId, paramSpec] = row;
    const inputSchema = buildInputSchema(paramSpec);
    return {
      name: operationId,
      description: describe(method, path, operationId),
      method,
      path,
      inputSchema,
      handler: async (input: Record<string, unknown>): Promise<unknown> => {
        const parsed = inputSchema.parse(input);
        const query: Record<string, string | number | boolean> = {};
        for (const [key, value] of Object.entries(parsed)) {
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            query[key] = value;
          }
        }
        const params: QueryParams = query;
        return client.requestPath(method, path, params);
      },
    };
  });
}

/** Every MCP tool, one per OpenAPI operation (100% parity). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

/** Look up an MCP tool by name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Execute an MCP tool by name with the given arguments. */
export async function callTool(
  name: string,
  input: Record<string, unknown> = {}
): Promise<unknown> {
  const tool = getTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input);
}

/** JSON-RPC style descriptor list for `tools/list`. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodType<Record<string, unknown>>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
