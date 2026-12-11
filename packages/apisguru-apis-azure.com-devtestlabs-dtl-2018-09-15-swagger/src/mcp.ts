import { z } from "zod";
import { DevTestLabsClient, SDK_ENDPOINTS } from "./client";
import type { ApiResponse, ClientOptions, QueryValue, RequestOptions } from "./client";
import { ENDPOINT_TABLE, pathParams } from "./endpoints/index";

/** Value accepted by a query parameter in a tool call. */
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Normalised tool input. */
export interface McpToolInput {
  params: Record<string, string>;
  query: Record<string, QueryValue>;
  body?: unknown;
}

/** A semantic MCP tool wrapping one OpenAPI operation. */
export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: z.ZodType<McpToolInput, z.ZodTypeDef, unknown>;
  handler: (input: unknown) => Promise<ApiResponse<unknown>>;
}

/** Path parameters of an operation, each required and non-empty. */
function pathSchema(path: string): z.ZodObject<Record<string, z.ZodString>> {
  const shape: Record<string, z.ZodString> = {};
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z.object(shape);
}

/** Strict input schema of an operation: path parameters plus optional query and body. */
function inputSchema(path: string): z.ZodType<McpToolInput, z.ZodTypeDef, unknown> {
  return z.object({
    params: pathSchema(path),
    query: z.record(z.string(), queryValueSchema).optional().default({}),
    body: z.unknown().optional(),
  });
}

/**
 * Build the MCP tool table. Every OpenAPI operation becomes one tool whose Zod
 * schema is derived from the path template of that operation.
 */
export function createTools(client: DevTestLabsClient): McpTool[] {
  return ENDPOINT_TABLE.map((row) => {
    const [method, path, operationId] = row;
    const schema = inputSchema(path);
    return {
      name: operationId,
      description: `${method} ${path} - Microsoft.DevTest Labs ${operationId}`,
      method,
      path,
      inputSchema: schema,
      handler: async (input: unknown) => {
        const parsed = schema.parse(input);
        const options: RequestOptions = {
          params: parsed.params,
          query: parsed.query,
          body: parsed.body,
        };
        return client.request(method, path, options);
      },
    };
  });
}

/** Tools wired to a default client (public Azure Resource Manager endpoint). */
export const MCP_TOOLS: McpTool[] = createTools(new DevTestLabsClient());

/** Find a tool by operationId. */
export function getTool(name: string): McpTool {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) throw new Error(`unknown tool: ${name}`);
  return tool;
}

/** Tool names, one per OpenAPI operation. */
export const MCP_TOOL_NAMES: string[] = MCP_TOOLS.map((tool) => tool.name);

export { SDK_ENDPOINTS };
export type { ClientOptions };
