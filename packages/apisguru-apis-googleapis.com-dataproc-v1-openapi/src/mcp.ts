import { z } from "zod";
import { DataprocClient } from "./client.js";
import { ENDPOINT_TABLE } from "./endpoints/part-1.js";
import { operationKey, pathParamNames } from "./naming.js";
import type { RequestOptions } from "./types.js";

/** One MCP tool: a JSON-schema style descriptor plus an executable handler. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodObject<Record<string, z.ZodTypeAny>>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function buildShape(path: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {
    query: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
    body: z.unknown().optional(),
  };
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return shape;
}

function toRequestOptions(input: Record<string, unknown>): RequestOptions {
  const pathParams: Record<string, string> = {};
  let query: RequestOptions["query"];
  let body: unknown;
  for (const [key, value] of Object.entries(input)) {
    if (key === "query") {
      if (value && typeof value === "object") query = value as RequestOptions["query"];
    } else if (key === "body") {
      body = value;
    } else if (typeof value === "string") {
      pathParams[key] = value;
    }
  }
  const options: RequestOptions = { pathParams };
  if (query) options.query = query;
  if (body !== undefined) options.body = body;
  return options;
}

/** Builds the semantic MCP tool table: one tool per OpenAPI operation. */
export function createMcpTools(client: DataprocClient = new DataprocClient()): McpTool[] {
  return ENDPOINT_TABLE.map((row) => {
    const inputSchema = z.object(buildShape(row.path));
    const tool: McpTool = {
      name: operationKey(row.operationId),
      description: `${row.summary} (${row.method} ${row.path})`,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = inputSchema.parse(input ?? {});
        return client.request(row, toRequestOptions(parsed));
      },
    };
    return tool;
  });
}

/** Ready-to-use MCP tools bound to a default client. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

/** Looks up one MCP tool by name. */
export function findMcpTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
