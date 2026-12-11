import { z } from "zod";
import { createClient, OrchidClient } from "./client";
import { ENDPOINT_ROWS, type EndpointRow } from "./endpoints/rows";

/** A semantic MCP tool: strict Zod input schema plus an executable handler. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown) => Promise<unknown>;
}

const QUERY_VALUE = z.union([z.string(), z.number(), z.boolean()]);

function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/**
 * Derives a tool from an endpoint row: every `{placeholder}` of the path
 * becomes a required string field of the Zod schema.
 */
export function createTool(row: EndpointRow, client: OrchidClient): McpTool {
  const [method, path, operationId, ...pathParams] = row;
  const shape: z.ZodRawShape = {};
  for (const param of pathParams) {
    shape[param] = z
      .string()
      .min(1)
      .describe(`Path parameter \`${param}\` of ${method} ${path}`);
  }
  shape.query = z
    .record(QUERY_VALUE)
    .optional()
    .describe("Query string parameters, e.g. pageSize or languageCode");
  shape.body = z.unknown().optional().describe("JSON request body");
  const inputSchema = z.object(shape).strict();

  const handler = async (input: unknown): Promise<unknown> => {
    const parsed = inputSchema.parse(input) as Record<string, unknown>;
    const params: Record<string, string> = {};
    for (const param of pathParams) params[param] = String(parsed[param]);
    const query = parsed.query as Record<string, string | number | boolean> | undefined;
    return client.request(method, path, { params, query, body: parsed.body });
  };

  return {
    name: toolName(operationId),
    description: `${method} ${path} (${operationId})`,
    method,
    path,
    operationId,
    inputSchema,
    handler,
  };
}

/** Builds the full MCP tool list for every operation in the spec. */
export function createMcpTools(client: OrchidClient = createClient()): McpTool[] {
  return ENDPOINT_ROWS.map((row) => createTool(row, client));
}

export const MCP_TOOLS: McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool "${name}"`);
  return tool.handler(input);
}
